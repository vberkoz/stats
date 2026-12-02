#!/usr/bin/env bash
set -euo pipefail

export AWS_PAGER=""
PROFILE="${AWS_PROFILE:-basil}"
REGION="us-east-1"
STACK_NAME="stats"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

DO_INFRA=false
DO_BACKEND=false
DO_FRONTEND=false

if [ $# -eq 0 ]; then
  DO_INFRA=true
  DO_BACKEND=true
  DO_FRONTEND=true
else
  for arg in "$@"; do
    case "$arg" in
      --infra) DO_INFRA=true ;;
      --backend) DO_BACKEND=true ;;
      --frontend) DO_FRONTEND=true ;;
      *) echo "Unknown flag: $arg" >&2; exit 1 ;;
    esac
  done
fi

aws_cmd() {
  aws --profile "$PROFILE" --region "$REGION" "$@"
}

get_output() {
  aws_cmd cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue | [0]" \
    --output text
}

if $DO_INFRA; then
  echo "==> Validating cloudformation.yaml"
  aws_cmd cloudformation validate-template --template-body "file://$ROOT_DIR/cloudformation.yaml" >/dev/null

  CS_NAME="deploy-check-$(date +%s)"
  echo "==> Creating preview change set $CS_NAME"
  aws_cmd cloudformation create-change-set \
    --stack-name "$STACK_NAME" \
    --change-set-name "$CS_NAME" \
    --template-body "file://$ROOT_DIR/cloudformation.yaml" \
    --capabilities CAPABILITY_IAM >/dev/null

  set +e
  aws_cmd cloudformation wait change-set-create-complete \
    --stack-name "$STACK_NAME" \
    --change-set-name "$CS_NAME" 2>/dev/null
  WAIT_RC=$?
  set -e

  CS_STATUS="$(aws_cmd cloudformation describe-change-set --stack-name "$STACK_NAME" --change-set-name "$CS_NAME" --query 'Status' --output text)"
  CS_REASON="$(aws_cmd cloudformation describe-change-set --stack-name "$STACK_NAME" --change-set-name "$CS_NAME" --query 'StatusReason' --output text)"

  if [ "$CS_STATUS" = "FAILED" ] && [[ "$CS_REASON" == *"didn't contain changes"* || "$CS_REASON" == *"No updates are to be performed"* ]]; then
    echo "==> No infrastructure changes"
    aws_cmd cloudformation delete-change-set --stack-name "$STACK_NAME" --change-set-name "$CS_NAME" >/dev/null
  elif [ $WAIT_RC -ne 0 ] && [ "$CS_STATUS" != "CREATE_COMPLETE" ]; then
    echo "ERROR: Change set failed ($CS_STATUS): $CS_REASON" >&2
    aws_cmd cloudformation delete-change-set --stack-name "$STACK_NAME" --change-set-name "$CS_NAME" >/dev/null || true
    exit 1
  else
    REPLACED="$(aws_cmd cloudformation describe-change-set \
      --stack-name "$STACK_NAME" \
      --change-set-name "$CS_NAME" \
      --query "Changes[?ResourceChange.Replacement=='True' && (ResourceChange.LogicalResourceId=='EventsTable' || ResourceChange.LogicalResourceId=='UserPool')].ResourceChange.LogicalResourceId" \
      --output text)"
    if [ -n "$REPLACED" ] && [ "$REPLACED" != "None" ]; then
      echo "ABORT: Change set would replace stateful resources: $REPLACED" >&2
      aws_cmd cloudformation delete-change-set --stack-name "$STACK_NAME" --change-set-name "$CS_NAME" >/dev/null
      exit 1
    fi
    aws_cmd cloudformation delete-change-set --stack-name "$STACK_NAME" --change-set-name "$CS_NAME" >/dev/null
    echo "==> Deploying stack $STACK_NAME"
    aws_cmd cloudformation deploy \
      --stack-name "$STACK_NAME" \
      --template-file "$ROOT_DIR/cloudformation.yaml" \
      --capabilities CAPABILITY_IAM \
      --no-fail-on-empty-changeset
  fi
fi

if $DO_BACKEND; then
  echo "==> Packaging and updating Lambda functions"
  zip -j /tmp/stats-collector.zip "$ROOT_DIR/api/index.mjs" >/dev/null
  zip -j /tmp/stats-query.zip "$ROOT_DIR/api/query.mjs" >/dev/null
  zip -j /tmp/stats-projects.zip "$ROOT_DIR/api/projects.mjs" >/dev/null

  aws_cmd lambda update-function-code --function-name stats-collector --zip-file fileb:///tmp/stats-collector.zip >/dev/null
  aws_cmd lambda update-function-code --function-name stats-query --zip-file fileb:///tmp/stats-query.zip >/dev/null
  aws_cmd lambda update-function-code --function-name stats-projects --zip-file fileb:///tmp/stats-projects.zip >/dev/null

  aws_cmd lambda wait function-updated --function-name stats-collector
  aws_cmd lambda wait function-updated --function-name stats-query
  aws_cmd lambda wait function-updated --function-name stats-projects
  rm -f /tmp/stats-collector.zip /tmp/stats-query.zip /tmp/stats-projects.zip
fi

if $DO_FRONTEND; then
  BUCKET="$(get_output SiteBucketName)"
  DIST_ID="$(get_output CloudFrontDistributionId)"
  POOL_ID="$(get_output UserPoolId)"
  CLIENT_ID="$(get_output UserPoolClientId)"
  SITE_URL="$(get_output SiteUrl)"

  echo "==> Generating dashboard/config.js"
  cat > "$ROOT_DIR/dashboard/config.js" <<EOF
window.STATS_CONFIG = {
  apiUrl: '/api',
  region: '${REGION}',
  userPoolId: '${POOL_ID}',
  userPoolClientId: '${CLIENT_ID}'
};
EOF

  echo "==> Syncing frontend assets to s3://$BUCKET"
  # Landing root (exclude app/ and src/ so separate prefix syncs manage them)
  aws_cmd s3 sync "$ROOT_DIR/landing/" "s3://$BUCKET/" \
    --exclude "*" --include "*.html" \
    --content-type "text/html; charset=utf-8" \
    --cache-control "no-cache, must-revalidate"
  aws_cmd s3 sync "$ROOT_DIR/landing/" "s3://$BUCKET/" \
    --exclude "*" --include "*.js" \
    --content-type "application/javascript; charset=utf-8" \
    --cache-control "public, max-age=86400"
  aws_cmd s3 sync "$ROOT_DIR/landing/" "s3://$BUCKET/" \
    --exclude "*" --include "*.svg" \
    --content-type "image/svg+xml" \
    --cache-control "public, max-age=86400"

  # Shared DENSE//DS assets under /src/
  aws_cmd s3 sync "$ROOT_DIR/src/" "s3://$BUCKET/src/" \
    --delete --exclude "*" --include "*.css" \
    --content-type "text/css; charset=utf-8" \
    --cache-control "public, max-age=86400"
  aws_cmd s3 sync "$ROOT_DIR/src/" "s3://$BUCKET/src/" \
    --delete --exclude "*" --include "*.js" \
    --content-type "application/javascript; charset=utf-8" \
    --cache-control "public, max-age=86400"

  # Dashboard under /app/
  aws_cmd s3 sync "$ROOT_DIR/dashboard/" "s3://$BUCKET/app/" \
    --delete \
    --exclude "config.js" --exclude "*.css" --exclude "*.js" \
    --include "*.html" \
    --content-type "text/html; charset=utf-8" \
    --cache-control "no-cache, must-revalidate"
  aws_cmd s3 cp "$ROOT_DIR/dashboard/config.js" "s3://$BUCKET/app/config.js" \
    --content-type "application/javascript; charset=utf-8" \
    --cache-control "no-cache, must-revalidate"
  aws_cmd s3 sync "$ROOT_DIR/dashboard/" "s3://$BUCKET/app/" \
    --exclude "*" --include "*.js" --exclude "config.js" \
    --content-type "application/javascript; charset=utf-8" \
    --cache-control "public, max-age=86400"
  aws_cmd s3 sync "$ROOT_DIR/dashboard/" "s3://$BUCKET/app/" \
    --exclude "*" --include "*.css" \
    --content-type "text/css; charset=utf-8" \
    --cache-control "public, max-age=86400"

  echo "==> Invalidating CloudFront $DIST_ID"
  INV_ID="$(aws_cmd cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/*" --query 'Invalidation.Id' --output text)"
  aws_cmd cloudfront wait invalidation-completed --distribution-id "$DIST_ID" --id "$INV_ID"

  echo "==> Running HTTP smoke checks against $SITE_URL"
  for path in "/" "/app" "/track.js" "/favicon.svg"; do
    code="$(curl -s -o /dev/null -w "%{http_code}" "${SITE_URL}${path}")"
    echo "GET ${path} -> ${code}"
    [ "$code" = "200" ] || exit 1
  done

  proj_code="$(curl -s -o /dev/null -w "%{http_code}" "${SITE_URL}/api/projects")"
  echo "GET /api/projects (unauth) -> ${proj_code}"
  [ "$proj_code" = "401" ] || exit 1
fi

echo "==> Done"

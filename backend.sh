#!/bin/bash

# backend.sh - Deploy backend only (Lambda functions and API Gateway)
# Use this for backend code updates without touching frontend or infrastructure

set -e

export AWS_PAGER=""

# Configuration
STACK_NAME="analytics"
REGION="us-east-1"
PROFILE="${AWS_PROFILE:-basil}"
ROOT_DIR=$(pwd)

echo "=========================================="
echo "Backend Deployment"
echo "=========================================="
echo ""

# Check if stack exists
if ! aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} &> /dev/null; then
    echo "Error: Stack '${STACK_NAME}' does not exist."
    echo "Run ./init.sh first to create the infrastructure."
    exit 1
fi

echo "Step 1: Packaging Lambda functions..."
cd api

echo "  - Packaging collector..."
zip -q -r collector.zip index.mjs
echo "    ✓ collector.zip created ($(du -h collector.zip | cut -f1))"

echo "  - Packaging query..."
zip -q -r query.zip query.mjs
echo "    ✓ query.zip created ($(du -h query.zip | cut -f1))"

echo "  - Packaging projects..."
zip -q -r projects.zip projects.mjs
echo "    ✓ projects.zip created ($(du -h projects.zip | cut -f1))"

cd ..
echo "  ✓ All Lambda functions packaged"
echo ""

echo "Step 2: Updating Lambda function code..."

echo "  - Updating collector function..."
COLLECTOR_STATUS=$(aws lambda update-function-code \
  --function-name ${STACK_NAME}-collector \
  --zip-file fileb://api/collector.zip \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'LastUpdateStatus' \
  --output text)
echo "    Status: ${COLLECTOR_STATUS}"

echo "  - Updating query function..."
QUERY_STATUS=$(aws lambda update-function-code \
  --function-name ${STACK_NAME}-query \
  --zip-file fileb://api/query.zip \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'LastUpdateStatus' \
  --output text)
echo "    Status: ${QUERY_STATUS}"

echo "  - Updating projects function..."
PROJECTS_STATUS=$(aws lambda update-function-code \
  --function-name ${STACK_NAME}-projects \
  --zip-file fileb://api/projects.zip \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'LastUpdateStatus' \
  --output text)
echo "    Status: ${PROJECTS_STATUS}"

echo ""
echo "Step 3: Waiting for Lambda updates to complete..."
echo "  - Waiting for collector..."
aws lambda wait function-updated \
  --function-name ${STACK_NAME}-collector \
  --region ${REGION} \
  --profile ${PROFILE}
echo "    ✓ Collector updated"

echo "  - Waiting for query..."
aws lambda wait function-updated \
  --function-name ${STACK_NAME}-query \
  --region ${REGION} \
  --profile ${PROFILE}
echo "    ✓ Query updated"

echo "  - Waiting for projects..."
aws lambda wait function-updated \
  --function-name ${STACK_NAME}-projects \
  --region ${REGION} \
  --profile ${PROFILE}
echo "    ✓ Projects updated"

echo ""
echo "Step 4: Getting function information..."
API_URL=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`ApiURL`].OutputValue' \
  --output text)

echo "  ✓ API URL: ${API_URL}"
echo ""

echo "Step 5: Testing Lambda functions..."

echo "  - Testing collector endpoint..."
COLLECTOR_TEST=$(curl -s -o /dev/null -w "%{http_code}" \
  -X POST "${API_URL}/event" \
  -H "Content-Type: application/json" \
  -d '{"test": true}' || echo "000")

if [ "$COLLECTOR_TEST" = "204" ] || [ "$COLLECTOR_TEST" = "200" ]; then
    echo "    ✓ Collector responding (HTTP ${COLLECTOR_TEST})"
else
    echo "    ⚠ Collector returned HTTP ${COLLECTOR_TEST}"
fi

echo "  - Testing query endpoint..."
QUERY_TEST=$(curl -s -o /dev/null -w "%{http_code}" \
  "${API_URL}/query?project_id=test&start=2024-01-01&end=2024-12-31" || echo "000")

if [ "$QUERY_TEST" = "200" ] || [ "$QUERY_TEST" = "401" ]; then
    echo "    ✓ Query responding (HTTP ${QUERY_TEST})"
else
    echo "    ⚠ Query returned HTTP ${QUERY_TEST}"
fi

echo "  - Testing projects endpoint..."
PROJECTS_TEST=$(curl -s -o /dev/null -w "%{http_code}" \
  "${API_URL}/projects" || echo "000")

if [ "$PROJECTS_TEST" = "200" ] || [ "$PROJECTS_TEST" = "401" ]; then
    echo "    ✓ Projects responding (HTTP ${PROJECTS_TEST})"
else
    echo "    ⚠ Projects returned HTTP ${PROJECTS_TEST}"
fi

echo ""
echo "=========================================="
echo "Backend Deployment Complete!"
echo "=========================================="
echo ""
echo "API Endpoint: ${API_URL}"
echo ""
echo "Lambda Functions:"
echo "  - ${STACK_NAME}-collector"
echo "  - ${STACK_NAME}-query"
echo "  - ${STACK_NAME}-projects"
echo ""
echo "All functions are updated and ready to handle requests."
echo ""
echo "To view logs:"
echo "  aws logs tail /aws/lambda/${STACK_NAME}-collector --follow --profile ${PROFILE}"
echo "  aws logs tail /aws/lambda/${STACK_NAME}-query --follow --profile ${PROFILE}"
echo "  aws logs tail /aws/lambda/${STACK_NAME}-projects --follow --profile ${PROFILE}"
echo ""

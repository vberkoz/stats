#!/bin/bash

# init.sh - First-time deployment script for Analytics Platform
# This script sets up the entire infrastructure from scratch

set -e

export AWS_PAGER=""

# Configuration
STACK_NAME="analytics"
REGION="us-east-1"
PROFILE="${AWS_PROFILE:-basil}"
ROOT_DIR=$(pwd)

echo "=========================================="
echo "Analytics Platform - Initial Deployment"
echo "=========================================="
echo ""
echo "Stack Name: ${STACK_NAME}"
echo "Region: ${REGION}"
echo "AWS Profile: ${PROFILE}"
echo ""

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo "Error: AWS CLI is not installed. Please install it first."
    exit 1
fi

# Check if AWS credentials are configured
if ! aws sts get-caller-identity --profile ${PROFILE} &> /dev/null; then
    echo "Error: AWS credentials not configured for profile '${PROFILE}'"
    echo "Run: aws configure --profile ${PROFILE}"
    exit 1
fi

echo "Step 1: Packaging Lambda functions..."
cd api
echo "  - Packaging collector..."
zip -q collector.zip index.mjs
echo "  - Packaging query..."
zip -q query.zip query.mjs
echo "  - Packaging projects..."
zip -q projects.zip projects.mjs
cd ..
echo "  ✓ Lambda functions packaged"
echo ""

echo "Step 2: Deploying CloudFormation stack..."
echo "  This may take 10-15 minutes (includes SSL certificate validation)..."
aws cloudformation deploy \
  --template-file ${ROOT_DIR}/cloudformation.yaml \
  --stack-name ${STACK_NAME} \
  --capabilities CAPABILITY_IAM \
  --region ${REGION} \
  --profile ${PROFILE}
echo "  ✓ CloudFormation stack deployed"
echo ""

echo "Step 3: Updating Lambda function code..."
echo "  - Updating collector function..."
aws lambda update-function-code \
  --function-name ${STACK_NAME}-collector \
  --zip-file fileb://api/collector.zip \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'LastUpdateStatus' \
  --output text

echo "  - Updating query function..."
aws lambda update-function-code \
  --function-name ${STACK_NAME}-query \
  --zip-file fileb://api/query.zip \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'LastUpdateStatus' \
  --output text

echo "  - Updating projects function..."
aws lambda update-function-code \
  --function-name ${STACK_NAME}-projects \
  --zip-file fileb://api/projects.zip \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'LastUpdateStatus' \
  --output text

echo "  - Waiting for Lambda updates to complete..."
aws lambda wait function-updated \
  --function-name ${STACK_NAME}-collector \
  --region ${REGION} \
  --profile ${PROFILE}
echo "  ✓ Lambda functions updated"
echo ""

echo "Step 4: Getting stack outputs..."
WEBSITE_BUCKET=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`WebsiteBucketName`].OutputValue' \
  --output text)

CLOUDFRONT_ID=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontDistributionId`].OutputValue' \
  --output text)

DASHBOARD_BUCKET=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`DashboardBucketName`].OutputValue' \
  --output text)

DASHBOARD_CF_ID=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`DashboardDistributionId`].OutputValue' \
  --output text)

API_URL=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`ApiURL`].OutputValue' \
  --output text)

LANDING_URL=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`LandingURL`].OutputValue' \
  --output text)

DASHBOARD_URL=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`DashboardURL`].OutputValue' \
  --output text)

USER_POOL_ID=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`UserPoolId`].OutputValue' \
  --output text)

USER_POOL_CLIENT_ID=$(aws cloudformation describe-stacks \
  --stack-name ${STACK_NAME} \
  --region ${REGION} \
  --profile ${PROFILE} \
  --query 'Stacks[0].Outputs[?OutputKey==`UserPoolClientId`].OutputValue' \
  --output text)

echo "  ✓ Stack outputs retrieved"
echo ""

echo "Step 5: Deploying landing page to S3..."
aws s3 sync ${ROOT_DIR}/landing/ s3://${WEBSITE_BUCKET}/ \
  --profile ${PROFILE} \
  --cache-control "no-cache" \
  --delete
echo "  ✓ Landing page deployed"
echo ""

echo "Step 6: Deploying dashboard to S3..."
aws s3 sync ${ROOT_DIR}/dashboard/ s3://${DASHBOARD_BUCKET}/ \
  --profile ${PROFILE} \
  --cache-control "no-cache" \
  --delete
echo "  ✓ Dashboard deployed"
echo ""

echo "Step 7: Invalidating CloudFront caches..."
echo "  - Invalidating landing page cache..."
aws cloudfront create-invalidation \
  --distribution-id ${CLOUDFRONT_ID} \
  --paths "/*" \
  --profile ${PROFILE} \
  --query 'Invalidation.Id' \
  --output text > /dev/null

echo "  - Invalidating dashboard cache..."
aws cloudfront create-invalidation \
  --distribution-id ${DASHBOARD_CF_ID} \
  --paths "/*" \
  --profile ${PROFILE} \
  --query 'Invalidation.Id' \
  --output text > /dev/null
echo "  ✓ CloudFront caches invalidated"
echo ""

echo "=========================================="
echo "Deployment Complete!"
echo "=========================================="
echo ""
echo "Landing Page URL:  ${LANDING_URL}"
echo "Dashboard URL:     ${DASHBOARD_URL}"
echo "API URL:           ${API_URL}"
echo ""
echo "Cognito User Pool:"
echo "  Pool ID:         ${USER_POOL_ID}"
echo "  Client ID:       ${USER_POOL_CLIENT_ID}"
echo ""
echo "Next Steps:"
echo "1. Create a Cognito user for dashboard access:"
echo "   aws cognito-idp admin-create-user \\"
echo "     --user-pool-id ${USER_POOL_ID} \\"
echo "     --username your-email@example.com \\"
echo "     --user-attributes Name=email,Value=your-email@example.com Name=email_verified,Value=true \\"
echo "     --temporary-password TempPassword123! \\"
echo "     --profile ${PROFILE}"
echo ""
echo "2. Access the dashboard at: ${DASHBOARD_URL}"
echo "3. Log in with your email and temporary password"
echo "4. You'll be prompted to set a new password"
echo ""
echo "For future deployments:"
echo "  - Frontend only: ./frontend.sh"
echo "  - Backend only:  ./backend.sh"
echo "  - Full deploy:   ./deploy.sh"
echo ""

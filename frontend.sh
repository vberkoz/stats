#!/bin/bash

# frontend.sh - Deploy frontend files only (landing page and dashboard)
# Use this for quick frontend updates without touching backend infrastructure

set -e

export AWS_PAGER=""

# Configuration
STACK_NAME="analytics"
REGION="us-east-1"
PROFILE="${AWS_PROFILE:-basil}"
ROOT_DIR=$(pwd)

echo "=========================================="
echo "Frontend Deployment"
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

echo "Step 1: Getting stack outputs..."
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

echo "  ✓ Stack outputs retrieved"
echo ""

echo "Step 2: Deploying landing page to S3..."
echo "  Bucket: ${WEBSITE_BUCKET}"
aws s3 sync ${ROOT_DIR}/landing/ s3://${WEBSITE_BUCKET}/ \
  --profile ${PROFILE} \
  --cache-control "no-cache" \
  --delete \
  --exclude "*.DS_Store"
echo "  ✓ Landing page deployed"
echo ""

echo "Step 3: Deploying dashboard to S3..."
echo "  Bucket: ${DASHBOARD_BUCKET}"
aws s3 sync ${ROOT_DIR}/dashboard/ s3://${DASHBOARD_BUCKET}/ \
  --profile ${PROFILE} \
  --cache-control "no-cache" \
  --delete \
  --exclude "*.DS_Store"
echo "  ✓ Dashboard deployed"
echo ""

echo "Step 4: Invalidating CloudFront caches..."
echo "  - Invalidating landing page cache..."
LANDING_INVALIDATION=$(aws cloudfront create-invalidation \
  --distribution-id ${CLOUDFRONT_ID} \
  --paths "/*" \
  --profile ${PROFILE} \
  --query 'Invalidation.Id' \
  --output text)

echo "  - Invalidating dashboard cache..."
DASHBOARD_INVALIDATION=$(aws cloudfront create-invalidation \
  --distribution-id ${DASHBOARD_CF_ID} \
  --paths "/*" \
  --profile ${PROFILE} \
  --query 'Invalidation.Id' \
  --output text)
echo "  ✓ CloudFront caches invalidated"
echo ""

echo "=========================================="
echo "Frontend Deployment Complete!"
echo "=========================================="
echo ""
echo "Landing Page:  ${LANDING_URL}"
echo "Dashboard:     ${DASHBOARD_URL}"
echo ""
echo "CloudFront Invalidations:"
echo "  Landing:     ${LANDING_INVALIDATION}"
echo "  Dashboard:   ${DASHBOARD_INVALIDATION}"
echo ""
echo "Note: CloudFront invalidation may take 1-2 minutes to complete."
echo "You can check status with:"
echo "  aws cloudfront get-invalidation --distribution-id ${CLOUDFRONT_ID} --id ${LANDING_INVALIDATION} --profile ${PROFILE}"
echo ""

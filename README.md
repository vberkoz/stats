# STATS//DS

Zero-dependency event tracker and ultra-condensed DENSE//DS analytics console hosted at [stats.vberkoz.com](https://stats.vberkoz.com) (dashboard at `/app`).

Repository: [github.com/vberkoz/stats](https://github.com/vberkoz/stats)

## Deploy

```bash
./deploy.sh            # infra + backend + frontend + smoke checks
./deploy.sh --infra    # CloudFormation stack (stats)
./deploy.sh --backend  # Package and update Lambda functions
./deploy.sh --frontend # Generate dashboard/config.js, sync S3, invalidate CloudFront
```

## Embed

```html
<script src="https://stats.vberkoz.com/track.js" data-project="your-project-id" defer></script>
```

Optional `data-source`: `landing` (default), `multipage`, or `webapp`.

## Architecture

- **CloudFront + S3 (OAC)** → Serves `/` (`landing/`), `/src/*` (DENSE//DS), `/app` (`dashboard/`), and proxies `/api/*` to API Gateway
- **API Gateway HTTP API + Cognito JWT Authorizer** → Public `POST /api/event`; authenticated `GET /api/query`, `GET/POST /api/projects`, `DELETE /api/projects/{projectId}`
- **Lambda (`nodejs24.x`)** → `stats-collector`, `stats-query`, `stats-projects`
- **DynamoDB (`analytics-data`)** → Single-table storage (`PK`/`SK` + `GSI1` on `GSI1PK`/`GSI1SK`)
- **Cognito (`analytics-users`)** → User pool authentication for `/app`

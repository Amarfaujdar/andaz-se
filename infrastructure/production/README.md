# Production deployment

The local development server remains separate. This package targets account 958772492248 in ap-southeast-2. Generating templates and running the input check are local operations. Executing a deployment creates billable resources. The package does not modify the existing private bucket, create users, register devices or publish an Alexa skill.

## Inputs

- Use two public subnets for HTTPS and two private subnets with outbound access for Fargate, in the same VPC across availability zones. Provide a matching ACM certificate, a hostname you control, a unique Cognito domain prefix and an existing SNS topic with a confirmed subscription.
- Supply the ARN of a plain-string Secrets Manager secret containing a TLS MongoDB connection URI with a database name. Allow connections from the tasks. Use a separate production database. Grant the database user only the access needed for this database. The execution role expects the default Secrets Manager encryption key.
- Use the exact Alexa account-linking redirects from [skill setup](../../alexa/README.md), separated by commas. Set Family and Device for [the scale](../../iot/README.md). Use lowercase letters, digits and hyphens.
- Add the HTTPS origin to the existing S3 POST CORS rule without dropping other origins or changing public access. Keep the local origins for development. The production site serves the frontend and API on one origin.
- The deployment profile needs infrastructure, IAM, ECR and role-passing permissions separate from runtime permissions. Review all generated policies and charges before executing. The image repositories and user pool are retained on stack deletion.

## Build and validate

From the repository root run the following. Copy parameters.example.json to an untracked parameters.generated.json and replace all sample values first.

~~~powershell
npm.cmd run infra:build
cfn-lint -t infrastructure/production/*.generated.json -r ap-southeast-2
./infrastructure/production/deploy.ps1 -ParametersFile ./infrastructure/production/parameters.generated.json -Tag release-001
~~~

Keep the local parameters file outside the template directory when linting or select the three stack files explicitly. The script checks required inputs without contacting AWS unless passed `-Execute`. That switch deploys the ECR stack, builds and pushes immutable amd64 images, and deploys the Sydney application. Use a new tag for each release. For rollback, redeploy the previous template and known-good image tags through CloudFormation. Alexa is a separate optional stack.

## After deployment

Point the hostname to DnsTarget. Verify `/health` and `/api/health`. Create invited users in the stack's Cognito pool. Give each user exactly one group named `family-<suffix>` matching their cookbook. The first group is created by the stack. Membership changes take effect when new access tokens are issued. The browser uses authorization code with PKCE and a secure HTTP-only session cookie. Access tokens expire and sign-in can be repeated. The API does not accept development codes in production. Test two separate groups for isolation before uploading private footage.

The API serves built assets. Each Fargate task runs the API and Python worker together. Worker HTTP traffic stays on task loopback. The containers share the task role. MongoDB claims and version checks coordinate multiple runners, including manual inference requests. The service scales from one to three tasks based on CPU. OCR is local to a worker and may restart on another replica. CloudWatch receives job stage and error codes, HTTP target errors, unhealthy target alarms and ingestion failures. Never add raw request bodies, clip contents or user identifiers to logs.

If an alarm fires, check target health, MongoDB reachability, application stage codes and the task rollout. A failed job remains available for inspection and manual retry. Check a paid operation's result before retrying after a timeout.

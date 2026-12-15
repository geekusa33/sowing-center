# Sowing Center operating costs and release checks

Pricing reviewed December 14, 2026. Estimates in USD before tax and credits. The repository cannot establish the AWS account's plan, remaining allowances, actual model or billed amount.

## Production validation

The operator reported a passing run of `npm run verify:production -- https://sowing-center.amplify.app/`. The [landing page](https://sowing-center.amplify.app/) loaded, the assistant rejected an anonymous request with HTTP 401, and the [guest demo](https://sowing-center.amplify.app/?demo=1) passed the isolated workflow from drafting through approvals and closeout.

Email verification, organization access and a live authenticated Sage request still need separate production checks. Amplify Basic eligibility and actual charges remain unconfirmed.

## What a demo costs

With [Amplify Basic](https://aws.amazon.com/amplify/pricing/), the monthly Amplify charge is **$0**. Hosting, the Node API, authentication, the Data API and serverless PostgreSQL are included within allowances. The public guest workspace at `/?demo=1` uses browser storage and scripted Sage examples. Loading assets uses hosting capacity. Guest actions make zero Bedrock requests.

Authenticated Sage uses separately metered [Amazon Bedrock](https://aws.amazon.com/bedrock/pricing/). For illustration, assume 2,000 input tokens including instructions and 800 output tokens per successful on-demand text call. The table uses [AWS's illustrative Nova v1 prices](https://aws.amazon.com/blogs/machine-learning/prompting-for-the-best-price-performance/). Confirm the actual model, Region and inference tier before publishing a cost.

| Model | Input / million tokens | Output / million tokens | 100 calls | 1,000 calls | 9,000 calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nova Lite | $0.06 | $0.24 | $0.0312 | $0.312 | $2.808 |
| Nova Micro | $0.035 | $0.14 | $0.0182 | $0.182 | $1.638 |

Multiply total input and output tokens by their respective rates, add the results and divide by one million. Include usage from preview and production. Ten users making 30 calls daily for 30 days would generate 9,000 calls. Longer documents, retries and other models can change costs. The 30 reservations per user per UTC day and 2,200 output token limit do not cap total spending. Set a Bedrock cost alert in AWS Budgets and monitor usage. Alerts can arrive after charges accrue.

## Establish eligibility and keep the site available

1. In the Amplify console, verify **Basic** for the account hosting sowing-center. Save dated private evidence of the plan, usage and successful production deployment. The [competition rules](https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas?tab=rules) require a free-tier Amplify frontend, public access for judges and AI scoring, and operating costs in the article. A zero balance after credits alone does not establish the frontend plan.
2. Check the [AWS account plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html) separately in Billing and Cost Management. Check remaining credits and expiration through the end of judging on February 12, 2027. The AWS Free account plan can end when credits run out or six months elapse. Check service access before relying on Bedrock. No credit discount is assumed here.
3. Confirm room for both preview and production. Basic permits two environments per app, two backends and ten total concurrent backend branches. Preview and production have separate data and share the app backend's allowances. Monthly hosting allowances across the account include 5 vCPU-hours including builds, 400 GB-hours of memory, 1 million CDN requests and 100 GB of transfer. Each backend has 100 BCU-hours and 1 GB-month of database storage. At Basic limits resources can pause. Basic has no point-in-time recovery. Keep a tested backup before changing an existing database.
4. Check the live root and guest workflow before submission and regularly through judging. Also test real sign-in. Guest mode can still work while the backend is paused. Check the console for inactivity or quota exhaustion before attempting a resume.

## Release and evidence

Use the intended AWS profile and Region. Review the working tree first. Keep .secrets, credentials, billing exports and screenshots containing identifiers out of Git and the deployment bundle. Run from the project root with dependencies installed and Chrome available.

```sh
git status --short
aws freetier get-account-plan-state
npm run deploy:production
```

The account command is informational. If unavailable use Billing. The release checks AWS access, the existing app and pinned Bedrock model, runs AI and disposable database tests and builds locally. It connects sowing_ai to production and waits for Amplify. Compare the migration list with all files under migrations and confirm the production branch is ready. A failed build can leave applied migrations in place. Check deployment history before retrying.

Save the deployment ID, Visit URL and Monitor URL privately. Use the production Visit root for submission. The browser check verifies a hosted landing page, a 401 from an anonymous assistant POST and a full isolated guest workflow including mobile layout and reset. If the release completed but validation failed, rerun only the verification command from the README.

Production starts with separate accounts. Verify email, create an organization and confirm Admin and Author access. Use fictional data and complete the README hosted verification with a second account. New organizations start with AI disabled. To test real Sage, an operator must explicitly enable ai_enabled for the intended organization only. Check generation, selective application, save and reopen. This can incur Bedrock charges. Disable the flag again if access was temporary.

## Report actual spend

In Billing → Bills, select the reporting month and review Amplify, Bedrock and any other project services by Region. Check usage again after billing data updates. Use resource-level records or an isolated account to attribute usage. If shared Bedrock charges cannot be separated, label the project amount as an estimate. Keep credits and taxes separate, and distinguish month-to-date estimates from finalized bills.

For the article, record the reporting dates, confirmed Amplify plan, measured Amplify charge, model and Region, attributable Bedrock usage and charge, other project charges, credits and total. If only the guest path was tested, report zero guest model calls and disclose that authenticated usage was excluded. Keep raw account details private.

# Sowing Center

React, Vite and AWS Amplify Gen 3. The signed-out landing page includes an interactive walkthrough with sample data. It never writes to the workspace. The local demo uses fictional records and browser storage. Use fictional data there.

[AWS Amplify skill installation and build evidence](docs/amplify-skill.md)

## Explore the guest workspace

Choose **Explore demo** on the landing page, or append `/?demo=1` to the site origin. No sign-in is required. The demo opens Meadow Studio with eight fictional SOWs, six vendors and sample reviewers.

1. Select **Try Sage** and **Preview example** to see a scripted website redesign proposal. Choose the sections to keep and apply them.
2. Submit the sample SOW for review. Simulate each approver or request a revision. Accept the deliverables and confirm invoice settlement to close it out.
3. Try adding a vendor or changing the approval thresholds in Settings. Use **Reset demo** to restore the sample data or **Exit demo** to leave.

Use fictional information only. Guest edits survive reloads in this tab using session storage. Reset and Exit remove only guest data. Guest mode skips Amplify client initialization, sends no invitations and makes no Bedrock requests. Authentication and database permissions still apply to the real workspace.

## Run locally

Use Node 22.12+, npm 10+ and Chrome. Run `npm ci`, then `npm run dev`. Without Amplify build variables, Local workspace opens a browser-persistent sandbox. The temporary guest workspace is separate. Try setup opens the local organization form. Exit demo returns to the landing page. Clearing site storage removes local edits.

For the browser suite run `npm run build` and `npm run preview -- --host 127.0.0.1 --strictPort`. In another terminal run `npm test`. The suite also tests a hosted-style guest build with the Amplify SDK and blocks unexpected network calls. It exercises landing page controls, onboarding, role editing, invitation state, thresholds, draft recovery, reviews and closeout.

## Preview

From this folder in a network-enabled terminal with Amplify Gen 3 credentials run

```sh
npm run test:db && npm run deploy:preview
```

The database check downloads PGlite into a temporary directory and runs the migrations on disposable Postgres data with simulated Amplify identity functions. It tests migration of an existing Author, enrollment, tenant isolation, self-approval denial, role checks and deactivation. It does not access AWS. For full local testing start Docker and run `aws amplifygen3 local run`.

The preview script checks AWS identity and app access, builds locally, deploys to sowing-center preview and lists migrations. The cloud build requires both backend variables. Use the Visit URL from Amplify. Preview applies the new migration to the existing database. Check backup availability before updating an environment containing important records. No production deploy is included.

## Organization access

The migration copies existing memberships into My organization. It retains existing SOWs and vendors, and makes vendor names unique per organization. The sole legacy Author also becomes Admin. If the existing team has multiple Authors or none, an operator must explicitly designate a verified admin. The migration intentionally does not choose among several users. The old members table remains for reference. The old terminal role command is retired.

New users verify their email and either accept a pending invitation or create an organization. A creator gets Admin and Author. Use Settings → Organization to rename it, Settings → People to invite and manage members, and Settings → Approvals to adjust thresholds. Invitations appear in-app for the verified address. Email invite opens a draft in the administrator's mail client. Renew extends access for seven days. No automatic email is sent. Users belonging to multiple teams can switch organizations.

Members can read all SOWs, vendor contacts and revisions in their organization. Admins manage membership, rules and settings, and see the latest 100 administrative events. Authors manage their own SOWs. Procurement and Authors manage vendors. Department lead always reviews first. Optional Procurement, Finance and Legal steps apply at or above the configured USD threshold. Zero always includes the role. Blank disables it. The database snapshots the route on submission. A reviewer holding multiple roles can act at multiple steps, but cannot approve their own SOW. Changes and resubmissions restart review. Members refresh to see external updates. Deactivation blocks subsequent database operations and does not erase data already loaded in a browser.

## Hosted verification

Use fictional data and separate browsers. Verify existing records and roles first. Create another organization with a second verified account. Check that it cannot read the first team's vendors or SOWs. Invite it to the first workspace, accept, switch organizations and check that records stay separate. Confirm that only the current reviewer can approve, that inactive members lose access after refresh and that settings changes do not reroute in-flight work. Verify both direct Data API and browser behavior before using real contracts.

## Sage, the SOW assistant

Open New SOW → Sage. The public demo uses three scripted examples and makes no model calls. Local demo mode uses fixed website examples and makes no Bedrock request. Hosted mode sends the prompt and visible document fields to a Node endpoint under /api/assistant. Only Summarize changes also includes the previous version. The browser sends a short-lived Amplify JWT. The server uses that user's identity for the database authorization and quota check, then its Amplify integration role for Bedrock Converse. No model credentials go in the browser.

Run `npm run test:ai` to test the endpoint with injected model responses. Run `npm run test:db` for role and quota checks. On an authenticated, network-enabled machine with the existing Amplify preview app, run `npm run enable:ai`. This installs and locks the server dependencies, connects the preview to a single active on-demand Amazon model in the selected Region, deploys the Node adapter and static site, and applies pending migrations. The default preference is Nova Lite then Nova Micro. If neither is available set SOW_MODEL_ID to an eligible Amazon model ID before connecting. Check the selected model's availability and usage costs. Reuse `npm run deploy:preview` for later deployments. No production integration is created.

Only the original migrated workspace has AI access by default. Operators can enable another approved organization by updating its ai_enabled column via the Amplify database console. Self-created organizations cannot enable billing through the app. Authors can generate suggestions. All enabled members can ask questions, review and compare. There are 30 reserved requests per user across enabled organizations per UTC day, including failed model calls. The quota is not a monetary cap. Request bodies are capped at 64 KiB and the document and prompt together at 24,000 characters. Each response is limited to 2,200 tokens. The usage table stores user IDs, days and request slots, not prompts. Bedrock invocation logging is controlled separately by your AWS configuration. Keep confidential material out until your organization has approved the model and logging settings.

Try a fictional brief in preview. Verify generation, selective application, undo, saving and reopening, comparison with an earlier version, and denial for inactive users. No AI response can submit or approve a document, assign a vendor or set the actual amount or dates. Verify suggested terms and deadlines with the responsible parties before accepting.

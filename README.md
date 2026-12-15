<div align="center">

# 🌱 Sowing Center

**Statements of work. Made simple.**

[**Try the guest demo →**](https://sowing-center.amplify.app/?demo=1) · [Open the live site](https://sowing-center.amplify.app/) · [Run locally](#run-locally)

</div>

Turn a project brief into a statement of work (SOW) with **Sage**, your AI writing assistant. Add a vendor, see who needs to approve the work, and track revisions and deliverables in one workspace.

[![Meadow Studio guest workspace showing drafts, pending approvals, active contract value and upcoming end dates](docs/guest-workspace.png)](https://sowing-center.amplify.app/?demo=1)

## Try a website redesign

[Open Meadow Studio](https://sowing-center.amplify.app/?demo=1) to explore a fictional team’s workspace. No account required.

| Step | What to try |
| --- | --- |
| **1. Draft with Sage** | Select **Try Sage** → **Preview example**. Review the suggested scope and deliverables, then apply the sections you want. |
| **2. Get approvals** | Select **Submit for review**. Step into each reviewer’s role to approve the work or request changes. |
| **3. Close out the SOW** | After approval, select **Close out SOW**. Confirm the deliverables and invoice settlement, then add a closing note. |

Want to try a different approval route? Change the thresholds under **Settings → Approvals** before submitting a new draft.

> [!TIP]
> Use fictional data. The guest demo simulates Sage, approvals and invitations. Edits survive a reload in this tab. **Reset demo** restores the sample workspace and **Exit demo** clears guest data. Neither affects a real organization.

## How it works

Sowing Center uses **React** and **Vite** on **AWS Amplify Gen 3**, with hosted authentication, PostgreSQL and a Node.js API. In an enabled organization, Sage uses **Amazon Bedrock** to suggest edits. You decide what to keep. Sage cannot submit or approve work, assign a vendor, or set the contract amount or dates.

[How we used the AWS Amplify skill](docs/amplify-skill.md) · [Operating costs and free-tier checklist](docs/operating-costs.md) · [MIT license](LICENSE)

<details>
<summary><strong>Organizations, roles and approval rules</strong></summary>

Verify your email, then accept an invitation or create an organization. The creator gets **Admin** and **Author** access. Members can switch between organizations.

| Role | Access |
| --- | --- |
| Member | Read the organization’s SOWs, revisions and vendor contacts. |
| Admin | Manage people, settings and approval rules. View the latest 100 administrative events. |
| Author | Manage their own SOWs and the organization’s vendors. |
| Department lead | Review every submission first. |
| Procurement, Finance and Legal | Review when the SOW reaches the configured USD threshold. Procurement can also manage vendors. |

Under **Settings**, use **Organization** to rename the team, **People** to manage invitations and **Approvals** to set thresholds. A zero threshold always includes the role. A blank threshold disables it.

The database saves the approval route at submission. A reviewer can cover multiple steps but cannot approve their own work. Resubmission restarts review. Refresh to see other members’ updates. Deactivation blocks further database operations. Previously loaded data can remain visible in the browser.

Invitations appear in the app for the verified address. **Email invite** opens a draft in the administrator’s mail client. The app sends no automatic email. **Renew** extends access for seven days.

**Existing workspaces.** The migration moves memberships into *My organization*, retains vendors and SOWs, and makes vendor names unique within each organization. A sole legacy Author becomes Admin. With zero or multiple Authors, an operator must designate a verified admin. The old members table remains for reference. The terminal role command is retired.

</details>

<details>
<summary><strong>Sage access, data handling and usage limits</strong></summary>

Open **New SOW → Sage**. The guest demo uses three scripted examples. The local sandbox uses fixed website examples. Neither calls Bedrock. Guest mode also skips Amplify client initialization.

In hosted workspaces, the browser sends a short-lived Amplify JWT, the prompt and visible document fields to `/api/assistant`. **Summarize changes** also includes the previous version. The server checks permissions and quota using the caller’s identity, then uses its Amplify integration role for Bedrock Converse. Model credentials stay on the server.

Only the original migrated workspace has AI enabled by default. An operator can set `ai_enabled` for an approved organization in the Amplify database console. New organizations cannot enable paid usage through the app. Authors can generate suggestions. All members of enabled organizations can ask questions, review and compare.

- Each user gets 30 reservations per UTC day across enabled organizations. Failed model calls count. This limit does not cap spending.
- Requests allow 64 KiB per body and 24,000 characters for the document and prompt combined. Responses allow 2,200 tokens.
- The usage table records user IDs, days and request slots. Bedrock invocation logging depends on your AWS configuration.

Keep confidential material out until your organization approves the model and logging settings. Verify suggested terms and deadlines before accepting them.

</details>

## Run locally

Use Node.js 22.12+ and npm 10+. The local sandbox runs without AWS credentials.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Choose **Local workspace** to explore sample records or **Try setup** to create a local organization. Local edits persist in browser storage until you clear site data. The guest demo uses separate session storage.

### Test the app

| Command | What it checks |
| --- | --- |
| `npm run test:ai` | Assistant endpoint with simulated model responses |
| `npm run test:db` | Migrations, tenant isolation, permissions and quotas on disposable PostgreSQL using PGlite |
| `npm test` | Browser workflows, including onboarding, draft recovery, approvals, closeout and guest isolation |

The database test downloads PGlite and simulates Amplify identities without accessing AWS. For the browser suite, install Chrome and start the preview server first.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --strictPort
```

Run `npm test` in another terminal. For a local Amplify backend, start Docker and run `aws amplifygen3 local run`.

## Deploy with AWS Amplify

Use a network-enabled terminal signed in to the intended AWS account and Region. Confirm backup availability before applying migrations to an existing database. Cloud builds require both the Amplify backend URL and publishable key.

### Preview

```sh
npm run test:db && npm run deploy:preview
```

The script checks AWS identity and app access, builds locally, deploys to preview and lists migrations. Open the **Visit** URL printed by Amplify.

<details>
<summary><strong>Connect Sage to an existing preview app</strong></summary>

Run `npm run enable:ai` to install and lock server dependencies, connect one active on-demand Amazon model, deploy the Node adapter and static site, and apply pending migrations in preview.

The script prefers Nova Lite, then Nova Micro. If neither is available, set `SOW_MODEL_ID` to an eligible Amazon model ID in your Region. Check model availability and pricing first. Use `npm run deploy:preview` for subsequent preview releases.

</details>

### Production

Read the [release and cost checklist](docs/operating-costs.md) first. With Chrome installed, run `npm run deploy:production` from the project root. This uploads the working tree including local edits, applies production migrations and reuses the existing model-specific `sowing_ai` integration. Preview accounts stay separate. New organizations start with AI disabled.

Repeat the public checks without redeploying or signing in.

```sh
npm run verify:production -- https://sowing-center.amplify.app/
```

### Hosted verification

Before using real contracts, test with fictional data in separate browsers. Check both browser behavior and direct Data API access.

- [ ] Verify existing records and roles. Create a second organization with another verified account and confirm it cannot read the first team’s vendors or SOWs.
- [ ] Invite the second account to the first team. Accept, switch organizations and verify that records stay separate.
- [ ] Confirm only the current reviewer can approve. Change approval settings and verify that in-flight reviews keep their original route.
- [ ] In an AI-enabled workspace, test generation, selective application, undo, saving, reopening and version comparison.
- [ ] Deactivate a member and confirm that workspace and Sage access are denied after refresh.

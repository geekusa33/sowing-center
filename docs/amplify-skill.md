# How Sowing Center used the AWS Amplify skill

Sowing Center was built with Codex using the AWS Agent Toolkit’s `aws-amplify` skill. This record combines a local installation check with selected steps from the development conversation. It is a developer-provided record, not a certificate from AWS.

## Installation check

Checked December 14, 2026 (Pacific time). The query returns only the agent and skill names so local filesystem paths stay private.

```sh
aws agent-toolkit list-installed-skills --query "skills[?name=='aws-amplify'].{agent:agent,name:name}" --output json
```

```json
[
    {
        "agent": "Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf)",
        "name": "aws-amplify"
    },
    {
        "agent": "Kiro",
        "name": "aws-amplify"
    }
]
```

## Use during development

At the beginning of the build, Codex read the installed `aws-amplify/SKILL.md` and the skill’s `references/getting-started.md`. The following excerpt is from the Codex build conversation.

> I’ll build a working first version in `sowing-center` and use the AWS Amplify skill to configure hosting. I’ll focus on the path from drafting a statement of work through approval and closeout, with vendor creation available inside the draft.

The commands below are excerpts from the build session, not setup instructions to rerun on an existing project.

1. **Initialize the project.** Codex used the Gen 3 workflow in the skill and ran `aws amplifygen3 local init --app sowing-center --type frontend-only`. The CLI warned that the repository had no app yet. Once the Vite project existed, Codex repeated initialization so Amplify detected the build. The resulting [Amplify configuration](../amplify.jsonc) later evolved to include the backend and a Node API.
2. **Add shared data and authentication.** After reading the skill’s backend setup and sign-in references, Codex ran `aws amplifygen3 local backend add --skip-install` and `aws amplifygen3 local migration create --description "shared sow workflow"`. The [first migration](../migrations/20261215012312_shared_sow_workflow.sql) and [client integration](../cloud.jsx) show the implementation.
3. **Isolate organizations.** Codex used the skill’s guidance on verified email, grants and row-level policies to implement [organization access and approval routing](../migrations/20261215014211_organization_access_and_routing.sql). Separate migrations preserve the history of schema changes.
4. **Keep AI requests on the server.** The skill’s Node adapter and Bedrock integration guidance informed the [server entry point](../server.mjs), [authenticated assistant endpoint](../assistant-api.mjs) and [integration setup](../enable-ai.mjs). The public landing demo uses scripted examples.
5. **Prepare preview deployment.** The [preview script](../preview.mjs) uses `aws amplifygen3 deploy --env preview` and checks migration status. This file documents development work. Hosting status, billing and the final submission URL must be verified separately.

The project started with the [AWS guide to deploying with AI coding agents](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md).

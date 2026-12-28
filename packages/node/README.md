# @jvm-expert/node

Node.js implementations of [agent-skills infrastructure ports](https://github.com/robsonkades/agent-skills/blob/main/packages/core/src/ports/infrastructure.ts).
The CLI uses this package for filesystem access, HTTP, archive reading, hashing,
external commands, environment detection and interactive updates.

`FileConfigStore` reads `config.json` from `AGENT_SKILLS_HOME` or `~/.agent-skills`.
`defaultConfig()` supplies the official Git registry and a one-hour cache lifetime.

[Configuration](https://github.com/robsonkades/agent-skills/blob/main/packages/cli/README.md#registries-and-configuration) · [Composition root](https://github.com/robsonkades/agent-skills/blob/main/packages/cli/src/container.ts)

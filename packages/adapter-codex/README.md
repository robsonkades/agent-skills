# @jvm-expert/adapter-codex

`CodexAdapter` detects Codex and plans skill directories for
[agent-skills](https://github.com/robsonkades/agent-skills). The global root is
`$CODEX_HOME/skills` or `~/.codex/skills`. The project root is `.agents/skills`.
The adapter returns no location for commands or workflows.

It preserves supported `metadata`, supplies a missing `metadata.short-description`
and generates `agents/openai.yaml`. Configure presentation with
`agentOverrides.codex.interface` in `skill.yaml`.

[Supported fields](https://github.com/robsonkades/agent-skills/blob/main/packages/core/FORMAT.md#projection-contract) · [CLI options](https://github.com/robsonkades/agent-skills/blob/main/packages/cli/README.md)

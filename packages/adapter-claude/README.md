# @jvm-expert/adapter-claude

`ClaudeCodeAdapter` detects Claude Code and plans the installed layout for
[agent-skills](https://github.com/robsonkades/agent-skills).

| Kind     | Under the configuration root | Under the project root        |
| -------- | ---------------------------- | ----------------------------- |
| Skill    | `skills/<name>/`             | `.claude/skills/<name>/`      |
| Command  | `commands/<name>.md`         | `.claude/commands/<name>.md`  |
| Workflow | `workflows/<name>.js`        | `.claude/workflows/<name>.js` |

The configuration root is `$CLAUDE_CONFIG_DIR` or `~/.claude`. The adapter projects
Markdown metadata and checks workflow determinism. `AtomicInstaller` writes the files.

[Supported fields](https://github.com/robsonkades/agent-skills/blob/main/packages/core/FORMAT.md#projection-contract) · [CLI options](https://github.com/robsonkades/agent-skills/blob/main/packages/cli/README.md)

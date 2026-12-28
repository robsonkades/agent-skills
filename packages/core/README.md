# @jvm-expert/core

The domain model, resolver, application services and port interfaces for
[agent-skills](https://github.com/robsonkades/agent-skills). Filesystem, network and
command execution are supplied through ports.

Use `AgentAdapter` for a new agent or `SkillRegistry` for a new registry driver.
`@jvm-expert/core/testing` exports `InMemoryFileSystem`, `FakeRegistry` and
`buildPackage` for isolated tests.

[Architecture](https://github.com/robsonkades/agent-skills/blob/main/ARCHITECTURE.md) · [Add an adapter](https://github.com/robsonkades/agent-skills/blob/main/CONTRIBUTING.md#adding-an-adapter)

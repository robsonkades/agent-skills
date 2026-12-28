# @jvm-expert/registry

`LocalRegistry`, `GitRegistry` and `HttpRegistry` implement the
[registry protocol](https://github.com/robsonkades/agent-skills/blob/main/registry/README.md). `DefaultRegistryFactory`
builds the driver for each configured source.

`RegistryFederation` looks up a name in configuration order. The first source
that reports the name supplies its versions. If a lookup fails, a later registry
can answer. Use a qualified reference or `--registry` to choose a source explicitly.

[CLI configuration](https://github.com/robsonkades/agent-skills/blob/main/packages/cli/README.md#registries-and-configuration)

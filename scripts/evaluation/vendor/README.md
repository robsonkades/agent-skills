# Pinned syscall baseline

`moby-seccomp.json` is an unmodified copy of Moby's default seccomp profile,
Copyright The Moby Authors, licensed under [Apache-2.0](../../../LICENSE).

- Source: [moby/profiles at a0fa708](https://github.com/moby/profiles/blob/a0fa70805f742f7da15b367770d802ea2a86c68b/seccomp/default.json)
- Original SHA-256: `3320527d4568265ac97a077609b1bfd4cfd0d789eeb9239b7e094b1526675406`
- Retrieved: 2026-11-30

[seccomp.mjs](../seccomp.mjs) verifies these exact bytes before deriving the explicit
`nested-userns-v1` profile. It adds five syscalls: `clone` with exactly
`SIGCHLD | CLONE_NEWNS | CLONE_NEWUSER | CLONE_NEWIPC | CLONE_NEWPID | CLONE_NEWNET`,
`unshare` with exactly `CLONE_NEWUSER`, and `mount`, `pivot_root`, `umount2`.
All baseline rules remain. The profile is limited to Linux amd64; `clone3`, `setns`,
`bpf` and other privileged calls do not gain new permissions.

This expands kernel syscall exposure relative to the daemon default. Mount operations
still require capabilities in the owning user namespace. The actor has no outer
capabilities, and readonly mounts, network isolation, resource limits and independent
probes remain mandatory. This is an explicit per-container policy, never a retry or
fallback, a daemon modification, `unconfined`, privileged mode or added `SYS_ADMIN`.
See [qualification evidence and limits](https://github.com/robsonkades/agent-skills/blob/v2.4.0/evals/runtime-qualification.md).

# @jvm-expert/installer

`AtomicInstaller` turns an adapter's layout into an installed directory or single file.
It stages files beside the destination, swaps the package into place and records
file hashes for drift detection and removal. Each target commits independently.

`SafeExtractor` checks archive entries and size limits using the shared path rules
from `@jvm-expert/core`.

[Installation lifecycle](https://github.com/robsonkades/agent-skills/blob/main/ARCHITECTURE.md#5-installation-lifecycle) · [Security policy](https://github.com/robsonkades/agent-skills/blob/main/SECURITY.md)

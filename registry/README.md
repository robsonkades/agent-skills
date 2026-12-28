# Registry protocol

A registry lists package versions and supplies a manifest and the corresponding files
for each version. The CLI supports local directories, Git repositories and HTTP
indexes. See [CLI configuration](../packages/cli/README.md#registries-and-configuration)
for user settings.

For renamed and retired packages, see the [migration map](MIGRATIONS.md).

## The index document

Local and Git registries place `registry/skills.yaml` at the root. HTTP registries
serve a YAML or JSON index at the configured URL. Both use the same
[index parser](../packages/core/src/domain/registry-index.ts).

This minimal example describes a directory registry. For a real release, include
the [computed integrity](../packages/core/FORMAT.md#integrity) of each version.

```yaml
schemaVersion: 1
name: team
skills:
  - name: team-review
    description: Review a change for missing regression tests before opening a pull request.
    keywords: [review, regression]
    latest: 0.1.0
    versions:
      - version: 0.1.0
        path: skills/team-review
```

| Field                                        | Contract                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `schemaVersion`                              | Defaults to `1`. Higher versions are rejected.                                                               |
| `name`, `updatedAt`                          | Optional metadata. The registry name defaults to its configured name.                                        |
| `skills`                                     | List of package records. Omission yields an empty index.                                                     |
| `skills[].name`                              | Required [package name](../packages/core/FORMAT.md#manifest-fields).                                         |
| `description`, `keywords`                    | Searchable package summary and list of strings.                                                              |
| `latest`                                     | Optional exact version. Defaults to the newest non-deprecated version, or the newest if all are deprecated.  |
| `versions`                                   | Required nonempty list per package, sorted newest first on load.                                             |
| `versions[].version`                         | Exact semantic version.                                                                                      |
| `versions[].path`                            | Package directory relative to a local or Git root.                                                           |
| `versions[].tarball`                         | Absolute or index-relative archive URL for HTTP.                                                             |
| `versions[].integrity`                       | Optional digest checked against downloaded content during install.                                           |
| `versions[].publishedAt`                     | Optional publication timestamp.                                                                              |
| `versions[].deprecated`, `deprecationReason` | An exact constraint can still select a deprecated version. Install warns and includes the reason if present. |

Supply one location per version. The parser rejects simultaneous `path` and
`tarball` fields. Fetching requires the location appropriate for the driver.
The resolver selects from the listed versions using the requested constraints.

## Registry kinds

### Local

Use an absolute path or a `file://` URL pointing to the directory that contains
`registry/`. A relative path is resolved from the CLI's working directory when the
registry is used. For example, on a machine with a registry at `/srv/team-skills`, run

```bash
agent-skills registry add team /srv/team-skills --kind local
agent-skills search review --registry team
```

The local driver reads the package directory named by each version's `path`.

### Git

The default registry is `https://github.com/robsonkades/agent-skills.git`. The Git
driver requires `git` on `PATH`. It uses a shallow checkout under the manager's
`cache/git/` directory and reads it as a local registry. The default cache lifetime
is 3,600 seconds. Preview commands can also populate or refresh the cache.

For a private registry, replace the URL and branch in this example.

```bash
agent-skills registry add company https://git.example.com/team/skills.git --kind git --ref main --first
```

An explicit `--ref` takes precedence over a URL fragment.

### HTTP

Point the CLI at the index itself, for example

```bash
agent-skills registry add cdn https://skills.example.com/index.json --kind http
```

Use `tarball: ./team-review-0.1.0.tar.gz` in place of `path` for the sample version.
Package archives can be flat or wrapped in a shared top-level directory. The
extractor checks file types, paths and size limits. The HTTP driver verifies that the
manifest name and version agree with the request.

The HTTP driver can fall back to a cached index when fetching it fails. Getting a
manifest for `info` or installation still requires the archive. Use HTTPS for
remote sources. See [transport and archive limits](../SECURITY.md#controls).

## Search ranking

Within each registry, every query term must occur in the combined package name,
keywords and description. Matching ignores case. For the full query, results
rank by exact name, name prefix, exact keyword, name substring, keyword substring,
then description substring. Ties sort by package name.

For example, `PR` matches an explicit keyword on `development` and two letters
inside `spring-boot`. The keyword wins. Historical names work the same way.
They help users find the current name, while installation still resolves a
package by name and version. See the [ranking implementation](../packages/registry/src/search.ts).

Across registries, results follow registry order. Use `--registry <name>` to
inspect a single source.

## Precedence and conflict resolution

- `registry list` shows lookup order. `registry add` appends unless given `--first`.
- For an unqualified name, the first registry that answers that it has the package
  supplies **all** candidate versions. An unsatisfied range there fails even if
  another registry has a matching version.
- A failed name lookup is skipped, so an outage can change which registry answers.
  `search` aggregates available results and marks shadowed duplicates. Use
  `doctor` to diagnose connectivity.
- `install company:team-review` qualifies one name. `install team-review --registry company`
  restricts unqualified lookups, including dependencies and suggestions.
- A project lock records the source and pins versions. Ordinary resolution still
  uses current registry configuration. A same-version digest mismatch stops installation.

## Maintaining a registry

This repository generates [its index](skills.yaml) from `skills/`.
Run `npm run registry:build` after changing packages and `npm run registry:check`
to verify the result. Each checkout advertises one version per package. Preserve
older payloads and index revisions if you need to serve old pins.

To implement another driver, start with the
[registry ports](../packages/core/src/ports/skill-registry.ts) and
[driver factory](../packages/registry/src/factory.ts). Use the existing
infrastructure ports for filesystem access, commands and HTTP.

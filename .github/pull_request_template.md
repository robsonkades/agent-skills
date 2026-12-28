## What and why

<!-- What changes, and what problem it solves. The diff shows the "what"; explain the "why". -->

## Type

- [ ] Bug fix
- [ ] New feature
- [ ] New skill
- [ ] New agent adapter
- [ ] Documentation
- [ ] Refactor

## Checklist

- [ ] `npm run verify` passes
- [ ] Behavior changes have tests and bug fixes have a regression test
- [ ] Documentation updated if behaviour changed
- [ ] `CHANGELOG.md` updated under Unreleased, for anything user-visible
- [ ] Conventional commit messages

## For a skill

- [ ] `agent-skills validate <path> --strict` passes
- [ ] The description says what it covers **and when to use it**
- [ ] Detail is in `references/`, not in `SKILL.md`
- [ ] No agent-specific instructions in the body
- [ ] Published skills with changed content have a new version
- [ ] Catalog entries and migration links are current in `SKILLS.md`
- [ ] `npm run registry:build` re-run

## For an adapter

- [ ] Paths verified against the real agent, not just its documentation
- [ ] Workspace dependencies are limited to `@jvm-expert/core`
- [ ] Registered in workspaces, project references, boundary checks, CLI and release order
- [ ] Tests cover detection, locations, projection and purity

## Breaking changes

<!-- None, or what breaks and how to migrate. -->

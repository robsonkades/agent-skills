# Repeated Java source changes

Read before applying one transformation across multiple occurrences. Identify the
authoritative sources, generated outputs, participating modules, release and the exact
old symbol or syntax. Separate automated changes from manual corrections.

## Prove the match set

- For overloads, imports, shadows, generics and overrides require a resolved semantic
  model. Use an available IDE or an existing version-compatible transformation tool.
  BAN regex as symbol resolution. Plain text search is useful for discovering candidates,
  configuration and string-based references.
- For a recipe inspect its version, complete action list, attribution classpath and
  exclusions. Never install a plugin or alter production build configuration just to
  preview a rename. Inspect scripts and effects before running.
- Create one known match and a near miss in isolation. Preview the change and reconcile
  expected vs actual matches. A successful no-op may indicate missing attribution.
  Check generated files, resources, comments, reflective names and external consumers
  the tool cannot see. Fix generators or templates at their source.
- Work in independently checkable slices. Avoid unrelated formatting. Preserve local edits.
  Inspect partial output after a failed run before retrying. Never replace a working
  tree with a clean checkout to recover from a recipe failure.

## Verify

Compile affected consumers and test the behavior behind at least one representative
change for each distinct transformation. Run the preview again to confirm convergence
where idempotence is intended. Search for residual references and verify near misses
are unchanged. For mixed manual and automatic repairs review the final combined diff.
Report tool and arguments, known candidates, matches, changes, deliberate exclusions
and unresolved paths. A zero exit code cannot establish migration coverage.

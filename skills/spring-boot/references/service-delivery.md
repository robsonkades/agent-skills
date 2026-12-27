# Deliver a complete service

Use for creation and whole-service acceptance reviews. In review mode evaluate these steps
against the existing implementation and report gaps without editing.

## Define the minimum complete path

1. List requested operations and actual actors. Identify protected data, validation,
   identity, uniqueness, lifetime, expected failures and what success promises.
2. Map each operation to an entry point, use case, access decision, durable effects,
   integrations and observable response. Record one failure that would disprove each promise.
3. Read [configuration](configuration/guide.md) and [testing](testing/guide.md). Apply all
   other matching root routes, including access policy for a new public surface.
4. Prefer the existing layout. For an unconstrained new service, group by business feature.
   Introduce separate persistence models, use-case classes or ports only for a concrete
   dependency, lifecycle or substitution requirement. Preserve a chosen architectural style.

## Implement by use case

- Start with one usable operation and finish every requested operation. NEVER invent CRUD
  endpoints, an identity provider, a broker or a deployment platform to fill a template.
- Treat business registrations as durable unless explicitly disposable. Use the approved
  engine, versioned schema and database-enforced invariants. If the runtime is unavailable,
  deliver the real path and name the missing execution evidence. An in-memory fallback or
  repository mock cannot satisfy durability.
- Resolve access before exposing mutations. Reuse verified platform policy. Unknown gateway
  enforcement, issuer or tenant policy remains a decision gap. Keep independent work moving.
- Supply runnable configuration without embedded secrets, required migrations, build and
  startup instructions, representative requests and recovery steps for relevant failures.
  Bound startup, shutdown and downstream work. Choose probes by what operators can act on.

## Prove the assembled behavior

Exercise the actual application path. For persistent services, migrate an empty disposable
database, check supported upgrade paths, write, restart against retained data and read back.
Race equivalent canonical identifiers when uniqueness is promised. Verify the winning state
and the exact conflict. For secured paths check denied callers leave state unchanged.
For collections traverse a page boundary with equal sort keys. Compare published contracts
to runtime behavior within the selected mode. Exercise missing settings and the most
consequential dependency failure.

Report the command, result and evidence per acceptance criterion. Distinguish a context test,
a running service and an actual packaged launch. Never close delivery on a stub, a test count
or a list of unresolved essential requirements.

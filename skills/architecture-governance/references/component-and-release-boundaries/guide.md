# Check the actual dependency graph

## Edges and cycles

1. Identify the graph the standard governs. Pin active profiles, module outputs, source
   sets, scopes, artifact versions and consumer runtime. Keep package imports, build
   ordering, module descriptors and runtime calls separate.
2. Capture the resolved graph using the project wrapper. For example use
   `./mvnw dependency:tree -Dscope=runtime` or
   `./gradlew :app:dependencies --configuration runtimeClasspath` for the runtime view.
   Verify the configuration contains the shipped dependencies. Inspect the packaged
   result for bundled, shaded or omitted components.
3. For each prohibited edge report source, target, introducing dependency and exact file.
   For cycles show the closing edge and complete directed path. Use the structural test
   from the framework guide for package slices. Confirm every governed package maps to a
   slice. Check Maven parent, plugin and build-extension edges separately when relevant.
4. Test an allowed dependency and an otherwise compiling prohibited edge. For a cycle
   use a two-way fixture and require the named cycle. An unrelated build failure leaves
   the gate unverified. Do not remove a real dependency solely to silence a graph tool.

## Dependency and license gates

Use the approved inventory generator and policy for the distributed artifact. Identify
direct and transitive components, actual versions, applicable licenses, exceptions and
feed age. Reject a claim of full coverage when the inventory omits required artifacts.
Never infer permission from a missing license or the project's own license.

Example CI step for a policy that explicitly permits only listed single SPDX identifiers.
Supply a trusted JSON array of allowed IDs and an independently reconciled inventory of
`{component, license}` rows. For expression policies use the project's SPDX evaluator.
An unresolved expression requires a decision. Never split an expression on spaces.

```sh
node --input-type=module - "$APPROVED_IDS" "$INVENTORY" <<'JS'
import { readFileSync } from 'node:fs';
const [allowed, rows] = process.argv.slice(2).map(p => JSON.parse(readFileSync(p, 'utf8')));
const id = s => typeof s === 'string' && /^[A-Za-z0-9][A-Za-z0-9.+-]*$/.test(s)
  && !['NONE', 'NOASSERTION'].includes(s);
if (!Array.isArray(allowed) || !allowed.length || !allowed.every(id)
    || !Array.isArray(rows) || !rows.length) throw Error('Missing policy or inventory');
for (const row of rows) {
  const {component, license} = row ?? {};
  if (typeof component !== 'string' || !component.trim() || !id(license)) {
    console.error('INCONCLUSIVE', JSON.stringify(component));
    process.exitCode = 1;
  } else if (!allowed.includes(license)) {
    console.error('FAIL', JSON.stringify({component, license}));
    process.exitCode = 1;
  }
}
JS
```

Verify an allowed component, a prohibited transitive component, an unknown license and
an empty export. Test the inventory reconciliation separately by dropping one component.
For vulnerability policy verify the configured score boundary, applicability, clock origin,
remediation deadline and stale-feed behavior with a safe synthetic finding. Keep advisories
and deadline breaches distinct from a ban on introducing new dependencies.

## Published consumers

Build a separate consumer using the candidate publication and its actual metadata. Disable
workspace substitution. Compare source compilation, linking an existing binary and execution
on supported runtimes including the oldest. A producer build or converged graph cannot
prove consumer compatibility. Report the resolved artifact, failing path, consumers,
required support window and smallest compatible fix.

# Local checks for the worked example

Use these checks when changing or reviewing the worked example's structural guard, validation
or evaluator. The [extractor](../../scripts/extract-probe.mjs) takes the actual fenced Java blocks
from [the example](worked-example.md) and inserts them into the
[fixture template](../../assets/InterpreterProbe.java.template). Keeping the folds in one source
avoids testing a stale hand-copied implementation.

The template supplies deliberately small domain types, assertions and a checked compilation
boundary. It is a teaching fixture, not a parser, production evaluator API, SQL translator or
safe wrapper around an expression engine. Read both inputs and the helper before running them;
extracting source is not a safety check on arbitrary edited code.

## Inputs, outputs and execution

Requires Node.js with ES modules and the built-in `node:assert`, `node:fs` and `node:path` APIs,
plus a JDK supporting `--release 21`. No npm package, external Java library, download or network
service is used. Inspect available versions; do not upgrade a target application to run the
optional example. The recorded validation uses Node.js 25.6.1 and Temurin 25.0.3 with Java 21
API/bytecode targeting; it does not establish execution on a Java 21 runtime.

Run from a repository checkout or disposable copy of this guide. Choose a **new, nonexistent**
scratch directory with an existing parent, outside real agent configuration and application
source directories. The helper writes exactly three generated source files under its `src/probe/`
child; the following compiler command adds classes in that scratch directory. It refuses an
existing destination rather than overwriting earlier results. It does not compile, execute,
install anything or clean up files automatically.

PowerShell, from the skill directory (the parent `.tmp` may already exist):

```powershell
New-Item -ItemType Directory -Force -Path .tmp | Out-Null
$probeRoot = '.tmp/interpreter-check'
node scripts/extract-probe.mjs $probeRoot
if ($LASTEXITCODE -ne 0) { throw 'Example extraction failed' }
javac --release 21 -d "$probeRoot/classes" "$probeRoot/src/probe/Filter.java" "$probeRoot/src/probe/Operator.java" "$probeRoot/src/probe/InterpreterProbe.java"
if ($LASTEXITCODE -ne 0) { throw 'Example compilation failed' }
java -Xmx128m -cp "$probeRoot/classes" probe.InterpreterProbe
if ($LASTEXITCODE -ne 0) { throw 'Example checks failed' }
```

Choose another new scratch path for a subsequent run; no deletion is required. POSIX shells can
use the same three commands with their variable/exit-status syntax. Missing or duplicated source
blocks and template markers fail before generation. Missing tools, failed extraction/compilation,
assertion failure or a skipped run must be reported as such; never run stale classes after failure.

## What a pass establishes

- The extracted Java 21 AST and folds compile without preview features.
- Null children and excessive depth are rejected; the iterative guard handles a directly
  constructed deep AST and counts repeated occurrences of shared subtrees.
- Reached failures, including budget exhaustion under `NOT`, propagate in both evaluators.
  Unreached `AND`/`OR` branches remain unevaluated; a defined missing value is a separate case.
- Validation examines forbidden fields even in a branch that runtime evaluation would skip,
  without invoking their operator/type metadata. The checked boundary rejects invalid filters
  before document access and runs structural bounds before recursive validation.
  Its authorization result is not reusable for a different caller; shared predicates still
  require current authorization on use.
- Field/operator-specific operand shapes are enforced; mutation of a caller-owned literal
  list does not alter the fixture's previously compiled predicate.
- A fixed seed generates 200 bounded trees, compared on four boolean documents for both result
  and operand-read order. This is a finite deterministic test set, not proof for all expressions.

The helper types deliberately support only the tested boolean and collection operations.
They do not implement the full `Operator` vocabulary or demonstrate arbitrary numeric/string
cost bounds. Do not substitute them for the domain contracts described in the worked example.

## Checks that remain separate

Parser limits/full-input consumption, public diagnostic serialization, tenant scoping, actual
engine cache isolation, concurrency, target-dialect SQL null/error/ordering behavior and
performance all need their own fixtures. The JUnit/property-style snippets in the worked example
remain proposed tests requiring the project's framework and generators. No benchmark or agent
evaluation is performed here; a successful source probe does not prove either improvement.

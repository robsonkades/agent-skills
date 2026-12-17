# Runnable contract examples

Use [ObjectContractCheck.java](../../scripts/ObjectContractCheck.java) when a small executable
example helps distinguish the contracts in this guide. Read the relevant equality, ordering
or diagnostic reference first. The file contains teaching types and deliberately defective
negative controls; do not copy the whole fixture into an application or treat its passing
result as validation of that application's classes.

## Run only when useful

Requires a JDK supporting Java 16 source/API compilation and a Java 16+ runtime. There are no
external libraries, network requests, project discovery or application inputs. From the skill
directory, replace `SCRATCH_DIRECTORY` with a fresh directory outside the installed skill and
outside application build outputs. Compile there to avoid mixing old and new classes:

```text
javac --release 16 -d "SCRATCH_DIRECTORY" scripts/ObjectContractCheck.java
java -cp "SCRATCH_DIRECTORY" ObjectContractCheck
```

Run the second command only after compilation succeeds. Expect five `PASS:` lines and
`PASS: 5 contract groups`; assertion failures exit unsuccessfully. No `-ea` switch is needed.
Record compiler and runtime versions separately: `--release 16` on a newer JDK checks the
source/API target, not execution on a Java 16 runtime. If the toolchain is unavailable or the
consumer targets older Java, inspect the fixtures and use compatible caller tests; do not
upgrade the project just to run these examples.

## What each group establishes

| Group                | Positive contract                                                                                                                                                                              | Deliberate negative or boundary                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Diagnostic rendering | Explicit redaction or safe component representations hide hostile values, including through collection rendering.                                                                              | Raw strings and an unsafe sibling disclose inputs; accessors still return the original secret. No serializer protection is asserted. |
| Ordering             | Natural order rejects a null argument; an external comparator accepts null elements. Descending score, null-last keys and ascending id ties are checked separately, with finite pairs/triples. | A null-friendly comparator delegated directly from `compareTo` accepts null, violating `Comparable`.                                 |
| Array records        | A content-value record copies both input and accessor arrays, matches equality/hash, reconstructs equal and remains findable after attempted alias mutation.                                   | Raw array identity is a valid different contract; copying arrays while retaining generated equality breaks reconstruction.           |
| Equality dispatch    | `equals(Object)`, typed calls and hash collection lookup agree; a retained typed overload delegates without recursion.                                                                         | An accidental typed overload can pass direct calls while `Object`/collection calls disagree, even with identical hashes.             |
| Floating point       | Record equality treats NaNs as equal and distinguishes signed zeros; equal instances share hashes and support set lookup.                                                                      | Primitive `==` has different NaN/zero behavior; unequal hashes are never required.                                                   |

The array fixture's constant diagnostic text is a disclosure choice, not an encoding. It keeps
the `byte[]` component/accessor type and rejects null arrays. A borrowed-array identity key has
different ownership semantics and should not be converted solely to imitate this example.

## Apply evidence to the consumer

Transfer the relevant property to the actual type and collection operation, including its
identity, subtype and lifecycle policy. Finite fixture cases can expose defects; they do not
prove all values satisfy the relation. The overload example runs freshly compiled code. To
verify binary compatibility, compile a caller against the old artifact, then run those unchanged
caller class files against the replacement; removing the typed descriptor must not be hidden
by recompiling the caller. ORM proxy/SQL behavior, target-JDK execution and agent decisions
require their own evidence. A fixture run alone establishes none of them.

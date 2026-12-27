# Bound and verify object input

Read for untrusted serialized data, filter configuration or changes to filter composition.
Prefer removing the object reader. If it must remain, inspect the actual runtime, stream
creator, launch policy and reachable graph before accepting any input.

## Check every enforcement point

1. Bound raw and expanded bytes before buffering and throughout reading. Enforce graph
   depth, references and array lengths separately. A filter checks bytes at callbacks.
   Primitive values and directly encoded strings can lack class callbacks. NEVER rely
   on `maxbytes` as the only total input cap.
2. Derive the exact required classes from trusted protocol state. Install the intended
   policy before reading objects. Include required backing arrays and their element
   classes. Reject unlisted reference classes. Never assume a whole module or package
   is safe. Test primitive arrays explicitly when forbidden because pattern filters
   can leave them undecided.
3. Inspect the effective filter factory. A requested stream filter can replace the
   initial policy under the default factory. On 17+ preserve required rejections and
   limits when combining filters. For an authoritative local class list, close its
   undecided reference classes **before** merging with a broader policy. For a
   limits-only filter preserve class decisions owned elsewhere. Test both directions.
4. Check the root type, null policy and field invariants after reading. A cast cannot
   undo earlier hooks. Inspect allowed callbacks. Reject malformed, excessive and
   unexpected data before exposing the result.

## Verify composition in isolation

For filter composition changes MUST inspect the [filter probe](../../assets/FilterCompositionProbe.java).
Use an isolated test JDK 17+ and a fresh external directory in place of `OUT`. Run from
the skill root. NEVER override preconfigured policy or change a production JVM. Compile
first, then run each mode in a separate JVM.

```text
javac --release 17 -proc:none -Xlint:all -Werror -d OUT assets/FilterCompositionProbe.java
java -cp OUT FilterCompositionProbe default-replacement
java -cp OUT FilterCompositionProbe preserving-factory
java -cp OUT FilterCompositionProbe context-roles
```

Require all three mode-specific passes. The first mode is a permissive negative control.
The second must preserve rejection and array bounds. The third must distinguish class
ownership from limits while retaining valid input. Rejected hooks must not increment
the probe counter. Report unavailable checks, including refusal of preconfigured policy.
Exercise outer byte limits, an inert forbidden class, legitimate graphs and over-budget
arrays in the target reader separately.

[ObjectInputFilter contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/io/ObjectInputFilter.html)
· [Serialization filtering](https://docs.oracle.com/en/java/javase/25/core/serialization-filtering1.html)

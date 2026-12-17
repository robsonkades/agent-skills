# API evolution: binary, source and behavioural compatibility

Three distinct promises, breakable independently:

- **Binary**: pre-existing binaries that linked without error continue to link without error.
  This does not guarantee unchanged behaviour or successful execution of new call paths.
  Linkage errors can surface when a reference is resolved or a call executes
  (`NoSuchMethodError`, `AbstractMethodError`, `IncompatibleClassChangeError`,
  `IllegalAccessError`); classify the change using the JLS, not the exception class alone.
- **Source**: client source that compiled before still compiles. Binary and source
  compatibility do not imply each other.
- **Behavioural**: unchanged client code observes the same outcomes. The compiler and the
  linker verify nothing here; only tests and review do.

## Change-kind table

Use JLS chapter 13 for binary guarantees. Check affected consumers separately for
source and behavioural changes. Linkage errors concern previously compiled clients.
The table describes risks for callers that rely on the changed contract.

| Change to a published API                                                               | Binary                                                                                                      | Source                                                                                                      | Behavioural                                                                   | Notes                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Add a method to a non-final class                                                       | OK                                                                                                          | risk: accidental override/static/return/throws clashes                                                      | risk                                                                          | Scan subclasses and inherited methods: additions can change dispatch, including existing super calls, without recompiling clients; recompilation can reveal source clashes                                               |
| Add an abstract method to an interface                                                  | binary-compatible for existing clients                                                                      | concrete implementors need a compatible implementation                                                      | check new calls on old implementations                                        | Invoking the new method on an old implementation that lacks it can throw `AbstractMethodError`. Check inherited methods too                                                                                              |
| Add a `default` method to an interface                                                  | binary-compatible by JLS, invocation may still throw `IncompatibleClassChangeError` on conflicting defaults | may fail on inherited/default clashes                                                                       | risk                                                                          | The body must be valid for every existing implementor; scan sibling interfaces and implementations                                                                                                                       |
| Add a `static` method to an interface                                                   | OK                                                                                                          | normally OK                                                                                                 | normally OK                                                                   | Not inherited by implementors; source imports/names can still collide                                                                                                                                                    |
| Add an overload                                                                         | OK                                                                                                          | may create ambiguity                                                                                        | **risk**                                                                      | Resolution of existing call sites can change: adding `process(long)` beside `process(Integer)` silently captures `process(1)`, because widening beats boxing                                                             |
| Declare a constructor when the class had only an implicit no-argument constructor       | breaks old construction calls unless the no-argument constructor is retained                                | same risk for old construction calls and subclass constructors                                              | review initialization                                                         | An explicit constructor suppresses the implicit one; retain an explicit no-argument constructor with sufficient access and the supported initialization contract                                                         |
| Add a parameter, remove one, or reorder differently-typed ones                          | `NoSuchMethodError` if the old descriptor no longer resolves                                                | can break calls or select a different overload                                                              | check arguments and selected operation                                        | Check erased signatures. Swapping `List<A>` and `List<B>` leaves the same erased parameter types                                                                                                                         |
| Reorder parameters of the same type                                                     | OK                                                                                                          | OK                                                                                                          | breaks if the roles differ and affect the result                              | Test with distinguishable inputs and check the direction of any effects                                                                                                                                                  |
| Widen a parameter type (`ArrayList` → `List`)                                           | `NoSuchMethodError` if the old descriptor no longer resolves                                                | a call can become ambiguous or select a different overload. A lost override can fail the `@Override` check. | check dispatch and intended overrides                                         | An existing subclass method can become an overload. Recompile representative consumers and subclasses, then check which implementation runs.                                                                             |
| Change a return type                                                                    | breaks if the old erased descriptor no longer resolves                                                      | depends on callers and overrides                                                                            | risk                                                                          | Same-erasure generic changes need not break linkage; covariant overrides may retain a bridge. A narrower return can preserve ordinary source callers while breaking overriding subclasses                                |
| Add a checked exception to `throws`                                                     | OK                                                                                                          | breaks callers that neither catch nor declare a covering type                                               | review the failure contract                                                   | A broader existing catch or `throws` can already cover the exception. Check lambda targets and method references too                                                                                                     |
| Remove or narrow a checked exception in `throws`                                        | OK                                                                                                          | can break callers' checked catches and implementations declaring the old exception                          | review the failure contract                                                   | A checked catch can become unreachable; an overriding method cannot declare broader checked exceptions than the revised method. Existing binaries still link                                                             |
| Remove or rename a public member                                                        | can break references that no longer resolve                                                                 | can break calls or change resolution                                                                        | check inherited members and overloads                                         | Keep a compatible forwarding method during migration where possible. Constants can already be embedded in callers                                                                                                        |
| Make a class `final`                                                                    | **breaks** existing subclasses (`IncompatibleClassChangeError` at load)                                     | breaks                                                                                                      | —                                                                             | Same for making it `sealed` against foreign subclasses                                                                                                                                                                   |
| Make an overridable instance method `final`                                             | **breaks** existing overriders (`IncompatibleClassChangeError` at load)                                     | breaks                                                                                                      | —                                                                             | A static method cannot be overridden; JLS treats adding `final` there differently                                                                                                                                        |
| Reduce visibility (`public` → package-private)                                          | **breaks** (`IllegalAccessError`)                                                                           | breaks                                                                                                      | —                                                                             | Increasing visibility preserves binary access but can create source-level override/hiding conflicts; inspect subclasses                                                                                                  |
| Change the value of a compile-time constant (`static final` primitive/String)           | links                                                                                                       | can break constant-expression uses                                                                          | risk: old and recompiled callers can disagree                                 | Old callers retain embedded values; recompilation can reject duplicate switch labels or values outside an implicit narrowing range. Do not publish constants whose values may change                                     |
| Add a component to a record                                                             | breaks unless old constructor/accessor needs are deliberately retained                                      | breaks old constructor calls unless retained; record patterns (Java 21+) change arity                       | changes generated equality/hash/toString; serialization needs separate review | Native record deserialization can supply defaults for missing components, subject to canonical-constructor validation; do not infer wire compatibility from constructor compatibility                                    |
| Add a constant to an enum / a variant to a sealed interface                             | OK                                                                                                          | can break switches required to be exhaustive without `default`                                              | risk                                                                          | Java 21+ compiled exhaustive switches can throw `MatchException` on unexpected variants; older enum switch-expression binaries use `IncompatibleClassChangeError`. Ordinary non-exhaustive enum switch statements differ |
| Strengthen a precondition, narrow accepted input, change ordering/nullability of output | OK                                                                                                          | OK                                                                                                          | **breaks**                                                                    | Compiles, links, and fails in production; a major version despite zero signature changes                                                                                                                                 |

## Widening a parameter can break callers twice

Suppose `Api` exposes two static methods returning `String`, `read(ArrayList<String>)`
and `read(RandomAccess)`. Compile a client calling `Api.read(new ArrayList<String>())`.
It selects the first method because [`ArrayList`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayList.html)
implements `RandomAccess`. Replace just the first parameter type with `List<String>`.

1. Run the existing client class with only the new API. It still requests the old
   [descriptor](https://docs.oracle.com/javase/specs/jls/se21/html/jls-13.html#jls-13.4.14)
   and fails with `NoSuchMethodError` when that method is missing.
2. Recompile the same client against the new API. Both methods accept the argument,
   but neither `List<String>` nor `RandomAccess` is a subtype of the other. The call is
   [ambiguous](https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.12.2.5).
   Without the competing overload, recompilation succeeds while the binary failure remains.

When support for old callers matters, retain the original methods and consider a distinct
name for the broader operation. Test both client forms and the results they observe.

## Constant values are part of the consumer contract

Check the initializer, not only `static final`: a
[constant variable](https://docs.oracle.com/javase/specs/jls/se25/html/jls-4.html#jls-4.12.4)
has primitive or `String` type and a constant-expression initializer. A final field initialized
by `Integer.parseInt("1")` is not such a constant; ordinary callers read that field at runtime.
Changing an initializer later cannot update values already embedded in existing binaries.

Recompilation is not guaranteed to succeed either. Changing `Api.CODE` from 1 to 2 makes a
consumer's `case Api.CODE` collide with its existing `case 2`. Changing an `int` constant
`Api.LIMIT` from 127 to 128 invalidates `byte limit = Api.LIMIT`. The rules for
[switch labels](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.11.1)
and [assignment narrowing](https://docs.oracle.com/javase/specs/jls/se25/html/jls-5.html#jls-5.2)
explain these source failures. Run retained binaries and compile representative constant uses
separately. A new accessor can serve future callers when a value must evolve, but does not
repair already compiled callers or justify deleting the published field without migration.

## Deprecation policy

- Mark with `@Deprecated(since = "<version>", forRemoval = true)` only when removal is intended;
  leave `forRemoval` false for indefinite discouragement. Pair it with a Javadoc `@deprecated`
  tag naming the migration or explaining the absence of a direct replacement. The annotation
  drives tooling; the Javadoc tells the human what to do.
- Under stable SemVer, deprecate in a minor version and remove no earlier than the next
  major, subject to any longer published support window.
- A deprecated member keeps working — deprecation that changes behaviour is a behavioural
  break wearing a warning.

## Semantic versioning as a communication contract

For stable releases using Semantic Versioning (1.0.0 onward), the version number is a
machine-readable compatibility claim about the _published_ surface. Initial development
versions (0.y.z) and projects using another policy need their actual compatibility agreement;
neither a version label nor this guide authorizes breaking supported consumers.

- **Major**: any break in the table above — including purely behavioural ones. "Every
  caller still compiles" is not the test; "no caller can tell the difference, except for
  the fixes we documented" is.
- **Minor**: additive and compatible in all three senses (new methods, new types, new
  default methods you have checked against known implementors).
- **Patch**: behaviour changes only where the previous behaviour contradicted the
  documented contract.

Define the supported surface explicitly. Unexported JPMS packages are strongly hidden from normal
module consumers, but classpath use, reflection/open packages, service providers, serialization,
subclassing and public signatures can still create dependencies. “Internal” documentation reduces
the compatibility promise; it does not erase observed ecosystem coupling or operational risk.

Verification: use an available binary-compatibility checker (such as the project's configured
japicmp or Revapi) against the supported previous release. Inspect its configuration and findings;
its report informs the compatibility decision but does not establish behavioural compatibility.
Keep the old contract suite and representative consumer tests running against the new implementation;
passing covers those exercised cases, not every unknown consumer.

Also test source compatibility by compiling representative downstream source, and run old client
binaries without recompilation. A binary checker cannot prove overload resolution, reflection,
annotation-processing, serialization, JPMS access or behavioural compatibility.

If the checker is unavailable, use supported source/binary comparisons and isolated caller checks
that can run, then report their limited coverage. If the previous artifact or downstream binaries
are missing, identify that evidence gap; recompiling everything against the new API does not test
old-binary compatibility. Do not report the missing gate as passed or introduce CI tooling solely
to complete a small design review. Follow the repository's actual release gates before release.

## Authoritative references

- [JLS Chapter 13: Binary Compatibility](https://docs.oracle.com/javase/specs/jls/se25/html/jls-13.html)
- [JLS 8.4.8.3: Requirements in Overriding and Hiding](https://docs.oracle.com/javase/specs/jls/se25/html/jls-8.html#jls-8.4.8.3) and [JLS 11.2.3: Exception Checking](https://docs.oracle.com/javase/specs/jls/se25/html/jls-11.html#jls-11.2.3) — source hazards when narrowing checked exceptions.
- [MatchException, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/MatchException.html)
- [Java SE 17 switch-expression execution](https://docs.oracle.com/javase/specs/jls/se17/html/jls-15.html#jls-15.28.2)
- [Record deserialization, Java SE 25, step 11](https://docs.oracle.com/en/java/javase/25/docs/specs/serialization/input.html#the-objectinputstream-class)
- [Java Object Serialization compatibility](https://docs.oracle.com/en/java/javase/25/docs/specs/serialization/version.html)
- [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html)

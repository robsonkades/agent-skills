# The Component Principles Applied

The six classical component principles split into two groups: three about **what goes inside
a component** (cohesion) and three about **how components may depend on each other**
(coupling). They come from Robert C. Martin's granularity and stability papers of the
mid-1990s, written when a component meant a linkable binary; the reasoning survives because
the underlying constraint — a released artefact is consumed at a version — has not changed.
The mapping to a modern Java build is direct: a component is a Maven module that is
published, or a JPMS module that is released.

## Cohesion: what belongs in one component

### Reuse/release equivalence

The granule of reuse is the granule of release. If a consumer is to reuse part of a
component, the whole component must be tracked, versioned and released as a unit, because
that is the granularity at which the consumer can depend on it.

The practical consequences are unglamorous and are the ones teams skip:

- Everything in the component shares one version number and one release note.
- A release needs compatibility notes so consumers can decide whether and when to upgrade.
- The component needs an owner who can answer "is this change breaking?".

A proposed independently published component needs someone to own these obligations.
An internal build/encapsulation module can remain useful without its own external release notes.

### Common closure

Classes that change for the same reason, at the same time, belong in the same component. This
is the single-responsibility principle raised to component scale: a component should have one
reason to change.

The payoff is fewer independently evolved artefacts to change and publish for one reason.
That does not imply one consumer rebuild, validation or deployment: a shared library may be
packaged into several applications. Inspect those delivery paths before counting the savings.
The opposite cost is a change to VAT rules touching `billing-core`, `billing-model`,
`tax-common` and `reporting-shared`, each requiring its own publication and compatibility work.

This is the principle to favour while a system is young. Maintainability dominates
reusability when there are no external reusers.

### Common reuse

Classes that are not reused together should not be in the same component. Stated as its
contrapositive it becomes the useful rule: **depending on a component means depending on
everything in it.**

Everything means:

- its resolved transitive dependencies, subject to scopes, optionality and exclusions;
- its support/security policy, which can constrain upgrade timing;
- defects relevant to reachable code, initialization or the shipped artifact's risk profile;
- its removals, because a major bump you do not need still blocks the one you do.

This is the principle that argues components smaller, and the one that indicts `commons`
modules.

### The tension is structural

```text
                    REUSE/RELEASE
                   (larger, versioned)
                        ╱      ╲
                       ╱        ╲
     too many          ╱          ╲       too many
     components       ╱            ╲      unneeded classes
     to release      ╱              ╲     pulled in
                    ╱                ╲
        COMMON CLOSURE ─────────── COMMON REUSE
        (grouped by change)      (split by usage)
                        too hard to reuse
```

The diagram highlights costs when change and reuse needs conflict; it does not prove that
every component has such a conflict. Where they do, decide which cost this system can afford
now. Aligned needs can justify retaining the component, and the answer can change over its life.

**Read the diagram as a trajectory, not a target.** Young system with no external consumers:
sit near common closure. Mature component library with many independent consumers: consider moving
toward common reuse. Moving is a refactor, not a failure.

## Coupling: how components may depend on each other

### Acyclic dependencies

Establish which graph contains the alleged cycle before changing code. Record each edge's
origin, scope and artifact version from the effective build under the failing profiles, source
imports or module descriptor. A runtime callback or a diagram of repository/module membership
does not establish a source/build dependency.

For Maven, include instantiated project, parent POM, plugin, plugin-dependency and build-extension
references; reactor ordering is not limited to application imports. Entries solely in
`dependencyManagement` or `pluginManagement` do not create reactor ordering edges. Follow the
[Maven reactor rules](https://maven.apache.org/guides/mini/guide-multiple-modules.html) for the
project's Maven version; the linked guide describes Maven 3 and routes Maven 4 separately.

Distinguish aggregation (`modules`) from inheritance (`parent`). Listing a module does not make
the aggregator its parent. A reactor parent precedes its child in the sorted build, even when
the modules list puts the child first and no source imports exist. Inspect the parent's coordinates and
inherited configuration in the effective model; reordering the modules list does not remove that
relationship, and sharing a parent does not by itself require lockstep publication or deployment.

If the cycle comes from a build tool depending on the project it builds, inspect that bootstrap
relationship and supported tool versions. Adding an application interface cannot remove a
build-only edge. Removing a real dependency declaration just to make the graph acyclic can hide
required compilation or runtime inputs; validate the resulting build and consumer behavior.

JPMS rejects a cycle in explicit module `requires` directives. In Maven, inspect which edge
closes the cycle. Maven 3.9.15's [ProjectSorter](https://github.com/apache/maven/blob/maven-3.9.15/maven-core/src/main/java/org/apache/maven/project/ProjectSorter.java#L103-L171)
rejects a cycle closed by a project dependency. When a plugin, plugin dependency or build
extension would close one, the [sorter can skip that ordering edge](https://github.com/apache/maven/blob/maven-3.9.15/maven-core/src/main/java/org/apache/maven/project/ProjectSorter.java#L210-L237).
For example, after A depends on B, sorting can succeed even if B declares A as a plugin.
Processing the plugin edge first can change the result. Check the project's Maven version
and exercise the phase that resolves and runs the plugin in an isolated build. Passing
`validate` alone cannot establish that the plugin is available when needed.

Across separately published versions, A can sometimes release against old B and vice versa.
A change requiring both new contracts at once can still force coordination. Consider
inverting an edge, introducing a stable protocol or acknowledging one release unit.

Three mechanical ways, in the order to consider them.

**0. Consider merging the release units.** Appropriate when separate release capability has
no demonstrated value and ownership/encapsulation does not require the split. A cycle or
shared history prompts that assessment; it does not settle it.

**1. Move the offending classes into a third component.** If `orders` depends on `billing` for
`InvoiceNumber`, and `billing` depends on `orders` for `OrderId`, extract both identifiers
into a third component that both depend on and that depends on neither of them.

```text
Before:   orders ⇄ billing            (current reactor/source cycle)

After:    orders ──► identifiers ◄── billing
```

The new component needs coherent ownership and an evolution policy acceptable to both consumers.
Identifiers and value objects are candidates, not proof of stability: meanings, validation rules
or representations may evolve independently. Inspect those change reasons before extracting;
moving disputed vocabulary into `shared` only relocates the disagreement. The acyclic graph proves
that these build edges were removed, not that the new release boundary is worthwhile.

**2. Invert the edge.** If `billing` needs to notify `orders`, `billing` declares the
interface it needs and `orders` implements it. The source dependency now points from `orders`
to `billing`, against the direction of the call (`java-language`, dependency inversion).

Partial Java snippets: `InvoiceIssued`, package declarations, imports and assembly wiring are
omitted. Put the event contract on the same policy side as `InvoiceListener`; the composition
root supplies the implementation without making billing depend on orders.

```java
// in component: billing — billing owns the interface it needs
public interface InvoiceListener {
    void invoiceIssued(InvoiceIssued event);
}
```

```java
// in component: orders — orders depends on billing, not the reverse
final class OrderInvoiceListener implements InvoiceListener {
    @Override
    public void invoiceIssued(InvoiceIssued event) { /* ... */ }
}
```

Merging fits a deliberate shared release unit. Inversion fits a policy-to-implementation
boundary that must preserve the runtime call direction. Moving classes fits genuinely
shared vocabulary, with its ownership and evolution policy established. An interface does
not remove disagreement about vocabulary simply by existing
(`enterprise-application-architecture` (Architecture smells)).

### Stable dependencies

Depend in the direction of stability. "Stable" here means **hard to change**, and it is a
property of position in the graph, not of quality: a component that many others depend on is
hard to change because changing it obliges all of them.

The metric usually quoted is instability, `I = Ce / (Ca + Ce)` — outgoing over total
dependencies, from 0 (depended on by many, depends on nothing; maximally rigid) to 1 (depends
on many, depended on by nothing; freely changeable). `java-language` (cohesion and coupling) covers computing
it over packages.

When `Ca + Ce = 0`, the ratio is undefined; record an isolated component instead of dividing
by zero or assigning stability arbitrarily. State whether edges count classes, packages or
artifacts before comparing values.

Used as a design prompt, an edge from a low-I component to a high-I component deserves examination:
a widely consumed component may import another component's churn. It is not automatically a defect;
runtime adapters, platform contracts and compatible evolution can make the edge appropriate. As a
target — “no module may exceed I = 0.6” — it is numerology.

### Stable abstractions

A classical heuristic says a component's abstractness should rise with its stability. If a component is hard to change
because many consumers depend on its contract, extension points can allow new behavior
without changing that contract. An ordinary interface can be implemented in another module.
A sealed type deliberately restricts direct subtypes: in a named JPMS module they must be
in that same module (or the same package in the unnamed module). Do not propose a sealed
root as an unrestricted cross-module plugin interface.

The two failure positions have names worth knowing because both are common:

```text
   abstract
      ▲
      │ ●  a port / policy component:                        ZONE OF
      │    stable AND abstract — depended on              USELESSNESS
      │    by many, extended not edited                  (abstract, and
      │      ╲                                            nothing depends
      │        ╲                                          on it)
      │          ╲
      │            ╲   the "main sequence" — a balanced
      │              ╲ component sits near this diagonal
      │                ╲
      │  ZONE OF         ╲
      │  PAIN              ╲
      │  (concrete, and      ╲
      │  everything            ●  a leaf adapter or an application:
      │  depends on it)           unstable AND concrete — free to
      │                           change, nothing depends on it
   concrete └────────────────────────────────────────────► unstable
```

The diagonal runs from the top-left (stable and abstract) to the bottom-right (unstable and
concrete). The corners away from it are investigation prompts, not proof of failure.

- **Zone of pain** — bottom-left: concrete and heavily depended upon. Investigate incompatible
  churn and missing extension points; a stable immutable value type may be appropriate here.
- **Zone of uselessness** — top-right: abstract and with no observed dependents. Check external
  plugins, reflection and planned public obligations before deleting an apparently unused API.

Treat the diagonal as a hypothesis-generating diagnostic, never as a score to optimise. It ignores
semantic stability, generated APIs, compatibility policy, ownership and change frequency. A leaf
application module is legitimately concrete and unstable; a port module is legitimately
abstract and stable. Both sit on the line, and neither got there by measuring.

## Mapping to a Java build

| Concept            | Maven                                                             | JPMS                                                                                                        |
| ------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Component boundary | a module with its own artifactId                                  | `module-info.java`                                                                                          |
| What is public     | Java access rules still apply; Maven itself adds no encapsulation | readability plus exports and Java access rules; opens controls reflective access                            |
| Release unit       | the published artifact + version                                  | version metadata can be recorded; selecting compatible artifact versions remains a build/deployment concern |
| Cycle prevention   | reactor rejects cycles of direct project dependencies             | enforced: `requires` cycles rejected                                                                        |
| Consumer pins to   | a version                                                         | nothing — version is the build's job                                                                        |

JPMS enforces module access rules; Maven resolves and publishes artifacts but does not
enforce independent release policy. A JPMS module can be independently published and
versioned, or remain internal. Its descriptor alone establishes neither consumer ownership
nor compatibility support. Check reflection and service loading when introducing it.

Reactor ordering cannot detect package cycles inside one module. Where the architecture
forbids them, check those dependencies before extracting separate modules.

Partial test snippet, requiring the project's compatible ArchUnit/JUnit dependencies and
imports. The wildcard groups direct subpackages; confirm all intended packages were
imported and that the slices cover the relevant edges. Do not add dependencies merely to
use this illustration when an existing architecture check covers the same risk.

```java
@Test
void noPackageCycles() {
    JavaClasses classes = new ClassFileImporter().importPackages("com.example.billing");
    slices().matching("com.example.billing.(*)..")
            .should().beFreeOfCycles()
            .check(classes);
}
```

### Check the published consumer boundary

Inspect the candidate artifact and its published POM or Gradle module metadata, not only
the producer's build. Compile a separate consumer against that publication in an isolated
repository; avoid workspace substitutions that silently supply project outputs or extra
dependencies. Test the actual consumer compile and runtime configurations.

Record supported consumer Java runtimes separately from the producer's build-tool/compiler
JDK. Exercise the published artifact with its resolved dependencies on the oldest supported
runtime, plus other supported runtimes with distinct code paths. `javac --release` targets
the sources being compiled and their platform API use; it does not retarget precompiled
dependencies. A library can preserve every public signature yet introduce a dependency whose
classes the consumer JVM cannot load, producing `UnsupportedClassVersionError`. Inspect the
runtime requirements of the resolved set, not only the library's compiler setting. See the
[javac release contract](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javac.html)
and [unsupported class-version error](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/UnsupportedClassVersionError.html).

If an update raises the supported runtime minimum, treat that as a compatibility/support-policy
change with an explicit migration window. Keep a compatible dependency or supported release
line when consumers cannot upgrade yet; do not silently require a fleet JVM upgrade because
the producer's tests passed. Conversely, compiling with a newer build JDK alone does not
raise the consumer minimum when the emitted artifact and dependencies remain compatible.

For a multi-release JAR, inspect the manifest and the entries selected on each supported
runtime. Newer class files confined to a correctly versioned entry do not by themselves
raise the minimum; rejecting every higher-version entry would reject valid compatibility
arrangements. Test the selected implementations and fallback behavior. See the
[multi-release JAR rules](https://docs.oracle.com/en/java/javase/25/docs/specs/jar/jar.html#multi-release-jar-files).

With Gradle's Java Library plugin, `api` exposes dependencies on the consumer compile
classpath; `implementation` hides them there but still supplies them at runtime. A type in
a public signature can therefore require an API dependency even if the producer compiles
successfully. Maven scopes differ; inspect the published POM rather than translating labels
literally. Reconsider an unnecessarily exposed third-party type with `java-language` (API design).

Consumer resolution can also select a different transitive version from the one used by
the library's CI. Inspect Maven mediation/dependency management or the target Gradle
configuration's constraints and selection reasons. For example, a library compiled against
a newly added method can fail with `NoSuchMethodError` if the consumer selects an older
dependency. Compile the consumer and exercise the affected paths with the resolved runtime
set; successful compilation alone misses that case.

A BOM or lockfile can constrain selection; a dependency-convergence rule checks version
agreement. Neither proves the selected version works for every dependent. Verify a compatible
combination before forcing a version or excluding a dependency. Record supported dependency
versions and tested combinations in the support policy rather than assuming independent library
releases imply arbitrary mixing.

## What these principles do not decide

- **Whether a component should be a separate process.** Nothing here implies distribution;
  every one of these boundaries can live in one deployable (`distributed-systems` (Distribution boundaries)).
- **What the component's API should look like** once you have decided it is one
  (`java-language`, API design).
- **Whether the code should be shared at all**, as opposed to duplicated — see
  [shared code in a fleet](shared-code-in-a-fleet.md).

## Primary references

- [Maven dependency mechanism](https://maven.apache.org/guides/introduction/introduction-to-dependency-mechanism.html):
  scopes, mediation, optional dependencies and exclusions.
- [Gradle Java Library plugin](https://docs.gradle.org/current/userguide/java_library_plugin.html):
  API/implementation separation and consumer compile/runtime configurations. The reference
  served version 9.7.1 when checked on 2026-09-19; verify behavior against the target wrapper.
- [Maven dependency convergence](https://maven.apache.org/enforcer/enforcer-rules/dependencyConvergence.html):
  version agreement within the checked graph, not proof of binary or behavioral compatibility.
- [JLS 21 binary compatibility](https://docs.oracle.com/javase/specs/jls/se21/html/jls-13.html):
  linking pre-existing binaries against changed types and members.
- [JLS 21 modules](https://docs.oracle.com/javase/specs/jls/se21/html/jls-7.html#jls-7.7):
  requires/exports/opens and module rules.
- [JLS 21 permitted subclasses](https://docs.oracle.com/javase/specs/jls/se21/html/jls-8.html#jls-8.1.6):
  sealed hierarchy location constraints.
- [Semantic Versioning 2.0.0](https://semver.org/): public API and compatibility conditions.

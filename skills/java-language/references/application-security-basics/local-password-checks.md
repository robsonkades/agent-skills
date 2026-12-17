# Local password migration and admission checks

Use the complete [Java fixture](../../examples/PasswordMigrationCheck.java) when reviewing a
legacy-pepper migration or an input bound before password verification. It performs only local
synthetic checks, accepts no credentials or target addresses, and prints no passwords/hashes.
It is a teaching fixture, not an authentication service or a production migration command.

The historical encoder is used solely to create and verify an obsolete test row. New writes
use Argon2id. Preserve the application's original verifier and pepper while it remains needed;
if that pepper is unavailable, this example cannot recover it or authenticate its old rows.

## Dependencies and execution

Target Java 21 APIs and bytecode. The recorded runtime check uses Temurin 25.0.3, so it is not
evidence of execution on JDK 21. These are reproducible fixture coordinates, not permission
to change the application's dependencies:

| Coordinate                                            | Version  | Why this fixture needs it                     |
| ----------------------------------------------------- | -------- | --------------------------------------------- |
| `org.springframework.security:spring-security-crypto` | `7.1.1`  | Legacy, delegating and Argon2 encoders        |
| `org.bouncycastle:bcprov-jdk18on`                     | `1.85.2` | Argon2 implementation                         |
| `org.springframework:spring-core`                     | `7.0.4`  | Shared encoder validation calls `StringUtils` |
| `commons-logging:commons-logging`                     | `1.3.5`  | Argon2 construction uses `LogFactory`         |

Use already approved local jars, with exactly these four versions on the fixture classpath.
No jars or dependency downloader are distributed. If they are unavailable, report the missing
prerequisite; use the target project's managed versions for a separate compatibility check.
Read the fixture before execution and keep outputs in a disposable local directory.

In PowerShell, work from a fresh disposable copy of the skill directory. Set `$checkLibs`
to the existing jar directory.

```powershell
$checkLibs = '.tmp/pepper-libs'
$checkClasses = '.tmp/password-check-classes'
New-Item -ItemType Directory -Force -Path $checkClasses | Out-Null
javac --release 21 -proc:none -cp "$checkLibs/*" -d $checkClasses examples/PasswordMigrationCheck.java
if ($LASTEXITCODE -ne 0) { throw 'Fixture compilation failed' }
java -Xmx256m -cp "$checkClasses;$checkLibs/*" PasswordMigrationCheck
if ($LASTEXITCODE -ne 0) { throw 'Fixture checks failed' }
```

On POSIX shells, use `:` instead of `;` between the two runtime classpath entries. Compilation
emits an intentional deprecated-API note for the legacy compatibility fixture. A pass prints
the completed check count; any failed assertion exits unsuccessfully. Do not treat a missing
class, skipped run or successful compilation alone as a passed runtime check.

SHA-256 of the jars used for the recorded local check (identifies the checked bytes; this list
is not an independent publisher-signature verification):

```text
spring-security-crypto-7.1.1.jar 6e8bb2337faccabd30626f917ed1d2bfa9dde982229b6b373b644d1a01635403
bcprov-jdk18on-1.85.2.jar 986b0fb92ec10e0c66b43e036ce0077e6150cfaecd1db9fb92b56672e157afe5
spring-core-7.0.4.jar e347ee91a4814f7925e53749c081b3186c1e902833b7a58818383440d2963577
commons-logging-1.3.5.jar 6d7a744e4027649fbb50895df9497d109f98c766a637062fe8d2eabbb3140ba4
```

## What the checks establish

- The original pepper verifies; wrong passwords and missing/wrong peppers fail. Replacing
  the verifier behind the old policy id breaks compatibility rather than migrating anything.
- Successful verification precedes replacement. New rows record the chosen Argon2id policy
  and parameters; failed verification and unknown/missing/malformed ids never rewrite a row.
- A deterministic reset between read/verification and replacement wins over stale migration.
  `AtomicReference` models a conditional write; it does not test a database, transaction
  isolation, an ORM or session revocation. A stale result is not a login-success decision.
- The fixture's **128-code-point maximum is an example**, not a standard-mandated value.
  Oversized ASCII and supplementary values, null, empty input, lone surrogates and reversed
  pairs never reach the verifier or change the row. The fixture requires well-formed UTF-16.
  [`String.codePoints()`](<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/String.html#codePoints()>)
  combines each valid pair, so 64 and 128 supplementary characters remain verifiable.
  The early UTF-16 bound permits two units per code point. It does not replace transport
  limits before allocating a `String`, or establish capacity under concurrent requests.

Repeat the equivalent conditional-write test against the application's real datastore and
exercise every login/reset/change entry path. Separately test known/unknown-user response
and timing distributions, rate limits, session semantics and the approved legacy recovery
policy. No constant-time guarantee, production security claim or measured agent improvement
follows from this fixture.

## Source contract

Spring Security 7.1.1 source was checked on 2026-11-30:

- [`StandardPasswordEncoder`](https://github.com/spring-projects/spring-security/blob/7.1.1/crypto/src/main/java/org/springframework/security/crypto/password/StandardPasswordEncoder.java): the original secret participates in legacy verification; legacy storage is deprecated.
- [`DelegatingPasswordEncoder`](https://github.com/spring-projects/spring-security/blob/7.1.1/crypto/src/main/java/org/springframework/security/crypto/password/DelegatingPasswordEncoder.java): policy-id routing, changed write-id upgrade and rejection of unmapped ids.
- [`Argon2PasswordEncoder`](https://github.com/spring-projects/spring-security/blob/7.1.1/crypto/src/main/java/org/springframework/security/crypto/argon2/Argon2PasswordEncoder.java): encoded parameters, verification and runtime dependencies.

For the input-length decision and its OWASP/Unicode constraints, read
[`password-policy.md`](password-policy.md#maximum-length-is-also-an-admission-boundary).

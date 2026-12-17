# Review prompts, grep patterns and verification

The questions to ask about code in this area. Each is checkable against code and its relevant
runtime contract; where a mechanical signal exists it is given. Record findings for a review-only
request; implement scoped corrections when fixes are authorized. Use synthetic fixtures, not
discovered live credentials, for verification.

## Password storage

1. **What are the actual KDF parameters, and when were they last benchmarked?** Not the class
   name. `defaultsForSpringSecurity_v5_8()`, `new BCryptPasswordEncoder()` and
   `createDelegatingPasswordEncoder()` need different conclusions: Argon2 defaults fall below
   the cited parameter floor, while bcrypt strength 10 meets its minimum. Check the algorithm
   choice, measured cost and binding standard separately (`password-storage.md` §3).
   Missing benchmark evidence is a gap, not proof of inadequate security.
   Trace the input-size limit before lookup/KDF work, separately from rate/concurrency limits.
   Check the accepted maximum, one above it and Unicode units without truncation; reducing a
   legacy maximum needs recovery planning (`password-policy.md`, maximum-length boundary).
2. **Is a general-purpose digest being used as a password hash?**
   `rg 'MessageDigest\.getInstance\("(SHA|MD5)'` near anything called password. SHA-256 is fast
   by design and enables cheap offline guessing. Note the confusing corner: the same class's
   `isEqual` is the _right_ call for comparison.
3. **Is every hash salted per user, with the salt stored beside it?** A public application-wide
   constant is neither a per-password salt nor a pepper (a pepper must be secret): identical
   passwords remain linkable and one precomputation can attack the whole application.
4. **How is the comparison done?** `rg 'Arrays\.equals|\.equals\(' ` in any file that also
   mentions hash, token, mac, signature or secret. `MessageDigest.isEqual` or the encoder's
   own `matches` — never `Arrays.equals`, never `String.equals`, never `==`.
5. **How do existing credentials adopt the new policy?** Trace successful-login rehash or an
   explicit reset/migration path, preserving old verification until retirement. A grep for
   `upgradeEncoding` is only a lead: the named PBKDF2 encoder inherits `false` (§3 of
   `password-storage.md`), while a changed delegating id can trigger its migration. Preserve
   the original verifier for each id; bare PBKDF2 bytes do not describe their cost or pepper.
   Replacing the old id's configuration can break login before any rehash decision runs.
6. **Does registration cap input at 72 bytes if bcrypt is in use?** Spring Security ≥ 6.3.8 /
   6.4.4 **does** check on `encode` and throws
   `IllegalArgumentException("password cannot be more than 72 bytes")` — the CVE-2025-22228
   fix. An uncaught exception can become a 500. In 7.1.1 `matches` skips the guard even for
   newly written hashes: test a 72-byte password's hash against that prefix plus a suffix.
   Enforce the verification contract too, and plan recovery for existing >72-byte users
   before adding a limit or bcrypt rehash. See `password-storage.md` §3.
7. **Does a domain type's `equals`/`hashCode` include the hash or the secret?** Trace whether
   generated comparison or rendering exposes it outside the credential boundary. A field name
   alone does not prove a remote timing oracle or a broken equality/hash contract.

## Randomness

8. `rg 'new Random\(|Math\.random\(|ThreadLocalRandom'` — then ask what the value is used for.
   Token, session id, API key, OTP, salt, nonce, reset link: all wrong. `Random` uses a 48-bit
   linear-congruential generator; `ThreadLocalRandom` uses different implementation machinery
   but its Javadoc also says it is not cryptographically secure. Java 17's shared
   `RandomGenerator` supertype makes `SecureRandom` and `Xoshiro256PlusPlus` look interchangeable
   at a call site; they are not.
   Also inspect `setSeed` and seeded `SecureRandom` constructors: predictable manual seeds
   can suppress automatic seeding. A secure class name does not repair a low-entropy seed.
9. `rg 'getInstanceStrong'` on a request path or in a bean constructor — it selects from the
   deployment's `securerandom.strongAlgorithms` property and the selected provider may block.
   It is not a universal "more secure" switch: state the required strength/provider behavior,
   initialise deliberately, and load-test the actual runtime image.
10. `UUID.randomUUID()` as a token is **not a cryptographic defect** — 122 bits from a CSPRNG,
    version 4, and the common objection confuses it with UUID v1. It **is** a finding under an
    ASVS L2 assessment: 11.5.1 ends "Note that UUIDs do not respect this condition", naming
    them as not meeting the 128-bit bar. Ask which applies before raising it: where L2 is
    claimed, emit 16 bytes from `SecureRandom` Base64url-encoded; otherwise assess the actual
    entropy requirement and guessing/collision budget before proposing a change.
    `UUID.nameUUIDFromBytes` is deterministic MD5 and unsuitable for unguessable credentials;
    deterministic non-secret identifiers are outside this finding.

## Authorisation

11. **Where does the authorisation decision live, and who else calls that method?** `rg` the
    service method name. A `@PreAuthorize` on one controller plus a scheduler, a message
    consumer, a GraphQL resolver or a second controller warrants tracing its policy and guards.
    Preserve an adequate application-service boundary; report a missing required check only
    after establishing the reachable path. An explicit system operation may have different authority.
12. **Is the check per resource instance or per resource type?** "Has role CUSTOMER" without
    "and this order belongs to them" is IDOR/BOLA.
13. **Where does the subject come from?** `rg '@PathVariable.*[Uu]serId|getUserId\(\)'` in a
    controller — an id from the path, the body or a custom header is a claim, not an identity.
14. **Does the not-found path differ from the not-permitted path?**
    `findById(id).orElseThrow()` _before_ the ownership check, or two distinct error messages,
    is an enumeration oracle.
15. **Can the domain object reach an invalid state by a path that bypasses the DTO?** A
    repository `save`, a migration-loaded row, a message handler. Identify the path by which
    hostile input can violate the invariant; constructor checks do not cover every persistence
    or framework path. General placement and duplication belong to [defensive programming](../defensive-programming/guide.md).
16. **Who is allowed to construct the actor?** A parameter named `Actor` is an obligation, not
    authentication. If roles or tenant arrive from request JSON, the design has only moved the
    confused-deputy bug.
    Can mutable aliases change those trusted claims later, and how long is the snapshot valid?
17. **Can ownership or state change between check and write?** If read/check and mutation are
    separated by a transaction boundary, require an owner/tenant/version predicate on the
    write or appropriate transaction isolation. A unit test of the Java `if` cannot prove this.

## Validation at the trust boundary

18. **What actually invokes validation before use?** For Spring MVC, inspect `@Valid`,
    `@Validated`, applicable method validation or explicit validation, using the resolved
    framework version. Missing one annotation alone is not proof of bypass; send hostile input
    through each relevant entry path and verify rejection before the protected effect.
19. **Is validation being sold as the injection control?** OWASP: "Input Validation should not
    be used as the primary method of preventing XSS, SQL Injection and other attacks."
    Parameterised queries and context-aware output encoding are the control; validation reduces
    impact. If a review comment says "we validate, so we're safe from SQLi", that is the finding.
20. **Is the allowlist a denylist wearing a hat?** Denylists are "trivial for an attacker to
    bypass" and "frequently prevent authorized input, like `O'Brian`". Allowlist _structure_ —
    length, charset class, format — for identifiers, dates and enums; you cannot allowlist a
    product description, and `[a-zA-Z]` for names is a bug report waiting to happen.
21. **Does one layer normalise and another validate the original?** Trim/lowercase/strip in one
    place and the check in another is check-then-use on two different values.
22. **Is a regex applied to attacker-controlled input?** Java's `java.util.regex` backtracks;
    nested quantifiers plus hostile input is a DoS. Mechanics belong to [strings and text](../strings-and-text/guide.md).
23. **Do untrusted bytes reach `ObjectInputStream` or polymorphic Jackson?** Stop and route to
    [serialization hardening](../serialization-hardening/guide.md); write nothing about filters or gadget chains here.

## Secrets and leakage

24. `rg -i -l -g '*.yml' -g '*.yaml' -g '*.properties' 'password|secret|token|api[-_]?key' .`
    lists candidate file names. Inspect values without copying secrets into reports;
    distinguish fixtures and placeholders. File and content filters can miss credentials,
    so this is a triage lead, not a complete scan. A literal value may expose a credential
    in history.
    Authorized incident handling should revoke or rotate an exposed credential before history
    cleanup and verify rejection of the old value. Report the incident need without using the
    credential or changing production state merely because it was discovered during a code review.
    History cleanup reduces residual exposure but cannot revoke copies in clones or backups.
25. **Is a secret in an environment variable being treated as sufficient?** OWASP's Secrets
    Management Cheat Sheet discourages it in its _Containers & Orchestrators_ section: visible
    in `/proc`, in `docker inspect`, in crash dumps and to child processes. Prefer a mounted
    file or an in-memory fetch from a secret store.
26. **Is there secret scanning in CI at all** (`gitleaks`, `trufflehog`, platform scanning)?
    Without it, this automated detection layer is absent; scanning is not proof of no leaks.
27. **Does a record, a Lombok `@Data` class or a JPA entity carry a secret and generate
    `toString()` from it?** `log.info("processing {}", request)` then leaks a value nobody wrote
    into a log statement. Redaction at the encoder (`java-performance` (Structured logs)) is the backstop;
    keeping it out of the type is the control.
28. **Does `e.getMessage()` reach an HTTP body?** _Effective Java_ Item 75 says do not put
    passwords or keys in detail messages; the corollary is not to put detail messages in
    responses — they leak SQL, file paths, class names and internal hostnames. The _shape_ of
    the error contract belongs to `distributed-systems` (RPC and API contracts), the hierarchy to
    [exception design](../exception-design/guide.md); take only the leakage angle.
29. **Was a token or `Authorization` header logged at DEBUG "just while we debug this"?**
30. **Are bearer credentials lifecycle-safe?** Reset tokens and API keys need adequate entropy,
    digest-at-rest, purpose/subject binding, expiry, atomic single use or revocation, and rate
    limiting. Searching only for `SecureRandom` misses replay and database-disclosure failures.
    For short codes, assess the finite guessing space separately: hashing six digits does not
    make them resistant to offline enumeration. Check attempt limits across resends and concurrent
    submissions; a per-request limit is not an account-level guessing budget (`password-storage.md` §5).

## Reversible cryptography

31. `rg 'Cipher\.getInstance\("[A-Za-z0-9-]+"\)'` — an algorithm-only transformation delegates
    mode and padding to the provider. `"AES"` commonly selects ECB in SunJCE, but the portable
    defect is reliance on an unspecified provider default. Require an explicit reviewed
    transformation.
32. **Why is this encrypted rather than hashed, tokenised or omitted?** If equality verification
    is enough, recovery and key custody are avoidable liabilities. If recovery is required,
    identify who can call decrypt and what a datastore-only attacker obtains.
33. **Where is nonce uniqueness enforced per key?** Random GCM nonces need a collision budget;
    counters need durable allocation and crash behavior. "Generated with SecureRandom" is not
    proof of uniqueness at high volume, and a fixed nonce is catastrophic reuse.
34. **What is authenticated as AAD?** Tenant, record id, schema/purpose and key version often
    need binding so a valid ciphertext cannot be transplanted into another context.
35. **Can keys rotate without decrypting everything in one outage window?** Require a versioned
    envelope, old-key read/new-key write, auditable re-encryption, rollback semantics and a
    retirement criterion. Plaintext data keys must not accompany ciphertext; wrapped data keys
    may, provided the wrapping key remains separately protected.
36. **Does authentication failure reach the caller before any plaintext is accepted?** Inspect
    the cipher's operation mode as well as its wrapper: both Java 21
    [`CipherInputStream`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/javax/crypto/CipherInputStream.html)
    and [`CipherOutputStream`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/javax/crypto/CipherOutputStream.html)
    warn that integrity-check exceptions can be hidden during decryption. Successful `close()`
    is not proof that an uploaded ciphertext authenticated; neither is an empty result, since
    empty plaintext can be valid. Prefer direct `Cipher.doFinal` or a vetted authenticated-encryption
    facility with verified failure semantics. Do not publish output from `update` or report
    success before authentication completes. This finding is about decryption: using
    `CipherOutputStream` for encryption is not itself this defect, but still finish encryption,
    including the tag, before publishing its result.
    Large encrypted objects need bounded handling or an established streaming-AEAD protocol,
    not an unbounded buffer or invented chunk framing. Both contracts were checked **2026-10-16**.

## What not to raise

- `UUID.randomUUID()` for a token solely because it is a UUID. Check ASVS L2 or another
  applicable entropy requirement (finding 10), and separate conformance from a demonstrated attack.
- bcrypt at an adequate, measured cost as though the algorithm name alone were an incident.
  Prefer opportunistic migration, but make an explicit project when compliance, compromise
  evidence, inactive accounts or legacy >72-byte semantics require one.
- A missing `char[]` by itself. Explicit clearing can shorten exposure but cannot guarantee
  erasure of collector or framework copies (`password-storage.md` §7); raise it where lifetime
  control is real or a JDK API already accepts `char[]`, not as ceremonial compliance.
- A middle-layer check duplicating a boundary check. Real, but it is
  [defensive programming](../defensive-programming/guide.md)'s finding, not this guide's.
- Composition rules as a _strengthening_. NIST 800-63B-4 SHALL NOT; ASVS 6.2.5 agrees.
- A helper's name or signature as proof that cryptography is safe or unsafe. Inspect nonce
  allocation, AAD, envelope version, tag failure, key custody and rotation. A reviewed adapter
  can encapsulate these; report a lost invariant rather than requiring every caller to manage them.

## Verification — how you know it improved

Design changes in this area are verifiable, and each one should be:

| Change                                  | Verification                                                                                                   |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Authorisation enforced by the operation | Call the protected method with a foreign actor; assert refusal and no mutation, including aliased claims       |
| Dummy-hash on the not-found path        | Compare latency distributions across warm/cold paths; no class should omit a KDF run                           |
| Constant-time comparison                | Review the verifier contract and input lengths; test matching and same-length unequal values                   |
| Parameters raised to OWASP              | Check the algorithm and cost recorded for a newly persisted credential                                         |
| Successful-login migration              | Verify an old credential, then check the persisted target policy and password verification                     |
| Secret removed from a type              | Assert `toString()` of the type does not contain the value                                                     |
| Single-use token lifecycle              | Race two redemptions against the real datastore; exactly one transition succeeds                               |
| Short-code guessing controls            | Verify exhausted attempts remain exhausted across resend and concurrent attempts; report offline hash limits   |
| Authenticated decryption                | Alter ciphertext, tag and AAD; use a wrong key; assert rejection and no accepted plaintext or protected effect |

For migration, decode the stored parameters or resolve the row's explicit policy version;
a changed hash alone proves nothing about the cost because a new salt changes it too.
Assert that a wrong password leaves the row untouched and that migration's conditional
write cannot overwrite a concurrent password reset. Cover the old format's encoding and
length boundaries. A vetted library verifier is valid without a visible `MessageDigest.isEqual`
call; functional tests alone do not establish a constant-time guarantee.
For PBKDF2, test that an old id still verifies under the original settings, signals migration
under the new write id, and remains untouched after a wrong password. Verify that new credentials
use the new id and that missing/unknown ids reject without falling back to plaintext comparison.

For a bounded, complete synthetic migration and admission example, read
[`local-password-checks.md`](local-password-checks.md). Its stale-write interleaving exercises
the intended compare-and-set contract in memory; repeat the equivalent reset race against the
application's actual datastore before claiming transaction behavior is verified.

Two further signals, both cheap:

- **Callers covered.** Trace the required policy and actual guard for each relevant caller;
  more actor parameters alone do not prove better enforcement.
- **Policy ownership.** Trace each credential format's authoritative parameter definition and
  migration rule. Independent duplicated settings can drift; coordinated edits to configuration,
  tests and deployment capacity are not themselves a defect.

Validation activation was checked against the [Spring MVC validation reference](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-validation.html)
on 2026-09-10. Framework wiring remains outside this guide; use the project's resolved version.

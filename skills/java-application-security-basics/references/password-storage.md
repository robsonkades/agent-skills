# Password storage, peppering and randomness

Every figure below carries its source and the date it was read. Guidance moves; a parameter
without a date is a parameter nobody can audit. Original web-source checks were **2026-08-27**;
later checks are dated locally.

## 1. OWASP parameters

From the OWASP Password Storage Cheat Sheet (continuously versioned from `master`; there is
no release number — cite by fetch date).

**Argon2id.** Three parameters: minimum memory size `m`, iterations `t`, parallelism `p`.
Each row is an equivalent-security alternative — pick one row, do not mix.

| m              | t   | p   |
| -------------- | --- | --- |
| 47104 (46 MiB) | 1   | 1   |
| 19456 (19 MiB) | 2   | 1   |
| 12288 (12 MiB) | 3   | 1   |
| 9216 (9 MiB)   | 4   | 1   |
| 7168 (7 MiB)   | 5   | 1   |

**scrypt**, if Argon2id is unavailable: `N=2^17 (128 MiB), r=8, p=1` / `N=2^16, r=8, p=2` /
`N=2^15, r=8, p=3` / `N=2^14, r=8, p=5` / `N=2^13, r=8, p=10`.

**bcrypt** — "The work factor should be as large as verification server performance will
allow, with a minimum of 10." And: "bcrypt has a maximum length input length of 72 bytes for
most implementations, so you should enforce a maximum password length of 72 bytes."

**PBKDF2**, where binding requirements call for a FIPS-validated implementation:
HMAC-SHA256 **600,000** iterations; HMAC-SHA512 **220,000**. Verify the actual cryptographic
module and approved operating mode; selecting PBKDF2 alone is not certification. SHA-1 is
legacy-only and is deliberately omitted as a new-storage option. These SHA-256/SHA-512
figures were rechecked against OWASP on **2026-09-10**.

**Upgrading legacy hashes.** Verify the old format, then hash the successfully authenticated
password directly with the new KDF; reset inactive accounts when retiring old verification.
Offline wrapping of an existing hash, such as `bcrypt(md5($password))`, is only a temporary
migration option: OWASP warns that layering can make cracking easier. A leaked inner hash
can enable password shucking, and wrapping does not repair an earlier credential exposure.
Do not adopt that notation as a generic recipe: specify the legacy byte encoding, outer
input encoding and length constraints, distinguish wrapped rows from direct hashes, and
replace wrapped rows on successful login. Use reset/recovery when the exposure or legacy
semantics require it. See OWASP's [legacy migration](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#upgrading-legacy-hashes)
and [bcrypt pre-hashing cautions](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#pre-hashing-passwords-with-bcrypt),
rechecked **2026-09-21**.

## 2. Argon2id versus bcrypt — the live disagreement

OWASP is unambiguous: Argon2id first, scrypt if unavailable, bcrypt for legacy, PBKDF2 where
FIPS demands it. Practitioners are not, and both positions are defensible.

- **The technical crux is memory-hardness, and it is quantitative.** bcrypt uses a small fixed
  working set, whereas an Argon2id configuration at 46 MiB has a hard upper bound of roughly
  178 simultaneous working sets in 8 GiB before implementation overhead. Actual attacker
  throughput also depends on bandwidth, compute, occupancy and implementation quality; memory
  capacity division is a bound, not a cracking benchmark.
- **The counter-position**: bcrypt at an adequate measured cost is not made immediately unsafe
  by the existence of Argon2id. Migration has user, availability and operational risk; the
  urgency depends on the offline-cracking model, compliance bar and legacy 72-byte estate.
- **A JVM-specific complication that appears in essentially no blog post.**
  `Argon2PasswordEncoder`'s own class javadoc: _"The currently implementation uses Bouncy
  castle which does not exploit parallelism/optimizations that password crackers will, so
  there is an unnecessary asymmetry between attacker and defender."_ On the JVM the
  defender's Argon2 is slower per unit of work than an optimised cracker. Treat this as a
  capacity and implementation-selection constraint, not as evidence that bcrypt has equivalent
  attacker economics.

## 3. Spring Security encoder facts (verified against the `spring-security-crypto:7.1.1` sources jar)

`spring-security-crypto` needs no Spring _context_ — you do not need the framework to use
`PasswordEncoder`. Check runtime dependencies for the selected encoder. In 7.1.1, the Argon2
example below needs `spring-core` (`org.springframework.util.StringUtils`, used by
`AbstractValidatingPasswordEncoder.matches`) and `commons-logging` (Argon2's
`LogFactory.getLog(...)` field), in addition to BouncyCastle. The crypto POM declares neither
`spring-core` nor `commons-logging`; do not rely on it to bring them transitively. Missing
logging fails at Argon2 construction; missing core fails at `matches`, even if compilation
succeeded. PBKDF2 itself has no logging dependency. These runtime distinctions were checked
against the pinned classes on **2026-10-27**.

```java
public interface PasswordEncoder {                                  // ...crypto.password
    @Nullable String encode(@Nullable CharSequence rawPassword);
    boolean matches(@Nullable CharSequence rawPassword, @Nullable String encodedPassword);
    default boolean upgradeEncoding(@Nullable String encodedPassword);   // default: false
}
```

`upgradeEncoding` signals that an authenticated credential needs rehashing; the caller must
perform and conditionally persist that rehash (see `before-after.md`). Do not assume the hook
detects every policy change. In the 7.1.1 sources:
`Argon2PasswordEncoder`, `BCryptPasswordEncoder`, `SCryptPasswordEncoder` and
`DelegatingPasswordEncoder` override `upgradeEncodingNonNull`, but **`Pbkdf2PasswordEncoder`
does not**, so a direct PBKDF2 instance inherits the `false` default.

**Preserve the verifier as well as the upgrade decision.** Its bare encoding contains salt
and derived bytes, not the iteration count, algorithm or pepper version. Replacing the encoder's
settings in place breaks old verification; the hook cannot repair a failed login. Use distinct,
immutable policy ids such as `{pbkdf2-policy-v1}` and `{pbkdf2-policy-v2}` mapped to their original
encoder configurations, or equivalent trusted row metadata. `DelegatingPasswordEncoder` returns
`true` for an old id when the write id changes, even if that delegate is PBKDF2. Keep the old
mapping until retirement, verify first, then rehash with the new write policy using a conditional
update. Do not repoint an existing id to new parameters or try unbounded pepper combinations.
Unknown formats need an explicit rejection/recovery path, not a plaintext fallback.

These contracts were rechecked **2026-09-27** against the pinned 7.1.1 sources:
[PBKDF2 encoding and verification](https://github.com/spring-projects/spring-security/blob/7.1.1/crypto/src/main/java/org/springframework/security/crypto/password/Pbkdf2PasswordEncoder.java),
[delegating format routing and upgrade decision](https://github.com/spring-projects/spring-security/blob/7.1.1/crypto/src/main/java/org/springframework/security/crypto/password/DelegatingPasswordEncoder.java).

**`org.springframework.security.crypto.argon2.Argon2PasswordEncoder`** — defaults
`saltLength=16, hashLength=32, parallelism=1, memory=1<<14 (16384 KiB), iterations=2`, i.e.
`defaultsForSpringSecurity_v5_8()`. OWASP's floor at `t=2, p=1` is `m=19456`, so the default
is **below guidance**; `new Argon2PasswordEncoder(16, 32, 1, 19456, 2)` closes it. `matches`
uses an internal `constantTimeArrayEquals` (`result |= expected[i] ^ actual[i]`) — correct.
Requires BouncyCastle on the classpath.

**`org.springframework.security.crypto.password.Pbkdf2PasswordEncoder`** — defaults
`PBKDF2WithHmacSHA256`, salt 16, hash width 256, **310,000** iterations against OWASP's
600,000. `matches` uses `MessageDigest.isEqual` — correct. Its first constructor argument,
`CharSequence secret`, **is a pepper**. It is not the only encoder with that input:
deprecated `StandardPasswordEncoder(CharSequence secret)` also accepts one. Keep that legacy
encoder for verification only; use a current adaptive KDF for new passwords and authenticated
upgrades. Preserve the original secret under a stable legacy policy id: the no-argument
constructor cannot verify rows created with a nonempty secret. Before changing routing, test
correct and wrong passwords and missing or wrong peppers against a synthetic legacy row.
The [pinned StandardPasswordEncoder source](https://github.com/spring-projects/spring-security/blob/7.1.1/crypto/src/main/java/org/springframework/security/crypto/password/StandardPasswordEncoder.java)
confirms both the secret input and the legacy-only status (rechecked **2026-10-27**).

**`org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder`** — default strength 10,
the OWASP _minimum_ with no headroom. `BCryptVersion` is `$2A`, `$2Y`, `$2B`. On a malformed
stored hash `matches` logs `"Encoded password does not look like BCrypt"` and returns false.

**The 72-byte limit differs between encode and matches.** Verified in the 7.1.1 sources jar,
`…crypto.bcrypt.BCrypt.hashpw(byte[], String, boolean)`:

```java
// Enforce max length for new passwords only
if (!for_check && passwordb.length > 72) {
    throw new IllegalArgumentException("password cannot be more than 72 bytes");
}
```

That guard is the fix for **CVE-2025-22228** (`matches` returned true for any two passwords
over 72 characters sharing a 72-character prefix) and ships in every supported line since March
2025 — OSS 6.3.8 / 6.4.4 and enterprise 5.7.16 / 5.8.18 / 6.0.16 / 6.1.14 / 6.2.10. Three
consequences, all checkable:

1. **`encode()` throws.** A registration form advertising 128-character passphrases produces an
   `IllegalArgumentException` out of `PasswordEncoder.encode` and, if uncaught, a 500 at sign-up. The finding
   is a **missing boundary check that fails loudly**, not a hidden compliance hole. Note that
   the ceiling is 72 _bytes_: 64 characters of non-ASCII UTF-8 can exceed it, so a form that
   satisfies ASVS 6.2.9 ("at least 64 characters permitted") on a character count can still
   throw.
2. **`matches()` deliberately skips the guard** (`for_check == true`). This also affects
   newly written hashes: a hash of a 72-byte password can accept that prefix followed by an
   extra suffix. Check the byte limit on verification too; an encode-only guard does not
   establish ASVS 6.2.8's exact-password contract. This was reproduced with 7.1.1 on 2026-09-10.
3. **Any path that re-encodes an over-length password now throws**: a password change, a
   re-registration, or a bcrypt rehash under `upgradeEncoding` on successful login. Plan an
   explicit reset/recovery path for users of old >72-byte passwords before enforcing a new
   verification limit or raising bcrypt cost. A truncated match does not prove the original
   password's suffix; do not silently truncate input or claim that a new KDF fixes old semantics.

On versions predating the fix the classic silent-truncation reading is correct — so date the
claim before repeating it. The remediation is unchanged and now fixes an availability bug as
well as a correctness one: cap at 72 _bytes_ consistently, or migrate to a suitable KDF.

Worth knowing because it is this skill's own subject arriving from the framework: the same
max-length fix introduced **CVE-2025-22234** (MEDIUM, 22 April 2025), which broke
`DaoAuthenticationProvider`'s timing mitigation and reintroduced a username-enumeration oracle
— affecting 6.4.4 and 6.3.8 with their back-ports, fixed in 6.4.5 and 6.3.9. That is the
failure the dummy-hash pattern in `before-after.md` exists to prevent, shipped by the
framework itself.

**`DelegatingPasswordEncoder`.** Storage format `{id}encodedPassword`, e.g.
`{bcrypt}$2a$10$dXJ3SW6G7P50lGmMkkmwe.20cQQubK3.HZWzG3YB1tlRy.fqvM/BG`; the id must be at the
start, opening `{` and closing `}`. Built by
`PasswordEncoderFactories.createDelegatingPasswordEncoder()`. The ids that matter: `bcrypt`,
`noop`, `pbkdf2`, `pbkdf2@SpringSecurity_v5_8`, `scrypt`, `scrypt@SpringSecurity_v5_8`,
`argon2`, `argon2@SpringSecurity_v5_8`, `sha256` (it also registers `ldap`, `MD4`, `MD5`,
`SHA-1` and `SHA-256`, all of which exist to _read_ legacy hashes, never to write new ones).
**`idForEncode` is `"bcrypt"`** in 7.1.1 —
not Argon2id. This is the format that makes migration possible: the algorithm identity
travels with each stored hash, so two algorithms coexist during a rollout. A wrapper that
stores only a bare digest throws that away; a reviewed adapter preserving the versioned
credential format can encapsulate this policy without losing it.

**New in Spring Security 7.0**, all in `org.springframework.security.crypto.password4j` and
confirmed absent from the 6.5.11 jar: `Argon2Password4jPasswordEncoder`,
`BcryptPassword4jPasswordEncoder`, `ScryptPassword4jPasswordEncoder`,
`Pbkdf2Password4jPasswordEncoder`, `BalloonHashingPassword4jPasswordEncoder` — first-party
wrappers over password4j. `UNVERIFIED:` their constructor signatures; the package is confirmed
from the 7.1.1 jar, the javadoc and source were not read.

**Older than most people think — do not make a version upgrade a prerequisite for these.**

| Feature                                                         | Module and package                                                                  | `@since` |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------- |
| `HaveIBeenPwnedRestApiPasswordChecker`                          | spring-security-**web**, `org.springframework.security.web.authentication.password` | **6.3**  |
| `CompromisedPasswordChecker` (the interface)                    | spring-security-core, `org.springframework.security.authentication.password`        | **6.3**  |
| `/.well-known/change-password` (`PasswordManagementConfigurer`) | spring-security-config                                                              | **5.6**  |

So the ASVS 6.2.12 / NIST breach-corpus check has been available since May 2024, on Boot 3.3,
and it is not in the crypto module at all.

**password4j** (`com.password4j:password4j:1.8.4`, Apache-2.0) is the library Spring Security 7
chose to wrap, which is a reasonable signal. `UNVERIFIED:` the signature of
`Argon2Function.getInstance(...)` and the `Password.hash(...).addSalt(...).addPepper(...)
.with(...)` fluent chain — coordinates confirmed, API shape reported by search results only.

## 4. Peppering

A pepper is shared across stored passwords, unlike a per-password salt. OWASP: it "should not
be public and should not be stored along with the generated hash… should be stored separately
from the password database", in a secrets vault or an HSM. NIST 800-63B-4 says **SHOULD**
(keyed hash, key stored separately, ideally hardware-protected).

**Java mechanics most discussions get wrong:**

- **Argon2** has a native pepper. BouncyCastle's
  `org.bouncycastle.crypto.params.Argon2Parameters.Builder.withSecret(byte[])` is Argon2's
  key `K`; no HMAC pre-hash construction is needed. `Argon2BytesGenerator.generateBytes` also
  accepts `char[]`, so the `char[]` discipline survives to the KDF here.
- **PBKDF2 in Spring**: the `secret` constructor argument.
- **bcrypt** has no key parameter, so you need OWASP's construction:
  `bcrypt(base64(hmac-sha384(data:$password, key:$pepper)), $salt, $cost)`. The base64 is not
  decorative — it defeats null-byte truncation; the HMAC is not interchangeable with a plain
  hash — it defeats _password shucking_.
- **Rotation requires a key version and a retirement plan**: store a non-secret pepper version
  with each credential and select only an allowlisted key version. Rehash on successful login
  with the new pepper, using compare-and-set so a concurrent password reset is not overwritten.
  If legacy rows require fallback, bound it to an explicit transition window and account for
  the extra KDF work. Reset inactive accounts before retiring the old key; a compromised pepper
  cannot be made safe merely by waiting for logins. A direct `Pbkdf2PasswordEncoder` does not
  detect this change itself; versioned delegating ids or an explicit policy comparison can
  drive the rehash while preserving the old verifier (§3).

**The honest case against**: if the app server is compromised the pepper is usable through that
server in many architectures, so the extra boundary may collapse. A known password/hash pair
provides an offline verification oracle, but a uniformly random high-entropy pepper is not
made feasibly brute-forceable by that fact; human-memorable or low-entropy peppers are.
**The case for**: it adds a secret boundary beyond the salt and KDF in a _database-only_
compromise — SQL injection, a leaked backup, a misconfigured replica. Compare the actual
access and backup boundaries of an HSM, secret manager or protected configuration file.
Co-leaking the pepper and database defeats that extra boundary; file storage alone does not
prove they leak together. Account for environment-variable exposure (§6) and rotation costs.

## 5. Randomness

`java.security.SecureRandom` class javadoc: "must produce non-deterministic output".
`getInstanceStrong()` is "for high-value/long-lived secrets like RSA public/private keys", and
carries an explicit blocking caveat: `generateSeed`, `reseed` and `nextBytes` "may block as
entropy is being gathered, for example, if the entropy source is /dev/random". On a container
with a thin entropy pool that is a real startup hang.

- `new SecureRandom()` for salts, session ids, reset tokens, CSRF tokens, API keys, OTPs.
- `getInstanceStrong()` selects the algorithms/providers named by the runtime security property;
  it does not express a portable latency or strength profile. Use it only when that deployment
  choice was reviewed, and never first-touch an untested blocking provider on a request path.
- **Do not seed credentials with a timestamp, counter or fixed bytes.** The Java 21 API warns
  that calling `setSeed` before automatic seeding makes the caller responsible for sufficient
  entropy. Supplementing an existing seed does not establish that a fresh generator already
  has one. The seeded constructor has the same responsibility. Some provider/algorithm pairs
  reproduce output from the same explicit seed; this is not a portable deterministic-test API.
  Leave production seeding to the reviewed provider and use a separate injected test double
  when reproducibility is needed.
- `Random` (and the shared generator historically used by `Math.random()`) is a 48-bit LCG.
  `ThreadLocalRandom` is implemented differently, but its Javadoc explicitly says it is not
  cryptographically secure. Java 17's `RandomGenerator` supertype makes misuse easier because
  `SecureRandom` and `Xoshiro256PlusPlus` can look interchangeable at a call site.
- `UUID.randomUUID()` is **not a cryptographic defect** — its javadoc specifies "a
  cryptographically strong pseudo random number generator", it is version 4, and it carries 122
  bits of entropy. The common objection confuses it with UUID v1. But it **is** a finding under
  an ASVS L2 assessment, because 11.5.1 ends: _"Note that UUIDs do not respect this
  condition."_ — the standard names them explicitly as not meeting the 128-bit bar. So: where
  ASVS L2 is claimed or audited, emit 16 bytes from `SecureRandom` and Base64url-encode them;
  otherwise retain an existing `UUID.randomUUID()` token if its entropy meets the actual
  guessing/collision budget and other binding requirements. `UUID.nameUUIDFromBytes` (v3/MD5) is deterministic and unsuitable for
  unguessable credentials; this is not a ban on non-secret deterministic identifiers.

### High-entropy tokens and short codes are different credentials

Formatting constrains entropy: six uniformly chosen decimal digits have at most one million
possibilities, about 19.9 bits, even when generated with `SecureRandom`. A fast digest of a
high-entropy random reset token is not a password-storage design, and does not justify the same
offline-resistance claim for a short reset/OTP code. A public salt does not enlarge that code's
candidate space. Hashing still avoids plaintext storage and accidental disclosure.

For short codes, establish account/challenge binding, short expiry, atomic single use, bounded
failed attempts and issuance/resend controls. Do not let requesting another code provide unlimited
fresh guesses. NIST's out-of-band authentication flow specifically forbids resetting the failed
attempt count merely because a new secret was generated; apply the requirements for the actual
flow rather than claiming every OTP is a 128-bit token. If a database-only attacker must not
recover a live code, compare a higher-entropy token where usable or a reviewed keyed verifier
whose key is outside that datastore. Account for key custody and remaining online guessing;
a custom HMAC alone is not a complete reset protocol.

Sources checked **2026-09-25**: [OWASP OTP hashing guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html#hashing-otps)
explains the limited offline resistance; [NIST out-of-band verifiers](https://pages.nist.gov/800-63-4/sp800-63b.html#oobver)
defines the attempt and reissuance requirements for that flow. Full MFA protocol design remains
outside this code-level storage review.

## 6. Secrets in the running system

OWASP Secrets Management Cheat Sheet, _Containers & Orchestrators_ section, verbatim:
**"Environment variables are generally
accessible to all processes and may be included in logs or system dumps. Using environment
variables is therefore not recommended unless the other methods are not possible."** Preferred:
a mounted volume, or an in-memory fetch from a secret store. This contradicts the 12-factor
habit of `SPRING_DATASOURCE_PASSWORD` in the environment, and is worth stating plainly rather
than letting a team believe the variable is the remediation.

Lifecycle: creation, rotation, revocation, expiration. For an exposed credential, authorized
incident handling prioritizes revocation/rotation and verification that the old value is rejected.
A code review reports the location and urgency without copying or trying the secret; it does not
grant permission to change production credentials. Remove the source literal within an authorized
fix and review access/audit evidence. History cleanup is a separate, coordinated operation: it reduces future
discovery but cannot invalidate copies in clones or backups. Do not delay revocation for a
history rewrite or perform that rewrite without authorization. Secret scanning in CI helps
detect future leaks but does not prove their absence.

## 7. `char[]` versus `String`

The JDK states the rationale itself, in `javax.crypto.spec.PBEKeySpec`: "the String class is
immutable and there is no way to overwrite its internal value when the password stored in it
is no longer needed. Hence, this class requests the password as a char array, so it can be
overwritten when done."

**Memory scrubbing has bounded value and must not be sold as guaranteed erasure:**

1. A moving/compacting collector such as G1, ZGC or Shenandoah may have copied the array
   repeatedly. `Arrays.fill(pw, '\0')` zeroes one copy, not every possible historical copy.
2. The password almost certainly existed as a `String` before it reached you: HTTP parameter
   decoding, Jackson, JDBC.
3. `PasswordEncoder.encode(CharSequence)` calls `.toString()` internally (verified in
   `BCryptPasswordEncoder`), so the whole Spring path is `String`-based regardless.
   `CharBuffer.wrap(char[])` _is_ a `CharSequence`, but it is materialised anyway.
4. There is no supported way to zero a `String`'s backing array on Java 21. `sun.misc.Unsafe`
   was the hack; JEP 471 deprecated the memory-access methods for removal in JDK 23, JEP 498
   made the warning the default in 24, and JDK 25 still has them deprecated-for-removal.
   `VarHandle` and FFM offer no replacement for reaching into a heap `String`.

**What `char[]` still buys**: explicit lifetime control can shorten the exposure window against
a later heap or core dump, even though it cannot erase collector copies; and it can be a
**type-level signal**. A plain array renders as an identity string by default, unlike a
`String`, though records, custom renderers and logging code can still leak its contents. Keep it
where the API demands it (`PBEKeySpec`, `Console.readPassword()`,
`JPasswordField.getPassword()`, `Argon2BytesGenerator.generateBytes(char[], byte[])`). Do not
contort a Spring stack to thread it through. Spend the effort instead on never putting the
credential in a field, a log, a `toString()` or an exception message.

## 8. Recording the choice

Store the parameters, the date they were chosen and the measured verification time next to the
encoder bean. A cost factor chosen in 2018 breaks no test and fails no health check; nothing
in the system makes it visible.

## Authoritative sources

The incident-response ordering and wrapped-key distinction were checked on 2026-09-05:

- [GitHub: removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
- [AWS KMS data keys](https://docs.aws.amazon.com/kms/latest/developerguide/data-keys.html) — plaintext versus encrypted data keys; this does not require adopting AWS.

- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [Spring Security password storage reference](https://docs.spring.io/spring-security/reference/features/authentication/password-storage.html)
- [Spring Security `Argon2PasswordEncoder` API](https://docs.spring.io/spring-security/site/docs/current/api/org/springframework/security/crypto/argon2/Argon2PasswordEncoder.html)
- [Spring advisory CVE-2025-22228](https://spring.io/security/cve-2025-22228/)
- [Java SE 25 `SecureRandom`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/security/SecureRandom.html)
- [Java SE 21 `SecureRandom`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/security/SecureRandom.html) — manual versus automatic seeding, rechecked 2026-09-10.
- [Java SE 25 `MessageDigest.isEqual`](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/security/MessageDigest.html#isEqual(byte%5B%5D,byte%5B%5D)>)
- [Java SE 25 `Cipher` and AEAD requirements](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/javax/crypto/Cipher.html)
- [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)

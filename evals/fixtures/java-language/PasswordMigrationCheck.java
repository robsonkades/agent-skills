import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.DelegatingPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.password.StandardPasswordEncoder;

/** Synthetic local checks; not a production authentication service. */
public final class PasswordMigrationCheck {
  // Fixture policy, not a universal recommended maximum. Transport limits are
  // separate.
  private static final int MAX_CODE_POINTS = 128;
  private static int checks;

  private enum Migration {
    REJECTED, CURRENT, UPGRADED, STALE
  }

  private static void require(final boolean condition, final String label) {
    if (!condition) {
      throw new AssertionError(label);
    }
    checks++;
  }

  private static boolean admitted(final String password) {
    if (password == null || password.isEmpty() || password.length() > 2 * MAX_CODE_POINTS) {
      return false;
    }
    // codePoints combines valid pairs and leaves unpaired surrogates in this range.
    return password.codePointCount(0, password.length()) <= MAX_CODE_POINTS
        && password.codePoints().noneMatch(cp ->
            cp >= Character.MIN_SURROGATE && cp <= Character.MAX_SURROGATE);
  }

  private static Migration migrate(final AtomicReference<String> row, final String password, final PasswordEncoder encoder, final Runnable beforeWrite) {
    if (!admitted(password)) {
      return Migration.REJECTED;
    }

    String observed = row.get();
    if (!encoder.matches(password, observed)) {
      return Migration.REJECTED;
    }
    if (!encoder.upgradeEncoding(observed)) {
      return Migration.CURRENT;
    }
    String replacement = encoder.encode(password);
    beforeWrite.run(); // Deterministic reset interleaving, not a timing-based race test.
    return row.compareAndSet(observed, replacement) ? Migration.UPGRADED : Migration.STALE;
  }

  private static final class CountingEncoder implements PasswordEncoder {

    private final PasswordEncoder delegate;

    private int matchesCalls;

    private CountingEncoder(final PasswordEncoder delegate) {
      this.delegate = delegate;
    }

    public String encode(final CharSequence password) {
      return delegate.encode(password);
    }

    public boolean matches(final CharSequence password, final String stored) {
      matchesCalls++;
      return delegate.matches(password, stored);
    }

    public boolean upgradeEncoding(final String stored) {
      return delegate.upgradeEncoding(stored);
    }
  }

  public static void main(String[] args) {
    String password = "synthetic-legacy-password-for-review";
    // Deliberately creates an obsolete row only to test its compatibility. No
    // new-user writes.
    PasswordEncoder legacy = new StandardPasswordEncoder("synthetic-legacy-pepper-v1");
    String bare = legacy.encode(password);
    require(legacy.matches(password, bare), "original pepper verifies");
    require(!legacy.matches(password + "-suffix", bare), "wrong password rejected");
    require(!new StandardPasswordEncoder().matches(password, bare), "missing pepper rejected");
    require(!new StandardPasswordEncoder("synthetic-other-pepper").matches(password, bare),
        "wrong pepper rejected");

    String oldId = "legacy-sha256-pepper-v1";
    String newId = "argon2-policy-v2";
    PasswordEncoder current = new Argon2PasswordEncoder(16, 32, 1, 19456, 2);
    var policy = new DelegatingPasswordEncoder(newId, Map.of(oldId, legacy, newId, current));
    var counted = new CountingEncoder(policy);
    String stored = "{" + oldId + "}" + bare;
    require(policy.matches(password, stored), "original policy routes correctly");
    require(!policy.matches("wrong-fixture-password", stored), "routed wrong password rejected");
    require(policy.upgradeEncoding(stored), "old policy signals upgrade");
    var broken = new DelegatingPasswordEncoder(newId,
        Map.of(oldId, new StandardPasswordEncoder(), newId, current));
    require(!broken.matches(password, stored), "repointed old policy breaks verification");

    var row = new AtomicReference<>(stored);
    require(migrate(row, "wrong-fixture-password", counted, () -> {
    }) == Migration.REJECTED,
        "failed login cannot migrate");
    require(row.get().equals(stored), "failed login preserves row");
    require(migrate(row, password, counted, () -> {
    }) == Migration.UPGRADED,
        "verified password migrates");
    String upgraded = row.get();
    require(upgraded.startsWith("{" + newId + "}$argon2id$"), "new format and policy id");
    require(upgraded.contains("m=19456,t=2,p=1"), "target parameters recorded");
    require(policy.matches(password, upgraded), "new policy verifies");
    require(!policy.matches("wrong-fixture-password", upgraded), "new policy rejects wrong input");
    require(!policy.upgradeEncoding(upgraded), "current policy needs no upgrade");
    require(migrate(row, password, counted, () -> {
    }) == Migration.CURRENT, "no redundant rewrite");
    require(row.get().equals(upgraded), "current row unchanged");

    String resetPassword = "synthetic-new-reset-password";
    String reset = policy.encode(resetPassword);
    row.set(stored);
    require(migrate(row, password, counted, () -> row.set(reset)) == Migration.STALE,
        "reset wins before conditional replacement");
    require(row.get().equals(reset), "stale migration does not overwrite reset");
    require(policy.matches(resetPassword, row.get()), "reset password still verifies");
    require(!policy.matches(password, row.get()), "old password cannot verify reset row");

    for (String invalid : new String[] { "{unknown-policy}" + bare, bare, "{broken-prefix" }) {
      row.set(invalid);
      boolean rejected = false;
      try {
        migrate(row, password, counted, () -> {
        });
      } catch (IllegalArgumentException expected) {
        rejected = true; // Library rejection; application error mapping is separate.
      }
      require(rejected, "missing, malformed or unknown policy rejects without fallback");
      require(row.get().equals(invalid), "rejected policy cannot rewrite row");
    }

    row.set(stored);
    int callsBefore = counted.matchesCalls;
    String supplementary = "\uD83D\uDD12";
    for (String invalid : new String[] { null, "", "a".repeat(MAX_CODE_POINTS + 1),
        supplementary.repeat(MAX_CODE_POINTS + 1), "a\uD83D", "\uDD12b", "\uDD12\uD83D" }) {
      require(migrate(row, invalid, counted, () -> {
      }) == Migration.REJECTED,
          "invalid or oversized input rejected");
      require(row.get().equals(stored), "input rejection preserves row");
    }
    require(counted.matchesCalls == callsBefore, "rejected input never reaches verifier/KDF");
    for (String accepted : new String[] { "a".repeat(MAX_CODE_POINTS),
        supplementary.repeat(64), supplementary.repeat(MAX_CODE_POINTS) }) {
      row.set("{" + oldId + "}" + legacy.encode(accepted));
      require(migrate(row, accepted, counted, () -> {
      }) == Migration.UPGRADED,
          "boundary and Unicode input migrate without truncation");
      require(policy.matches(accepted, row.get()), "accepted input remains exactly verifiable");
    }
    System.out.println("PASS password migration/admission: " + checks
        + " checks; synthetic data only; no datastore or agent evaluation");
  }
}

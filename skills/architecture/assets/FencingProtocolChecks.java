import java.util.HashSet;
import java.util.Set;

/** One resource, trusted grants and a controlled schedule. No network or external store. */
public final class FencingProtocolChecks {
    private record Grant(long generation, long epoch) {}
    private enum Rule { INSTALLED_FENCE, CURRENT_AUTHORITY }
    private enum Result { APPLIED, DUPLICATE, STALE }

    // Each method models a single serializable transition. CURRENT_AUTHORITY requires the
    // same resource to enforce expiry/revocation within the mutation, even during partitions.
    private static final class Resource {
        private final Rule rule;
        private long generation = 1;
        private long epoch;
        private long installed;
        private Grant current;
        private final Set<String> applied = new HashSet<>();

        Resource(Rule rule) {
            this.rule = rule;
        }

        Grant grant() {
            if (current != null) throw new IllegalStateException("live grant");
            epoch = Math.incrementExact(epoch);
            current = new Grant(generation, epoch);
            return current;
        }

        boolean release(Grant owner) {
            if (!owner.equals(current)) return false;
            current = null;
            return true;
        }

        boolean claim(Grant owner) {
            if (!owner.equals(current) || owner.epoch() <= installed) return false;
            installed = owner.epoch();
            return true;
        }

        Result write(Grant owner, String intent) {
            if (owner.generation() != generation || owner.epoch() != installed
                    || (rule == Rule.CURRENT_AUTHORITY && !owner.equals(current))) {
                return Result.STALE;
            }
            return applied.add(intent) ? Result.APPLIED : Result.DUPLICATE;
        }

        // Recovery preserves effect history and invalidates every pre-restore grant.
        void rotateAuthority() {
            generation = Math.incrementExact(generation);
            current = null;
            epoch = installed = 0;
        }
    }

    private static int checks;

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
        checks++;
    }

    private static void exercise(Rule rule) {
        var sink = new Resource(rule);
        Grant a = sink.grant();
        check(sink.claim(a), "A installs fence");
        check(sink.release(a), "authority expires A while the worker is paused");
        Grant b = sink.grant();
        check(!sink.release(a), "stale release must preserve B");
        check(!sink.claim(a), "A cannot renew its claim");
        check(sink.write(b, "premature") == Result.STALE, "grant alone cannot publish");

        // Counterexample: the old predicate still matches until the successor claims.
        Result early = sink.write(a, "late");
        check(early == (rule == Rule.INSTALLED_FENCE ? Result.APPLIED : Result.STALE),
                "post-expiry and post-claim exclusion are different contracts");
        check(sink.claim(b), "B activates at the sink");
        check(!sink.claim(b) && sink.installed == b.epoch(),
                "a lost claim reply can yield zero on retry despite successful installation");
        check(sink.write(a, "zombie") == Result.STALE, "reject delayed A after takeover");
        check(sink.write(b, "publish") == Result.APPLIED, "successor makes progress");
        check(sink.write(b, "publish") == Result.DUPLICATE, "deduplicate a lost publish reply");

        sink.rotateAuthority();
        Grant c = sink.grant();
        check(c.epoch() == a.epoch() && sink.claim(c), "numeric epoch reused in new generation");
        check(sink.write(a, "resurrected") == Result.STALE, "do not resurrect an old grant");
        check(sink.write(c, "publish") == Result.DUPLICATE, "effect history survives rotation");
        check(sink.write(c, "next") == Result.APPLIED, "new generation can progress");
    }

    public static void main(String[] args) {
        for (Rule rule : Rule.values()) exercise(rule);
        System.out.println("PASS: " + checks + " fencing checks");
    }
}

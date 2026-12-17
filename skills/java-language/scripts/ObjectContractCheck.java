import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;

/** Optional Java 16+ teaching fixture. See references/object-contracts/contract-checks.md for scope and execution. */
public final class ObjectContractCheck {
    record RawCredentials(String username, String password) { }

    record RedactedCredentials(String username, String password) {
        @Override public String toString() { return "Credentials[redacted]"; }
    }

    static final class Secret {
        private final String value;
        Secret(String value) { this.value = Objects.requireNonNull(value); }
        String reveal() { return value; }
        @Override public String toString() { return "[redacted]"; }
    }

    record WrappedCredentials(Secret username, Secret password) { }
    record PartlyWrappedCredentials(String username, Secret password) { }

    record RankedItem(Integer score, long id) implements Comparable<RankedItem> {
        private static final Comparator<RankedItem> ORDER =
            Comparator.comparing(RankedItem::score, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparingLong(RankedItem::id);

        @Override public int compareTo(RankedItem other) {
            return ORDER.compare(this, Objects.requireNonNull(other));
        }
    }

    // Deliberately wrong: an external comparator's null policy is not Comparable's policy.
    record InvalidNaturalOrder(int score) implements Comparable<InvalidNaturalOrder> {
        private static final Comparator<InvalidNaturalOrder> ORDER =
            Comparator.nullsLast(Comparator.comparingInt(InvalidNaturalOrder::score));

        @Override public int compareTo(InvalidNaturalOrder other) {
            return ORDER.compare(this, other);
        }
    }

    // Valid only when the intended equality is array identity; this does not own its input.
    record ArrayIdentity(byte[] bytes) { }

    // Deliberately wrong: copying without content equality breaks record reconstruction.
    record CopyOnly(byte[] bytes) {
        CopyOnly { bytes = Objects.requireNonNull(bytes).clone(); }
        @Override public byte[] bytes() { return bytes.clone(); }
    }

    record BinaryValue(byte[] bytes) {
        BinaryValue { bytes = Objects.requireNonNull(bytes).clone(); }
        @Override public byte[] bytes() { return bytes.clone(); }
        @Override public boolean equals(Object other) {
            return other instanceof BinaryValue value && Arrays.equals(bytes, value.bytes);
        }
        @Override public int hashCode() { return Arrays.hashCode(bytes); }
        @Override public String toString() { return "BinaryValue[redacted]"; }
    }

    // Deliberately wrong for a value key: the typed overload leaves Object.equals unchanged.
    static final class AccidentalOverload {
        private final int value;
        AccidentalOverload(int value) { this.value = value; }
        public boolean equals(AccidentalOverload other) {
            return other != null && value == other.value;
        }
        // Equal hashes do not repair dispatch to the wrong equality relation.
        @Override public int hashCode() { return 7; }
    }

    static final class CompatibleKey {
        private final int value;
        CompatibleKey(int value) { this.value = value; }
        // Retain only when an existing public overload must remain available to consumers.
        public boolean equals(CompatibleKey other) { return equals((Object) other); }
        @Override public boolean equals(Object other) {
            return other instanceof CompatibleKey key && value == key.value;
        }
        @Override public int hashCode() { return Integer.hashCode(value); }
    }

    record Measurement(double value) { }

    private static void require(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static void rejectsNull(Runnable action) {
        try {
            action.run();
            throw new AssertionError("Required null rejection did not occur");
        } catch (NullPointerException expected) {
            // Expected by the tested constructor or Comparable contract.
        }
    }

    private static void noDisclosure(String rendered, String username, String password) {
        require(!rendered.contains(username), "Username leaked");
        require(!rendered.contains(password), "Password leaked");
        require(!rendered.contains("FORGED_EVENT"), "Hostile line leaked");
        require(!rendered.contains("\n") && !rendered.contains("\r"), "Line break leaked");
    }

    private static <T> void equalityLaws(List<T> values) {
        for (T a : values) {
            require(a.equals(a), "Equality is not reflexive");
            require(!a.equals(null), "Equality accepted null");
            for (T b : values) {
                require(a.equals(b) == b.equals(a), "Equality is not symmetric");
                if (a.equals(b)) {
                    require(a.hashCode() == b.hashCode(), "Equal instances have unequal hashes");
                    require(a.equals(b), "Equality changed without a state change");
                    for (T c : values) {
                        if (b.equals(c)) require(a.equals(c), "Equality is not transitive");
                    }
                }
            }
        }
    }

    private static <T> void orderingLaws(Comparator<T> order, List<T> values) {
        for (T a : values) {
            for (T b : values) {
                int ab = Integer.signum(order.compare(a, b));
                require(ab == -Integer.signum(order.compare(b, a)), "Ordering is not antisymmetric");
                for (T c : values) {
                    int bc = Integer.signum(order.compare(b, c));
                    int ac = Integer.signum(order.compare(a, c));
                    if (ab > 0 && bc > 0) require(ac > 0, "Ordering is not transitive");
                    if (ab == 0) require(ac == bc, "Comparison ties are not substitutable");
                }
            }
        }
    }

    private static void diagnosticRendering() {
        String username = "USER\nFORGED_EVENT";
        String password = "PASS\r\nFORGED_EVENT";
        String raw = new RawCredentials(username, password).toString();
        require(raw.contains(username) && raw.contains(password), "Raw-record negative control changed");
        noDisclosure(new RedactedCredentials(username, password).toString(), username, password);
        WrappedCredentials wrapped = new WrappedCredentials(new Secret(username), new Secret(password));
        noDisclosure(wrapped.toString(), username, password);
        noDisclosure(List.of(wrapped).toString(), username, password);
        require(wrapped.password().reveal().equals(password), "Redaction changed accessor data");
        require(new PartlyWrappedCredentials(username, new Secret(password)).toString().contains(username),
            "Partial-wrapper negative control did not expose unsafe sibling");
        System.out.println("PASS: diagnostic rendering, hostile negative controls and accessor scope");
    }

    private static void ordering() {
        RankedItem highFirst = new RankedItem(2, 1);
        RankedItem highSecond = new RankedItem(2, 3);
        RankedItem low = new RankedItem(1, 4);
        RankedItem noScore = new RankedItem(null, 2);
        rejectsNull(() -> highFirst.compareTo(null));
        rejectsNull(() -> noScore.compareTo(null));
        require(highFirst.compareTo(highSecond) < 0, "Tie direction changed");
        require(low.compareTo(noScore) < 0, "Nullable key ordering failed");
        Comparator<RankedItem> displayOrder = Comparator.nullsLast(Comparator.naturalOrder());
        var items = new ArrayList<>(Arrays.asList(low, null, highSecond, noScore, highFirst));
        items.sort(displayOrder);
        require(items.equals(Arrays.asList(highFirst, highSecond, low, noScore, null)),
            "External comparator failed score direction, tie direction, or null placement");
        require(displayOrder.compare(null, null) == 0, "External comparator rejected equal nulls");
        orderingLaws(displayOrder, Arrays.asList(highFirst, new RankedItem(2, 1),
            highSecond, low, noScore, null));
        require(new InvalidNaturalOrder(1).compareTo(null) < 0,
            "Invalid-natural-order negative control no longer accepts null");
        System.out.println("PASS: natural null rejection, external null ordering, ties and finite laws");
    }

    private static void arrayRecords() {
        byte[] borrowed = {1, 2};
        ArrayIdentity identity = new ArrayIdentity(borrowed);
        require(identity.equals(new ArrayIdentity(borrowed)), "Deliberate array identity changed");
        require(!identity.equals(new ArrayIdentity(new byte[]{1, 2})), "Distinct arrays compared equal by identity");
        require(identity.equals(new ArrayIdentity(identity.bytes())), "Identity reconstruction failed");
        CopyOnly broken = new CopyOnly(borrowed);
        require(!broken.equals(new CopyOnly(broken.bytes())), "Copy-only negative control changed");

        byte[] input = {1, 2};
        BinaryValue key = new BinaryValue(input);
        BinaryValue equalKey = new BinaryValue(new byte[]{1, 2});
        BinaryValue reconstructed = new BinaryValue(key.bytes());
        equalityLaws(List.of(key, equalKey, reconstructed,
            new BinaryValue(new byte[]{1, 3}), new BinaryValue(new byte[0])));
        require(key.equals(equalKey) && key.equals(reconstructed), "Content equality or reconstruction failed");
        require(!key.equals(new BinaryValue(new byte[]{2, 1})), "Content order was ignored");
        require(!key.equals(new byte[]{1, 2}), "Record equality accepted another type");
        require(key.toString().equals(equalKey.toString()), "Equal content records render differently");
        int hashBefore = key.hashCode();
        var set = new HashSet<>(List.of(key));
        var map = new HashMap<BinaryValue, String>();
        map.put(key, "stored");
        input[0] = 99;
        byte[] output = key.bytes();
        output[1] = 99;
        require(Arrays.equals(key.bytes(), new byte[]{1, 2}), "Array ownership leaked");
        require(key.hashCode() == hashBefore, "Attempted alias mutation changed hash");
        require(set.contains(equalKey) && "stored".equals(map.get(equalKey)), "Equal-key lookup failed");
        rejectsNull(() -> new BinaryValue(null));
        System.out.println("PASS: array identity, copy-only negative control, content equality and ownership");
    }

    private static void equalityDispatch() {
        AccidentalOverload a = new AccidentalOverload(42);
        AccidentalOverload b = new AccidentalOverload(42);
        require(a.equals(b), "Typed-overload negative control changed");
        require(!((Object) a).equals(b) && !Objects.equals(a, b), "Object dispatch unexpectedly used typed overload");
        require(a.hashCode() == b.hashCode(), "Equal-hash negative control changed");
        require(!new HashSet<>(List.of(a)).contains(b), "Collection used accidental typed overload");

        CompatibleKey key = new CompatibleKey(42);
        CompatibleKey equalKey = new CompatibleKey(42);
        equalityLaws(List.of(key, equalKey, new CompatibleKey(42), new CompatibleKey(-1)));
        require(key.equals(equalKey) && ((Object) key).equals(equalKey) && Objects.equals(key, equalKey),
            "Typed and Object dispatch disagree");
        require(!key.equals((CompatibleKey) null), "Retained overload accepted null");
        require(new HashSet<>(List.of(key)).contains(equalKey), "Set value lookup failed");
        var map = new HashMap<CompatibleKey, String>();
        map.put(key, "stored");
        require("stored".equals(map.get(equalKey)), "Map value lookup failed");
        System.out.println("PASS: overloaded equality negative control, retained delegation and collections");
    }

    private static void floatingPoint() {
        double otherNaN = Double.longBitsToDouble(0x7ff8000000000001L);
        Measurement nan = new Measurement(Double.NaN);
        Measurement equalNaN = new Measurement(otherNaN);
        Measurement positiveZero = new Measurement(0.0);
        Measurement negativeZero = new Measurement(-0.0);
        require(!(Double.NaN == Double.NaN) && 0.0 == -0.0, "Primitive comparison boundary changed");
        require(nan.equals(equalNaN), "Record NaNs were not equal");
        require(!positiveZero.equals(negativeZero), "Record signed zeros were collapsed");
        equalityLaws(List.of(nan, equalNaN, new Measurement(Double.NaN), positiveZero,
            negativeZero, new Measurement(Double.POSITIVE_INFINITY)));
        require(new HashSet<>(List.of(nan)).contains(equalNaN), "NaN lookup failed");
        require(new HashSet<>(List.of(positiveZero, negativeZero)).size() == 2, "Signed zero set collapsed");
        System.out.println("PASS: record NaNs, signed zeros, hash obligations and collection lookup");
    }

    public static void main(String[] args) {
        diagnosticRendering();
        ordering();
        arrayRecords();
        equalityDispatch();
        floatingPoint();
        System.out.println("PASS: 5 contract groups");
    }
}

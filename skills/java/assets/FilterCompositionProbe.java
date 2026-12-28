import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InvalidClassException;
import java.io.ObjectInputFilter;
import java.io.ObjectInputStream;
import java.io.ObjectOutputStream;
import java.io.Serial;
import java.io.Serializable;
import java.security.Security;
import java.util.Set;

/** Isolated filter regression. The only read-hook effect is a counter on bounded in-memory data. */
public final class FilterCompositionProbe {
    private static int checks;
    private static int hooks;

    private record Expected(int id) implements Serializable {}

    private static final class Hook implements Serializable {
        @Serial private static final long serialVersionUID = 1L;

        @Serial
        private void readObject(ObjectInputStream input) throws IOException, ClassNotFoundException {
            input.defaultReadObject();
            hooks++;
        }
    }

    private static ObjectInputFilter filter(String pattern) {
        return ObjectInputFilter.Config.createFilter(pattern);
    }

    private static byte[] write(Object value) throws IOException {
        var bytes = new ByteArrayOutputStream();
        try (var output = new ObjectOutputStream(bytes)) {
            output.writeObject(value);
        }
        return bytes.toByteArray();
    }

    private static Object read(byte[] bytes, ObjectInputFilter requested) throws Exception {
        try (var input = new ObjectInputStream(new ByteArrayInputStream(bytes))) {
            if (requested != null) input.setObjectInputFilter(requested);
            return input.readObject();
        }
    }

    private static void check(boolean condition, String reason) {
        if (!condition) throw new AssertionError(reason);
        checks++;
    }

    private static void mustReject(byte[] bytes, ObjectInputFilter requested, String reason)
            throws Exception {
        int before = hooks;
        try {
            read(bytes, requested);
        } catch (InvalidClassException expected) {
            check(hooks == before, reason + ": a rejected hook executed");
            return;
        }
        throw new AssertionError(reason + ": unexpectedly accepted");
    }

    public static void main(String[] args) throws Exception {
        if (args.length != 1 || !Set.of("default-replacement", "preserving-factory", "context-roles")
                .contains(args[0])) {
            throw new IllegalArgumentException(
                "Choose default-replacement, preserving-factory, or context-roles; one JVM per mode");
        }
        String mode = args[0];
        System.out.println("Runtime: " + System.getProperty("java.runtime.version")
            + "; vendor: " + System.getProperty("java.vendor") + "; mode: " + mode);
        if (ObjectInputFilter.Config.getSerialFilter() != null
                || System.getProperty("jdk.serialFilterFactory") != null
                || Security.getProperty("jdk.serialFilterFactory") != null) {
            throw new IllegalStateException("Preconfigured policy; use an isolated test JVM");
        }
        String expected = Expected.class.getName();
        String hook = Hook.class.getName();
        boolean roles = mode.equals("context-roles");
        var global = filter("maxdepth=8;maxarray=4;maxrefs=32;maxbytes=4096;"
            + expected + ";" + (roles ? hook : "!" + hook) + ";!*");
        ObjectInputFilter.Config.setSerialFilter(global);
        if (!mode.equals("default-replacement")) {
            ObjectInputFilter.Config.setSerialFilterFactory((current, requested) ->
                current == null ? requested : ObjectInputFilter.merge(current, requested));
        }

        byte[] expectedBytes = write(new Expected(7));
        byte[] hookBytes = write(new Hook());
        check(read(expectedBytes, null).equals(new Expected(7)), "global policy admits expected class");
        if (!roles) {
            mustReject(hookBytes, null, "global policy rejects hook before it executes");
            var permissiveStream = filter("maxarray=8;" + expected + ";" + hook + ";!*");
            if (mode.equals("default-replacement")) {
                check(read(hookBytes, permissiveStream) instanceof Hook, "default factory replaces global");
                check(hooks == 1, "control: replacement allowed exactly one harmless hook");
            } else {
                mustReject(hookBytes, permissiveStream, "merge retains global class rejection");
                mustReject(write(new int[5]), permissiveStream, "merge retains global array limit");
                check(read(expectedBytes, permissiveStream).equals(new Expected(7)),
                    "merged policy still admits expected class");
            }
        } else {
            var openContext = filter(expected);
            var closedTooLate = ObjectInputFilter.rejectUndecidedClass(
                ObjectInputFilter.merge(openContext, global));
            check(read(hookBytes, closedTooLate) instanceof Hook, "closing after merge stays permissive");
            check(hooks == 1, "control: broad ALLOWED permits the harmless hook");
            hooks = 0;
            var closedContext = ObjectInputFilter.rejectUndecidedClass(openContext);
            mustReject(hookBytes, closedContext, "closing context before merge rejects hook");
            check(read(expectedBytes, closedContext).equals(new Expected(7)),
                "closed context retains its expected class");

            // This context owns only limits; the global policy intentionally owns class admission.
            var limits = filter("maxdepth=8;maxarray=2;maxrefs=32;maxbytes=4096");
            check(read(expectedBytes, limits).equals(new Expected(7)), "limits-only admits expected class");
            check(read(hookBytes, limits) instanceof Hook && hooks == 1,
                "limits-only retains globally allowed class; harmless hook is intentional");
            check(((int[]) read(write(new int[2]), limits)).length == 2, "in-budget array accepted");
            mustReject(write(new int[3]), limits, "context array limit rejects excess");
            mustReject(expectedBytes, ObjectInputFilter.rejectUndecidedClass(limits),
                "control: closing a limits-only filter incorrectly rejects the expected class");
        }
        System.out.println("PASS " + mode + ": " + checks + " assertions; harmless counters only");
    }
}

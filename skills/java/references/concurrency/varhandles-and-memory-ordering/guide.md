# Choose and prove a VarHandle access mode

Use for explicit access modes, dynamic handles, fences or proposed ordering reductions.
Prefer Atomic classes, a volatile field, immutable publication or a lock when they express the
contract. To weaken an existing mode require both an ordering proof and measured benefit.

## Select the weakest justified change

| Need                                                     | Candidate                       | Check                                                          |
| -------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------- |
| Confined data or payload behind another established edge | Plain                           | Width, alignment, backing storage and alternate access paths   |
| Coherent observations of one variable only               | Opaque                          | No reliance on publication of unrelated payload                |
| One-direction handoff                                    | Release store plus acquire load | The reader observes the intended release and generation        |
| Volatile protocol                                        | Volatile modes                  | All paths use the required ordering, including direct accesses |
| Conditional transition                                   | Exact CAS or exchange variant   | Read and successful write modes separately, including failure  |

The chosen mode can override declaration ordering. A plain handle read of a volatile field
can invalidate a proof. Acquire updates can have plain writes and release updates can have
plain reads. A failed update has no successful release. Never assume retries add missing
ordering. A fence alone supplies no communication variable.

## Publish exactly once

Java 17+. Share the holder safely. The writer monitor prevents concurrent publication attempts.
Readers never take it. A reader that sees the release of 1 must see the preceding payload write.
The flag is never reset and the payload is immutable.

```java
import java.lang.invoke.MethodHandles;
import java.lang.invoke.VarHandle;
import java.util.Objects;

final class OneShot {
    private static final VarHandle READY;
    static {
        try {
            READY = MethodHandles.lookup().findVarHandle(OneShot.class, "ready", int.class);
        } catch (ReflectiveOperationException failure) {
            throw new ExceptionInInitializerError(failure);
        }
    }

    private final Object writers = new Object();
    private String payload;
    private int ready;

    void publish(String value) {
        Objects.requireNonNull(value);
        synchronized (writers) {
            if ((int) READY.getAcquire(this) != 0) throw new IllegalStateException("published");
            payload = value;
            READY.setRelease(this, 1);
        }
    }

    String read() {
        return (int) READY.getAcquire(this) == 1 ? payload : null;
    }
}
```

A null return means no publication observed. For a litmus test record the flag and payload
separately so an observed 1 with a null payload cannot be hidden by the return encoding.
Do not extend the one-shot proof to reset, reuse or subsequent mutation.

## Validate actual coordinates and evidence

Check varType, coordinateTypes, accessModeType, lookup authority, exact invocation descriptors
and supported modes. For byte views check JDK version, heap versus direct storage, byte offset,
alignment, bounds and read-only status. Mode availability on a handle does not validate the
particular receiver. Prefer toMethodHandle for dynamic invocation. Do not weaken module boundaries
to bypass a failed lookup.

For every reader, writer and administrative path list location, mode and required edge.
Test two simultaneous publishers, rejected reuse and exceptional initialization. For a changed
ordering protocol classify outcomes in jcstress, including spurious failure and stale generations.
An acquire that misses the release supplies no matching handoff. Keep actor coordination outside
the tested interval. Compare equivalent semantics and actual architecture when claiming speed.

Check [VarHandle access modes](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/invoke/VarHandle.html).

# Keep persistence outside the model

Start with the caller. For a list or report, select the required projection directly,
including tenant scope, stable ordering and page bounds. NEVER hydrate a write model
just to render rows or reconstruct one from an incomplete projection. For commands,
load the facts needed by the guard and persist the root as one consistency unit.

## Map both ways

1. Place a narrow port with its consumer. Expose only operations a real caller needs.
   Use typed IDs and domain values. No generic CRUD superclass, ORM entity,
   `Pageable`, lazy collection, driver exception or child-level write port.
2. Keep `@Entity`, `@Table`, relationship annotations, `@Version`, SQL and technical
   keys in the adapter. Map a persistence row to a validated restoration path.
   Map changed state back explicitly. Example for a screening row with a UUID key
   and a separate numeric revision, using the [sample port](../../assets/examples/ReservationHandler.java)
   when implementing versioned writes.

   ```java
   var root = Screening.restore(new Screening.ScreeningId(row.id()),
                                row.capacity(), row.remaining());
   return new ReservationHandler.Loaded(root, row.revision());
   ```

3. Preserve stored identity, units, timestamps and child membership. Check the next
   transition after round trip. Reject malformed rows distinctly from missing rows.
   ONLY return absence for a genuine miss. Translate technical failures at the edge.
4. For references, compare requested IDs with actual membership. Equal counts
   can hide substitutions. Test duplicates, missing IDs and an equal-size wrong set.
   Define duplicate handling before converting a list to a set. A preflight lookup
   cannot guarantee that a referenced row survives until commit.

## Protect the write

For a hard invariant, list every competing writer, including batch updates.
Require an enforceable mechanism shared by all of them. A versioned update can
use the following shape when the adapter owns the revision.

```sql
UPDATE screening
SET remaining = ?, revision = revision + 1
WHERE id = ? AND revision = ?
```

Include tenant scope where applicable. Bind the proposed remaining count and
the **loaded** revision. Require one affected row. On zero, withhold success
and facts, distinguish a stale or missing row as the contract requires, and
reload before any permitted retry. NEVER blindly resubmit stale state.
When using ORM locking, check flush and commit failures before acknowledging
success. Keep state and any required outbox write in the same transaction.

Run two independent transactions against the real adapter starting from one
remaining seat. Coordinate the reads, attempt both reservations, then inspect
committed state and facts from a fresh transaction. Require one success and
no oversell. A simulated conflict only tests caller behavior. Use `spring-boot`
when available for concrete JPA configuration and transaction interception.

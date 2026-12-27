# Temporal contracts

Read for time representation, parsing, clocks, persistence and date arithmetic.
Identify the authoritative value, precision, zone rules, interval endpoints and whether
the caller compares instants or local representations.

| Meaning                                 | Use                                                      |
| --------------------------------------- | -------------------------------------------------------- |
| Occurrence or absolute expiry           | `Instant`                                                |
| Business date or birthday               | `LocalDate` with no invented midnight                    |
| Unresolved local appointment            | `LocalDateTime` plus an explicit resolution policy       |
| Offset supplied as part of the contract | `OffsetDateTime`                                         |
| Regional civil schedule                 | Local fields and `ZoneId`, preserving rule-change policy |
| Elapsed amount vs calendar change       | `Duration` vs `Period`                                   |

BAN new `Date`, `Calendar` and `SimpleDateFormat`. Convert legacy values at the owning
boundary. Never assume a SQL date is an instant or an offset identifies a region.

## Resolve explicitly

- Inject `Clock` when policy reads now. Capture once per decision. Use
  `LocalDate.now(clock.withZone(businessZone))` for the intended date. Measure elapsed
  time in one JVM by subtraction from `System.nanoTime()`. Do not persist that reading.
- Use strict ISO parsing or a contract-specific `DateTimeFormatter` with explicit
  locale, `uuuu` for proleptic year and `ResolverStyle.STRICT`. Reject trailing data.
  For an offset and region that must agree, validate the original local fields and
  offset with `ZonedDateTime.ofStrict` before any normalization.
- Inspect `zone.getRules().getValidOffsets(local)`. No offsets indicate a gap.
  Multiple offsets require an overlap policy. Do not let convenience defaults choose
  a different appointment silently.
- For continuous civil-day membership use the half-open interval between
  `date.atStartOfDay(zone)` and `date.plusDays(1).atStartOfDay(zone)`. NEVER add
  24 hours or invent the last nanosecond. A skipped date may be empty. For supported
  historical rollbacks across midnight check for disjoint ranges against the actual
  local-date predicate.
- Declare epoch units, fractional precision and truncation or rounding. Preserve
  region identifiers separately when storage only retains an instant. Verify the
  actual driver or serializer. Prefer `isEqual` for instant comparison across offsets.

## Verify

Use fixed clocks just before, at and after expiry. Cover leap days, month end,
a gap, both overlap instants, a skipped date, negative epoch and precision loss
where applicable. Check a different default zone in isolation. Never mutate shared
test time zones to obtain a pass.

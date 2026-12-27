# Text, encodings and construction

Read before changing parsing, comparison, limits, string construction, regex or output.
Identify whether the consumer counts bytes, UTF-16 units, Unicode code points or
grapheme clusters. Identify the charset, locale, grammar and allowed normalization.

## Preserve the contract

- Specify charsets on byte boundaries. Use `Files.newBufferedReader(path, charset)`
  or `Files.newBufferedWriter(path, charset)` where suitable. Inspect replacement
  behavior. For strict input use a decoder configured with `CodingErrorAction.REPORT`
  for malformed and unmappable data. Reject ill-formed UTF-16 before lossy encoding.
- Bound bytes before allocation, then enforce the actual text limit. `length()` counts
  UTF-16 units. Use `offsetByCodePoints` to avoid splitting a pair when truncation is
  authorized. Verify grapheme segmentation against the runtime for user-visible limits.
  Never silently truncate identifiers or secrets.
- Use `Locale.ROOT` for protocol case and numeric formatting when the grammar calls
  for it. Preserve a user's locale for display. `formatted` has no locale parameter.
  Never normalize, trim or fold an opaque value without contractual permission.
- Use fixed concatenation for small expressions, `String.join` for a sequence, or a
  confined `StringBuilder` for incremental output. Avoid repeated growing-prefix
  concatenation. Preserve `char[]` conversion, null rendering, line endings and text
  block indentation. BAN new `StringBuffer` unless an existing API requires it.
- Precompile repeated stable patterns. Bound input and reject ambiguous nested
  repetition. Quote literal patterns and replacement strings with the appropriate API.
  Use `split(regex, -1)` when trailing empty fields carry meaning. Never cache arbitrary
  patterns or intern unbounded external strings.
- Bind values at the destination. Validate structural choices independently.
  Never concatenate untrusted text into another language. Use explicit framing for
  compound keys or a record for an internal key.

## Verify

Test empty input, a supplementary character, combining marks, malformed bytes, exact
byte limits, Turkish casing, delimiters, replacement metacharacters and trailing fields
as applicable. Compare exact emitted bytes and rejection behavior. Measure large-output
allocation before changing readability for cost.

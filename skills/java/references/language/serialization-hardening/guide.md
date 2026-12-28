# Native Java serialization

Read for `Serializable`, `Externalizable`, object streams, replacement formats and
retained serialized data. Identify every writer, reader, trust boundary, released form,
retention window and required compatibility direction.

## Choose and protect the representation

- Avoid new native object serialization. Prefer an explicit, bounded data schema with
  fixed allowed types. NEVER deserialize arbitrary untrusted graphs. When legacy input
  cannot be eliminated, require the filter route and independent transport limits.
  Changing the outer format while retaining arbitrary class selection is insufficient.
- Treat an ordinary serializable class's form as a public protocol. Preserve compatible
  `serialVersionUID` values and use `@Serial` where supported. Never bump a UID merely
  to suppress a compatibility problem. Keep credentials and derived caches out of the
  form. Validate old and new data before removing the previous reader.
- In `readObject`, restore and validate invariants before publishing the result.
  Copy mutable values into owned state and validate what is retained. Prefer immutable
  scalar encodings. Avoid overridable calls on a partially restored object. Use
  `readFields()` and `defaulted` when missing differs from explicit zero or null.
  Do not also call `defaultReadObject()`. Check `readObjectNoData` when hierarchy
  evolution could skip an invariant.
- For a closed acyclic type requiring controlled construction, consider a serialization
  proxy with immutable fields, constructor validation on resolution and rejection of
  direct restoration. Translate the expected validation failure with its cause.
  Do not impose a proxy on extensible or cyclic graphs.
- Records deserialize through the canonical constructor after their components. Hooks
  on components may already have run. Missing values can become Java defaults, extra
  fields can disappear and cycles through components may be lost. A record's own
  `readObject` or `writeObject` cannot repair this.

## Verify

Read retained bytes with the new code and exercise the reverse direction if required.
Check semantic equality, invariants, nulls, omitted fields, aliases, class rejection
and bounded failure. A same-version round trip alone establishes no migration safety.

[Serialization architecture](https://docs.oracle.com/en/java/javase/25/docs/specs/serialization/serial-arch.html)

# Annotation and processor contracts

Read when introducing metadata, changing a target or retention, or diagnosing ignored
annotations and missing generated output. Name the exact reader, compilation phase,
artifact and element it examines.

## Decide from the reader

- BAN custom annotations with no identified consumer. Use an interface for a compile-time
  type restriction and ordinary code for required validation. Metadata alone cannot
  reject invalid input, redact a secret or establish thread safety.
- Select `SOURCE` for readers seeing the annotated source, `CLASS` for readers of class
  files, `RUNTIME` for ordinary reflective lookup. Match the actual artifact boundary.
  Do not raise retention to repair a missing processor or generated index.
- Restrict `@Target` to the inspected elements. For records distinguish the component,
  field, accessor, constructor parameter and type use. Check which annotations propagate
  to generated declarations and which must appear on explicit replacements.
- `@Inherited` applies to class annotations along a superclass chain. Do not assume
  interfaces, method overrides or composed annotations inherit behavior. For repeatable
  annotations inspect the container and use the reader's by-type lookup.
- Separate annotation API, processor path, generated sources and runtime library.
  Verify explicit processor configuration on JDK 23+. NEVER enable arbitrary classpath
  processors to make a build pass. Use `-proc:none` for standalone probes that require
  no processing.
- For proxies or binding, hand off framework activation to `spring-boot`. Preserve a
  working direct call unless interception is part of the requirement.

## Verify

Compile a valid and invalid use. Inspect the generated member or compiled metadata at
the reader's actual target. Exercise a real consumer using annotated and unannotated
inputs. For redaction test direct record rendering separately from the configured
serializer. A successful compilation establishes neither interception nor enforcement.

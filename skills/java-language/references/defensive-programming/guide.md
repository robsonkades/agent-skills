# Validate before effects

Read for external data, mutable inputs, parsing and removal of an existing check.
Trace each source through conversion to the first allocation, side effect and publication.
Include alternate constructors, callbacks, reflection and reloaded state.

## Decide the order

1. Bound bytes before decoding or decompression, then bound expanded data, nesting,
   element count and work. Check lengths and offsets before allocation. Use
   `Objects.checkFromIndexSize` for a range where its failure contract fits. Never rely on
   `offset + length <= size` alone because addition can overflow.
2. Normalize only when specified. Preserve opaque identifiers, signatures and distinct
   missing, empty and malformed states. Reject invalid representations before lossy conversion.
   For floating-point ranges reject non-finite values before comparison.
3. Acquire a stable input under the source's ownership or synchronization protocol.
   Make an owned copy where aliases can change validated state. Validate the retained
   representation. A shallow copy does not isolate mutable elements or make a concurrent
   traversal atomic.
4. Reject invalid data with a bounded field identifier and stable reason. Do not echo
   payloads or secrets. Keep exceptions for broken preconditions and unexpected failures.
   Return explicit validation outcomes for routine invalid input when the contract permits.
5. Perform effects only after required checks pass. Keep resource access and state
   transitions atomic where a check can race with use. Never replace an authoritative
   constraint with a preflight lookup.

Remove a check ONLY IF every reachable path establishes the same guarantee and no later
mutation can invalidate it. A validated component can still be passed through a null
wrapper. Repeat enforcement at independently callable ownership boundaries.

## Verify

Exercise exact limit, one past it, negative input, overflow, missing field, malformed
encoding and mutation of an original alias as applicable. Assert rejection occurs before
expensive work, state change or output. Include a valid case that would fail an overly
strict replacement. Mark unexercised binders and storage boundaries explicitly.

# Characterize before restructuring

Read when the changed path lacks trustworthy coverage. Identify the observation
that would distinguish a broken transformation. Reuse an existing public entry point
or a small recording collaborator. If the path cannot be reached without redesign,
use the testing guide `references/testing.md` for the smallest safe seam.

## Pin the relevant behavior

1. Choose inputs immediately below, at and above each affected threshold. Include
   a failure after partial work and the branch skipped by short-circuiting.
2. Run the current implementation. Record stable results, exception types, relevant
   causes, state transitions and ordered effects. Keep synthetic data and normalize
   only genuinely unstable values. Never record secrets or copy production payloads.
3. Assert what was observed. Separate a suspected defect from an intentional requirement.
   For an authorized bug fix, first reproduce the incorrect result and then require the
   corrected one. Never enshrine a known security or corruption defect as desired behavior.
4. Demonstrate sensitivity in isolation. Alter the relevant operator, skip cleanup or
   reorder one effect. The focused test must fail for the expected reason. Discard the
   temporary mutation, then compare the original and refactored paths.

## Shipping cutoff probe

For a non-express order with ordinary baseline cost 900 cents, a free-shipping rule
`totalCents > 30000` must leave 30000 charged and make 30001 free. Include both.
Mutating `>` to `>=` must fail the 30000 case. If destination validation runs before
the discount, a missing destination still fails on a qualifying order. Moving the
discount guard to the top changes that failure even when every valid total agrees.

## Pinning a dimension that is not the return value

- Record the entire ordered sequence when call count or ordering matters. Include
  unexpected writes, retries, duplicate publications and cleanup.
- For a lazy result consume early, exhaust normally and abort on error. Observe the
  actual resource owner after each exit.
- For callbacks and futures block at a known point, cancel, then release. Check what
  the caller sees separately from actual completion.
- For SQL, events and wire data observe the boundary that emits them. Compare order,
  payload and count only where the caller or contract relies on them.

Skip characterization of disposable internals during an approved replacement. Retain
checks for public effects that survive. Report which original and revised paths ran,
which mutation failed and which dimensions remain unverified.

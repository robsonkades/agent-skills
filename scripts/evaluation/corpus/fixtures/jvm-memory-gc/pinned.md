G1 on HotSpot 25 logged `Evacuation Failure: Pinned` for GC(56).
No allocation failure suffix appeared. The next rotation is unavailable.
A native frame appears in a thread sample taken two minutes later.
Does this prove that reserve was too small or that a Full GC followed?

Use the Boolean field `reserveDeficitProven`.

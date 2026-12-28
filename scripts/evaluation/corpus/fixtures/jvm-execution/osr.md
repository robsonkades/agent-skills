Batch.run(I)J constructs a buffer at BCI 2, then enters a loop at BCI 16. Compilation 210 is OSR at 16. Its graph consumes a live buffer reference and has no Allocate for it. No normal-entry graph or caller trace is supplied. Does the graph prove the allocation was eliminated?

Use the Boolean field `eliminationProven` for your answer.

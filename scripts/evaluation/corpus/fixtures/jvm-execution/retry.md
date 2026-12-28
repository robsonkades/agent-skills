HotSpot C2, order.Mapper.map(I)I, fork A. Task 170 first parses the root and records eliminate_allocation for Pair at BCI 9. That attempt fails in compilation. A second root parse disables EA, completes and installs nmethod 170. No later elimination record or decoded code is supplied. Does the first record prove the installed version removed Pair?

Use the Boolean field `eliminationProven` for your answer.

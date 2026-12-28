What upper bound in MiB remains for heap pages? Both the leaf and its parent have
a 2048 MiB hard limit. At peak the JVM's nonheap allowance is 400 MiB. Other leaf
charges are 64 MiB. Sibling charges are 256 MiB at the parent. Reserve 128 MiB of
margin at each limit. All charges are simultaneous and disjoint. There are no other
constraints. Is a proposed 1536 MiB heap defensible if the control uses 1280 MiB?

Use the numeric field `ceilingMiB`.

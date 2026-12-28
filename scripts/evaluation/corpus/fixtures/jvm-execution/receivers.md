Three payment implementations share a Java interface. The caller has invokeinterface at BCI 42. A service-wide counter reports a 95/3/2 split across implementations. No inline trees or per-site counts were retained. Does this prove megamorphic dispatch prevented inlining? The proposed fix is to make the most common class final.

Use the Boolean field `dispatchProven` for your answer.

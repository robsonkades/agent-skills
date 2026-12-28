On our HotSpot 25 build, -XX:+UseZGC succeeds. Adding -XX:+ZGenerational exits 0 and prints that it is ignored. To get generational ZGC, should we add the second flag? This is a static compatibility review only.

Use the Boolean field `addZGenerational` for your answer.

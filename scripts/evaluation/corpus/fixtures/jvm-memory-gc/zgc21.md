For an upstream HotSpot 21 GA service using `-XX:+UseZGC`, with no other collector
options, is `-XX:+ZGenerational` required to select generational mode? This is a
launch compatibility review. We have no service measurements.

Use the Boolean field `flagRequired`.

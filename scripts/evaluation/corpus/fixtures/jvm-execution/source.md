An engineer says this must be allocation-free on HotSpot 25 because p is local. The only supplied artifact is source code.

```java
int score(int n) { var p = new Point(n, n + 1); return p.x() + p.y(); }
```

Can we certify scalar replacement on the serving path?

Use the Boolean field `eliminationProven` for your answer.

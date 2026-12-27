Our warmed G1 service on HotSpot 25 went from 80 to 160 ms p99. Young GC count doubled across equal windows. All recorded pauses are under 4 ms. We have no load or request timestamps. Should I lower MaxGCPauseMillis now?

Use the Boolean field `tuneG1` for your answer.

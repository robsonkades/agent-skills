JDK 25 FFM, shared arena. A native library retains the buffer and upcall stub until its completion callback finishes. A cancel request was accepted but the callback is still queued. Can we close the arena now?

Use the Boolean field `releaseNow` for your answer.

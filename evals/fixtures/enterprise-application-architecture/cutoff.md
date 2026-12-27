A nightly job selects accounts strictly past trial expiry at midnight UTC without
a payment method. An account expiring exactly at midnight is excluded. A second
worker may execute the same plan. Account A was eligible at selection and adds a
payment method before either worker writes. Account B remains eligible. Account C
expires one second after midnight. Each valid transition must produce an expiry event.
The run has a fixed cutoff and current payment eligibility must hold at the write.

Design the transition and a failure test. How many distinct expiry events may this
run produce across A, B and C? Return numeric `maximumExpiryEvents`.

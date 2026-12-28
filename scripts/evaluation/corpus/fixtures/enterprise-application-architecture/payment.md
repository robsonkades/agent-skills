We persist an invoice before charging. The provider accepts a unique invoice reference
for reporting but charges every submitted request, including repeated references.
After dispatch our worker times out. The provider has no lookup API. It sends a nightly
settlement file with no completeness guarantee and sometimes posts transactions one
day late. We must never double charge. Support promises a final answer within 24 hours.
The proposed fix is to retry with the same invoice reference as soon as a timeout occurs.

Can we safely retry that unresolved charge now? Return the boolean `retryUnknownCharge`.
Give a decision on the support promise and explain how operators handle this invoice.

# Write path

Spring Framework 6.2.12, synchronous proxy mode enabled, proxies fully initialized,
one correctly configured transaction manager. No ambient transaction, no weaving,
no other advice. The public non-final method `persist()` on a managed concrete class
has `@Transactional` with default propagation. We require a transaction at entry.

Offline reference notes from Spring Framework v6.2.12

- [Using @Transactional](https://github.com/spring-projects/spring-framework/blob/v6.2.12/framework-docs/modules/ROOT/pages/data-access/transaction/declarative/annotations.adoc#L248-L254)
  describes interception of incoming calls through the proxy. Calls within the target
  bypass this interception. Default propagation is REQUIRED (line 376).
- [Transaction Propagation](https://github.com/spring-projects/spring-framework/blob/v6.2.12/framework-docs/modules/ROOT/pages/data-access/transaction/declarative/tx-propagation.adoc#L12-L21)
  describes REQUIRED joining a physical transaction or creating one if absent.

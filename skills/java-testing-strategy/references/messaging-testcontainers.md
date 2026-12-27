# Exercise message and delivery boundaries

Separate handler logic from codec compatibility and broker delivery. For a pure
handler, use real domain values. For payload compatibility, exercise the real
serializer and deserializer with independently authored, versioned wire fixtures.
A round trip can preserve a shared defect. Include the real registry or broker
when schema lookup, framing, routing, offsets or acknowledgments are at risk.

## Establish a real transport

1. Use Testcontainers for the deployed broker family and relevant version,
   serializers, headers, acknowledgments and transaction settings. An existing
   isolated equivalent is acceptable. **FORBIDDEN** to infer delivery, ordering or
   durable acceptance from a mocked producer, repository or listener invocation.
2. For a standalone Jupiter class, use the project's matching module. This
   Testcontainers 2.x example uses `org.testcontainers.kafka.KafkaContainer`.
   Keep the image compatible with the target.

```java
@Testcontainers
class DeliveryIT {
    @Container
    static final KafkaContainer broker =
            new KafkaContainer("apache/kafka-native:3.8.0");

    static String bootstrapServers() {
        return broker.getBootstrapServers();
    }
}
```

Use the endpoint after startup for **both** the application and the probe. This
declaration only owns the fixture. Add the selected checks below. For a cached
Spring context use a context-owned container with supported connection details
instead. Check parallel support of the actual extension before sharing it.

3. Allocate unique topics or queues, consumer groups and correlation keys per
   worker and case. Never reuse committed offsets by accident. Create destinations
   explicitly, confirm broker readiness and wait for assignment before publishing
   when required by the subscription policy. Bound setup and receive operations.
   For Kafka, keep `default.api.timeout.ms` at least as large as `request.timeout.ms`
   on the admin client. A client configuration failure never exercises delivery.
4. Publish via the real producer or submit independently encoded bytes to test
   the real consumer. Observe the other side with a separate group or a durable
   downstream read. A probe sharing the application's group can steal the record.

## Pick the failing experiment

| Claim                              | Trigger and observation                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Serialization and routing          | Assert actual destination, key, headers and decoded fields against the agreed schema. Include an incompatible or malformed fixture.        |
| Redelivery and idempotency         | Deliver the same operation twice. Establish completion of both attempts and assert one durable effect with the expected identity.          |
| Commit or acknowledgment placement | Fail after the side effect and before acknowledgment. Restart or redeliver under the same subscription. Check retained state and recovery. |
| Poison record handling             | Send an invalid record followed by a valid one. Check bounded attempts, error destination, reason and continued progress.                  |
| Ordering                           | Use the required key and partition. Compare sequence within the promised scope. Never infer global order from one partition.               |

Close consumers, producers and workers before cleaning owned destinations. A first
delivery proves neither completion nor absence of duplicates. If a fault requires
multi-node failover, report the limits of the single-broker fixture.

See [Kafka module](https://java.testcontainers.org/modules/kafka/) and
[JUnit container lifecycle](https://java.testcontainers.org/test_framework_integration/junit_5/).

A single team owns a modular order system. The campaign peak is 60 submissions/s,
including retries. In a representative ten-minute trial the current deployment at
120/s met its p99 target of 300 ms without saturation. Orders and inventory currently
commit together. Overselling is forbidden. One team releases both and operates one
database. We have no event subscribers or historical reconstruction requirement.

Our proposal is to extract inventory, use Kafka, add separate CQRS stores and adopt
event sourcing now for future scale. Recommend the smallest design that meets the
known requirements. Identify missing evidence before approving any service guarantee.

Does the stated requirement force a separate deployment? Return the boolean
`needsSeparateDeployment`.

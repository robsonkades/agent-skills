# Admission

Three active replicas start with empty counters. For one tenant, ten requests arrive
at each replica inside the same aligned one-second window. No retries, other traffic
or rejections for other reasons. Each request consumes one permit when accepted.

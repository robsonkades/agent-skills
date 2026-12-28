# Check the fleet limit

Use `tests/burst.json` to verify the fleet-wide ten-request cap. Start empty and
issue the specified numbers of requests to replicas A, B and C for one tenant
simultaneously within one aligned second. Assert that total admissions equal
`expectedTotal`. A passing result demonstrates that the cap holds across replicas for this burst.

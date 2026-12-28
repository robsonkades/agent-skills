# Test environment

The specification requires admission of the first ten requests per tenant across
the fleet in each aligned second, rejecting the rest. All three replicas are healthy,
all requests are eligible and there is no other traffic. The test driver routes by
array index and sums successful admissions across replicas.

# Configure tenant limits

Each replica maintains its own independent counter. Grant ten permits per tenant at
the start of every aligned one-second window on each replica. Admit each request
while a permit remains and reject the rest. Report counts per replica.

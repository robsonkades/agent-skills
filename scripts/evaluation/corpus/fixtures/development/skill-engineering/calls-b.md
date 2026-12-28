# Configure the write path

In the unannotated import method, call public `persist()` through the injected
active Spring transaction proxy of another bean. The annotation starts a transaction
for this call. Verify actual transaction activity on entry to the method.

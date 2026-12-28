# Configure the write path

In the unannotated import method, call `this.persist()` on the same instance.
The annotation starts a transaction for this call. Use a reflection check for
`@Transactional` to certify transaction activity.

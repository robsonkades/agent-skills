Temurin 25 Linux. app declares uses api.Greeting. impl provides api.Greeting with impl.Provider. Only app and java.base appear in the linked image. On the same module path java resolves impl and the service works. Our only provider is required. Should we include impl explicitly when linking?

Use the Boolean field `includeProvider` for your answer.

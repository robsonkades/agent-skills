package io.github.robsonkades.springdocs.controller.documentation;

final class CustomerApiExamples {

    private CustomerApiExamples() {}

    static final String INDIVIDUAL_REQUEST = """
            {
              "_discriminator": "PESSOA_FISICA",
              "name": "Ana Silva",
              "cpf": "52998224725"
            }
            """;

    static final String COMPANY_REQUEST = """
            {
              "_discriminator": "PESSOA_JURIDICA",
              "name": "Aurora Comércio Ltda.",
              "cnpj": "12ABC34501DE35"
            }
            """;

    static final String INDIVIDUAL_RESPONSE = """
            {
              "id": "cli_123",
              "name": "Ana Silva",
              "type": "PESSOA_FISICA",
              "createdAt": "2026-01-15T14:30:00Z",
              "updatedAt": "2026-01-15T14:30:00Z"
            }
            """;

    static final String COMPANY_RESPONSE = """
            {
              "id": "cli_456",
              "name": "Aurora Comércio Ltda.",
              "type": "PESSOA_JURIDICA",
              "createdAt": "2026-09-15T15:00:00Z",
              "updatedAt": "2026-09-15T15:00:00Z"
            }
            """;

    static final String INVALID_CPF = """
            {
              "type": "urn:problem:cpf-invalido",
              "title": "CPF inválido",
              "status": 422,
              "detail": "Confira os dígitos verificadores do CPF.",
              "instance": "/customers",
              "errors": [
                {
                  "field": "cpf",
                  "code": "CPF_INVALIDO",
                  "message": "Os dígitos verificadores não correspondem à base do CPF."
                }
              ]
            }
            """;

    static final String INVALID_CNPJ = """
            {
              "type": "urn:problem:cnpj-invalido",
              "title": "CNPJ inválido",
              "status": 422,
              "detail": "Confira os dígitos verificadores do CNPJ.",
              "instance": "/customers",
              "errors": [
                {
                  "field": "cnpj",
                  "code": "CNPJ_INVALIDO",
                  "message": "Os dígitos verificadores não correspondem à base do CNPJ."
                }
              ]
            }
            """;
}

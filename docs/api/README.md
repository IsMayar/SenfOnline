# API conventions

Prefix: /api/v1. Foundation exposes only GET /api/v1/health (liveness); /actuator/health reports application health. Authentication, OpenAPI generation, request validation, domain DTOs and authorization arrive in M1. No payment endpoints.

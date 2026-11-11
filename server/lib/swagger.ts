import { createSwaggerSpec } from "next-swagger-doc";

export function getApiDocs() {
  const spec = createSwaggerSpec({
    apiFolder: "app/api",
    definition: {
      openapi: "3.0.0",
      info: {
        title: "GameSpot Turf Booking API",
        version: "1.0.0",
        description:
          "Official REST API documentation for GameSpot Turf Booking platform.",
      },
      servers: [
        {
          url: "http://localhost:3000",
          description: "Development Server",
        },
      ],
      components: {
        securitySchemes: {
          BearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
            description: "Clerk JWT token or dev-admin",
          },
        },
      },
      security: [
        {
          BearerAuth: [],
        },
      ],
    },
  });

  return spec;
}


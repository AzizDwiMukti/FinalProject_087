const swaggerJSDoc = require("swagger-jsdoc");

const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: "3.0.0",
    info: {
      title: "CarData API (Sandbox)",
      version: "1.0.0",
      description: "API platform otomotif (mobil) dengan API key, rate limit, dan quota.",
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "API_KEY" },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: [__filename, "./src/routes/*.js"], // NOTE: kalau path ini bermasalah di OS kamu, ubah jadi ["./src/routes/*.js"]
});

module.exports = swaggerSpec;

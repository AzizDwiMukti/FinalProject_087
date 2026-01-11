const express = require("express");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");

const { initDb } = require("./db");
const swaggerSpec = require("./swagger");

// Middlewares (Protected API)
const apiKeyAuth = require("./middleware/apiKeyAuth");
const rateLimit = require("./middleware/rateLimit");
const quota = require("./middleware/quota");

// Admin Auth + Auth routes (API key management)
const adminAuth = require("./middleware/adminAuth");
const authRoute = require("./routes/auth");

// API Routes
const brandsRoute = require("./routes/brands");
const carsRoute = require("./routes/cars");
const keyRoute = require("./routes/key");
const portalRoute = require("./routes/portal");


initDb();

const app = express();
app.use(cors());
app.use(express.json());

// Public
app.get("/", (req, res) => {
  res.type("html").send(`
    <h2>CarData API Sandbox ✅</h2>
    <p>Docs: <a href="/docs">/docs</a></p>

    <h3>Demo</h3>
    <p>Try with API key: <code>demo_sandbox_key_123</code></p>
    <p>Example: <code>curl -H "Authorization: Bearer demo_sandbox_key_123" http://localhost:3000/v1/cars</code></p>

    <h3>Admin (Generate API Key)</h3>
    <p>Default admin token: <code>local_admin_123</code> (override with env <code>ADMIN_TOKEN</code>)</p>
    <p>Example generate key:</p>
    <pre>
curl -X POST http://localhost:3000/auth/keys \\
  -H "Content-Type: application/json" \\
  -H "X-Admin-Token: local_admin_123" \\
  -d '{"label":"My Sandbox Key","plan_id":1,"user_id":1}'
    </pre>
  `);
});

// Swagger Docs
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use("/portal", portalRoute);


// 🔐 Admin-only: manage API keys (NOT behind /v1 apiKeyAuth)
app.use("/auth", adminAuth, authRoute);

// 🚗 Protected API (mirip platform)
app.use("/v1", apiKeyAuth, rateLimit, quota);
app.use("/v1/brands", brandsRoute);
app.use("/v1/cars", carsRoute);
app.use("/v1/key", keyRoute);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`🚗 CarData API running at http://localhost:${PORT}`)
);

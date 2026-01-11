const { db } = require("../db");

function apiKeyAuth(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({
      error: "missing_api_key",
      message: "Use Authorization: Bearer <API_KEY>",
    });
  }

  db.get(
    `
    SELECT k.*, p.name AS plan_name, p.monthly_quota, p.rpm_limit
    FROM api_keys k
    JOIN plans p ON p.id = k.plan_id
    WHERE k.key = ? AND k.env = 'sandbox'
    `,
    [token],
    (err, row) => {
      if (err) return res.status(500).json({ error: "db_error", message: err.message });
      if (!row) return res.status(401).json({ error: "invalid_api_key" });
      if (row.status !== "active") return res.status(403).json({ error: "revoked_api_key" });

      // Attach key info to req for next middlewares/routes
      req.apiKey = row;
      next();
    }
  );
}

module.exports = apiKeyAuth;

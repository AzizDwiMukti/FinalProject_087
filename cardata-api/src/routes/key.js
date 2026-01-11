const express = require("express");
const { db } = require("../db");
const router = express.Router();

function currentMonth() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/**
 * @openapi
 * /v1/key:
 *   get:
 *     summary: Get current API key info + usage (like platform API)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: OK
 */
router.get("/", (req, res) => {
  const key = req.apiKey;
  const month = currentMonth();

  db.get(
    `SELECT count FROM usage_monthly WHERE api_key_id = ? AND month = ?`,
    [key.id, month],
    (err, row) => {
      if (err) return res.status(500).json({ error: "db_error", message: err.message });

      const used = row ? row.count : 0;

      res.json({
        env: key.env,
        status: key.status,
        label: key.label,
        plan: {
          name: key.plan_name,
          rpm_limit: key.rpm_limit,
          monthly_quota: key.monthly_quota,
        },
        usage: {
          month,
          used,
          remaining: Math.max(0, key.monthly_quota - used),
        },
      });
    }
  );
});

module.exports = router;

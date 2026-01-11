const express = require("express");
const crypto = require("crypto");
const { db } = require("../db");

const router = express.Router();

function generateKey(prefix = "sandbox") {
  // contoh: cd_sandbox_0f3a... (lebih “platform”)
  const rand = crypto.randomBytes(24).toString("hex");
  return `cd_${prefix}_${rand}`;
}

/**
 * @openapi
 * /auth/keys:
 *   post:
 *     summary: Generate a new API key (admin only)
 *     parameters:
 *       - in: header
 *         name: X-Admin-Token
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               user_id: { type: integer, example: 1 }
 *               label: { type: string, example: "Mobile App Key" }
 *               plan_id: { type: integer, example: 1 }
 *     responses:
 *       201:
 *         description: Created
 */
router.post("/keys", (req, res) => {
  const userId = Number(req.body?.user_id || 1);     // default demo user
  const label = req.body?.label || "Generated Key";
  const planId = Number(req.body?.plan_id || 1);     // default Basic
  const env = "sandbox";

  const key = generateKey(env);

  db.run(
    `INSERT INTO api_keys (user_id, key, label, env, status, plan_id) VALUES (?, ?, ?, ?, 'active', ?)`,
    [userId, key, label, env, planId],
    function (err) {
      if (err) {
        // kalau user_id / plan_id gak valid, sqlite bisa error juga
        return res.status(500).json({ error: "db_error", message: err.message });
      }
      res.status(201).json({
        id: this.lastID,
        api_key: key,
        env,
        label,
        plan_id: planId,
        status: "active",
      });
    }
  );
});

/**
 * @openapi
 * /auth/keys:
 *   get:
 *     summary: List API keys (admin only)
 *     parameters:
 *       - in: header
 *         name: X-Admin-Token
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: OK
 */
router.get("/keys", (req, res) => {
  db.all(
    `
    SELECT k.id, k.user_id, k.label, k.env, k.status, k.plan_id, k.created_at
    FROM api_keys k
    ORDER BY k.id DESC
    `,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: "db_error", message: err.message });
      res.json(rows);
    }
  );
});

/**
 * @openapi
 * /auth/keys/{id}:
 *   delete:
 *     summary: Revoke an API key by ID (admin only)
 *     parameters:
 *       - in: header
 *         name: X-Admin-Token
 *         required: true
 *         schema: { type: string }
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Revoked
 *       404:
 *         description: Not found
 */
router.delete("/keys/:id", (req, res) => {
  const id = Number(req.params.id);

  db.run(
    `UPDATE api_keys SET status = 'revoked' WHERE id = ?`,
    [id],
    function (err) {
      if (err) return res.status(500).json({ error: "db_error", message: err.message });
      if (this.changes === 0) return res.status(404).json({ error: "not_found", message: "Key not found" });
      res.json({ ok: true, id, status: "revoked" });
    }
  );
});

module.exports = router;

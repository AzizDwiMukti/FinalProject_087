const express = require("express");
const { db } = require("../db");
const router = express.Router();

/**
 * @openapi
 * /v1/brands:
 *   get:
 *     summary: List car brands
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: OK
 */
router.get("/", (req, res) => {
  db.all(`SELECT * FROM brands ORDER BY name ASC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: "db_error", message: err.message });
    res.json(rows);
  });
});

module.exports = router;

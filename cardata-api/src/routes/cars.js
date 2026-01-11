const express = require("express");
const { db } = require("../db");
const router = express.Router();

/**
 * @openapi
 * /v1/cars:
 *   get:
 *     summary: List cars (filter, search, pagination)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: brand
 *         schema: { type: string }
 *       - in: query
 *         name: year
 *         schema: { type: integer }
 *       - in: query
 *         name: fuel
 *         schema: { type: string, example: gasoline }
 *       - in: query
 *         name: transmission
 *         schema: { type: string, example: automatic }
 *       - in: query
 *         name: q
 *         schema: { type: string }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10 }
 *     responses:
 *       200:
 *         description: OK
 */
router.get("/", (req, res) => {
  const { brand, year, fuel, transmission, q } = req.query;
  const page = Math.max(1, parseInt(req.query.page || "1", 10));
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || "10", 10)));
  const offset = (page - 1) * limit;

  const filters = [];
  const params = [];

  if (brand) { filters.push("b.name LIKE ?"); params.push(`%${brand}%`); }
  if (year) { filters.push("c.year = ?"); params.push(parseInt(year, 10)); }
  if (fuel) { filters.push("c.fuel = ?"); params.push(fuel); }
  if (transmission) { filters.push("c.transmission = ?"); params.push(transmission); }
  if (q) {
    filters.push("(c.name LIKE ? OR b.name LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";

  const sql = `
    SELECT c.*, b.name AS brand_name
    FROM cars c
    JOIN brands b ON b.id = c.brand_id
    ${where}
    ORDER BY c.id DESC
    LIMIT ? OFFSET ?
  `;

  db.all(sql, [...params, limit, offset], (err, rows) => {
    if (err) return res.status(500).json({ error: "db_error", message: err.message });
    res.json({ page, limit, count: rows.length, data: rows });
  });
});

/**
 * @openapi
 * /v1/cars/{id}:
 *   get:
 *     summary: Get car detail by ID
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: OK
 *       404:
 *         description: Not found
 */
router.get("/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.get(
    `
    SELECT c.*, b.name AS brand_name
    FROM cars c
    JOIN brands b ON b.id = c.brand_id
    WHERE c.id = ?
    `,
    [id],
    (err, row) => {
      if (err) return res.status(500).json({ error: "db_error", message: err.message });
      if (!row) return res.status(404).json({ error: "not_found", message: "Car not found" });
      res.json(row);
    }
  );
});

module.exports = router;

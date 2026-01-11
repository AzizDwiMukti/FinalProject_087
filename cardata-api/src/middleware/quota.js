const { db } = require("../db");

function currentMonth() {
  // YYYY-MM
  return new Date().toISOString().slice(0, 7);
}

module.exports = function quota(req, res, next) {
  // apiKeyAuth harus set req.apiKey
  // pastikan di apiKeyAuth kamu ada: req.apiKey = row (api_keys)
  const apiKey = req.apiKey;
  if (!apiKey) {
    return res.status(500).json({
      error: "server_error",
      message: "quota middleware: req.apiKey missing. Ensure apiKeyAuth runs first.",
    });
  }

  const month = currentMonth();

  // ambil plan
  db.get(
    `SELECT monthly_quota FROM plans WHERE id = ?`,
    [apiKey.plan_id],
    (err, plan) => {
      if (err) return res.status(500).json({ error: "db_error", message: err.message });
      if (!plan) return res.status(500).json({ error: "db_error", message: "plan not found" });

      // buat row usage kalau belum ada
      db.run(
        `
        INSERT OR IGNORE INTO usage_monthly (api_key_id, month, count)
        VALUES (?, ?, 0)
        `,
        [apiKey.id, month],
        (err2) => {
          if (err2) return res.status(500).json({ error: "db_error", message: err2.message });

          // baca usage saat ini
          db.get(
            `SELECT count FROM usage_monthly WHERE api_key_id = ? AND month = ?`,
            [apiKey.id, month],
            (err3, usage) => {
              if (err3) return res.status(500).json({ error: "db_error", message: err3.message });

              const used = usage?.count ?? 0;

              // cek quota limit
              if (used >= plan.monthly_quota) {
                return res.status(429).json({
                  error: "quota_exceeded",
                  message: `Monthly quota exceeded (${plan.monthly_quota}).`,
                });
              }

              // increment 1 per request
              db.run(
                `
                UPDATE usage_monthly
                SET count = count + 1
                WHERE api_key_id = ? AND month = ?
                `,
                [apiKey.id, month],
                (err4) => {
                  if (err4) return res.status(500).json({ error: "db_error", message: err4.message });

                  // header info buat enak debug / demo
                  res.setHeader("X-Quota-Month", month);
                  res.setHeader("X-Quota-Limit", String(plan.monthly_quota));
                  res.setHeader("X-Quota-Used", String(used + 1));
                  res.setHeader("X-Quota-Remaining", String(Math.max(0, plan.monthly_quota - (used + 1))));

                  next();
                }
              );
            }
          );
        }
      );
    }
  );
};

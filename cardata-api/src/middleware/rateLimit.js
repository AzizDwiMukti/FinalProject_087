    const { db } = require("../db");

// Per-minute rate limit using DB window
function rateLimit(req, res, next) {
  const key = req.apiKey;
  const limit = key.rpm_limit;

  const nowSec = Math.floor(Date.now() / 1000);
  const windowStart = nowSec - (nowSec % 60); // start of this minute

  db.get(
    `SELECT * FROM rate_limit_windows WHERE api_key_id = ?`,
    [key.id],
    (err, row) => {
      if (err) return res.status(500).json({ error: "db_error", message: err.message });

      const upsert = (count) => {
        res.setHeader("X-RateLimit-Limit", String(limit));
        res.setHeader("X-RateLimit-Remaining", String(Math.max(0, limit - count)));
        res.setHeader("X-RateLimit-Reset", String(windowStart + 60)); // epoch seconds end of window

        if (count > limit) {
          return res.status(429).json({
            error: "rate_limited",
            message: `Rate limit exceeded. Max ${limit} req/min.`,
          });
        }
        next();
      };

      if (!row) {
        db.run(
          `INSERT INTO rate_limit_windows (api_key_id, window_start, count) VALUES (?, ?, 1)`,
          [key.id, windowStart],
          (e) => {
            if (e) return res.status(500).json({ error: "db_error", message: e.message });
            upsert(1);
          }
        );
        return;
      }

      if (row.window_start !== windowStart) {
        db.run(
          `UPDATE rate_limit_windows SET window_start = ?, count = 1 WHERE api_key_id = ?`,
          [windowStart, key.id],
          (e) => {
            if (e) return res.status(500).json({ error: "db_error", message: e.message });
            upsert(1);
          }
        );
        return;
      }

      const newCount = row.count + 1;
      db.run(
        `UPDATE rate_limit_windows SET count = ? WHERE api_key_id = ?`,
        [newCount, key.id],
        (e) => {
          if (e) return res.status(500).json({ error: "db_error", message: e.message });
          upsert(newCount);
        }
      );
    }
  );
}

module.exports = rateLimit;

const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const dbPath = path.join(__dirname, "..", "db.sqlite");
const db = new sqlite3.Database(dbPath);

function initDb() {
  db.serialize(() => {
    // Users (optional, minimal)
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        name TEXT
      )
    `);

    // Plans: quota + rpm
    db.run(`
      CREATE TABLE IF NOT EXISTS plans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        monthly_quota INTEGER NOT NULL,
        rpm_limit INTEGER NOT NULL
      )
    `);

    // API keys (store plaintext for demo; for production should store hash)
    db.run(`
      CREATE TABLE IF NOT EXISTS api_keys (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        key TEXT NOT NULL UNIQUE,
        label TEXT,
        env TEXT NOT NULL DEFAULT 'sandbox', -- sandbox|production (kita pakai sandbox)
        status TEXT NOT NULL DEFAULT 'active', -- active|revoked
        plan_id INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY(user_id) REFERENCES users(id),
        FOREIGN KEY(plan_id) REFERENCES plans(id)
      )
    `);

    // Automotive data
    db.run(`
      CREATE TABLE IF NOT EXISTS brands (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        country TEXT
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS cars (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        brand_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        year INTEGER,
        fuel TEXT,
        transmission TEXT,
        engine_cc INTEGER,
        horsepower INTEGER,
        price_est INTEGER,
        FOREIGN KEY(brand_id) REFERENCES brands(id)
      )
    `);

    // Monthly usage per key
    db.run(`
      CREATE TABLE IF NOT EXISTS usage_monthly (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        api_key_id INTEGER NOT NULL,
        month TEXT NOT NULL, -- YYYY-MM
        count INTEGER NOT NULL DEFAULT 0,
        UNIQUE(api_key_id, month),
        FOREIGN KEY(api_key_id) REFERENCES api_keys(id)
      )
    `);

    // Rate limit window per key (minute window)
    db.run(`
      CREATE TABLE IF NOT EXISTS rate_limit_windows (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        api_key_id INTEGER NOT NULL UNIQUE,
        window_start INTEGER NOT NULL, -- epoch seconds (start of minute)
        count INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY(api_key_id) REFERENCES api_keys(id)
      )
    `);

    seed();
  });
}

function seed() {
  // Plans
  db.run(
    `INSERT OR IGNORE INTO plans (name, monthly_quota, rpm_limit) VALUES
      ('Basic', 10000, 60),
      ('Pro', 100000, 300)
    `
  );

  // Brands
  db.run(
    `INSERT OR IGNORE INTO brands (name, country) VALUES
      ('Toyota', 'Japan'),
      ('Honda', 'Japan'),
      ('BMW', 'Germany'),
      ('Mercedes-Benz', 'Germany')
    `
  );

  // Cars sample
  db.run(
    `INSERT OR IGNORE INTO cars (id, brand_id, name, year, fuel, transmission, engine_cc, horsepower, price_est) VALUES
      (1, 1, 'Toyota Avanza', 2022, 'gasoline', 'automatic', 1500, 104, 250000000),
      (2, 2, 'Honda Civic', 2021, 'gasoline', 'automatic', 1500, 173, 600000000),
      (3, 3, 'BMW 320i', 2020, 'gasoline', 'automatic', 2000, 184, 900000000),
      (4, 4, 'Mercedes-Benz C200', 2021, 'gasoline', 'automatic', 1500, 204, 1100000000)
    `
  );

  // Demo user + API key
  db.run(`INSERT OR IGNORE INTO users (id, email, name) VALUES (1, 'demo@local', 'Demo User')`);
  // plan_id 1 = Basic
  db.run(`
    INSERT OR IGNORE INTO api_keys (id, user_id, key, label, env, status, plan_id)
    VALUES (1, 1, 'demo_sandbox_key_123', 'Demo Key', 'sandbox', 'active', 1)
  `);
}

module.exports = { db, initDb };

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS surveys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      description TEXT,
      reward REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      survey_id INTEGER,
      answers TEXT,
      phone TEXT,
      network TEXT,
      claim_link TEXT DEFAULT '',
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Ensure claim_link column exists if table was created earlier without it
  db.all("PRAGMA table_info(submissions)", [], (err, cols) => {
    if (!err && cols && !cols.some(c => c.name === 'claim_link')) {
      db.run("ALTER TABLE submissions ADD COLUMN claim_link TEXT DEFAULT ''");
    }
  });

  // Insert Survey 1 if none exists
  db.get("SELECT COUNT(*) as count FROM surveys", (err, row) => {
    if (row && row.count === 0) {
      db.run(
        `INSERT INTO surveys (id, title, description, reward) VALUES (?, ?, ?, ?)`,
        [1, "Entertainment & Streaming", "What do you watch or listen to on your phone?", 23]
      );
    }
  });

  // Ensure Survey 11 exists
  db.get("SELECT * FROM surveys WHERE id = 11", (err, row) => {
    if (!row) {
      db.run(
        `INSERT INTO surveys (id, title, description, reward) VALUES (?, ?, ?, ?)`,
        [11, "Entertainment & Streaming", "What do you watch or listen to on your phone?", 23]
      );
    }
  });
});

module.exports = db;
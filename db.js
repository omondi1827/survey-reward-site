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
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Insert default survey if none exists
  db.get("SELECT COUNT(*) as count FROM surveys", (err, row) => {
    if (row && row.count === 0) {
      db.run(
        `INSERT INTO surveys (title, description, reward) VALUES (?, ?, ?)`,
        [
          "Entertainment & Streaming",
          "What do you watch or listen to on your phone?",
          23
        ]
      );
    }
  });
});

module.exports = db;
const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// Home -> serve festive poster landing page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Show survey page
app.get('/survey/:id', (req, res) => {
  const surveyId = req.params.id;
  db.get("SELECT * FROM surveys WHERE id = ?", [surveyId], (err, survey) => {
    if (err || !survey) {
      return res.status(404).send("Survey not found");
    }
    res.render('survey', { survey });
  });
});

// Submit survey answers -> go to reward network step
app.post('/survey/:id/submit', (req, res) => {
  const surveyId = req.params.id;
  const answers = JSON.stringify(req.body);
  res.redirect(`/reward/${surveyId}?answers=${encodeURIComponent(answers)}`);
});

// Reward phone & network step
app.get('/reward/:id', (req, res) => {
  const surveyId = req.params.id;
  const answers = req.query.answers || '';
  res.render('network-guide', { surveyId, answers, step: 'form' });
});

// Handle network selection
app.post('/reward/:id/network', (req, res) => {
  const surveyId = req.params.id;
  const { phone, network, answers } = req.body;

  if (!phone || !network) {
    return res.status(400).send("Phone and network are required");
  }

  // If NOT MTN -> redirect to guidance page to update network
  if (network.toUpperCase() !== 'MTN') {
    return res.redirect(`/reward/${surveyId}/change-network?phone=${encodeURIComponent(phone)}&network=${encodeURIComponent(network)}&answers=${encodeURIComponent(answers)}`);
  }

  // If MTN -> go to final number verification
  res.redirect(`/reward/${surveyId}/verify?phone=${encodeURIComponent(phone)}&network=${encodeURIComponent(network)}&answers=${encodeURIComponent(answers)}`);
});

// Non-MTN guidance page
app.get('/reward/:id/change-network', (req, res) => {
  const { id } = req.params;
  const { phone, network, answers } = req.query;
  res.render('network-guide', {
    surveyId: id,
    phone,
    selectedNetwork: network,
    answers,
    step: 'change'
  });
});

// Final verification page
app.get('/reward/:id/verify', (req, res) => {
  const { id } = req.params;
  const { phone, network, answers } = req.query;
  res.render('verify-number', {
    surveyId: id,
    phone,
    network,
    answers
  });
});

// Save verified submission
app.post('/reward/:id/confirm', (req, res) => {
  const surveyId = req.params.id;
  const phone = req.body.phone || '';
  const network = req.body.network || 'MTN';
  const answers = req.body.answers || '';

  db.serialize(() => {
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

    db.run(
      `INSERT INTO submissions (survey_id, answers, phone, network, status) VALUES (?, ?, ?, ?, 'pending')`,
      [surveyId, answers, phone, network],
      function (err) {
        if (err) {
          console.error("DB INSERT ERROR:", err.message);
          return res.status(500).send("Database error: " + err.message);
        }
        // Pass submission id to success page so user can track it
        res.render('success', { phone, network, submissionId: this.lastID });
      }
    );
  });
});

// User status / claim check by phone or submission id
app.get('/claim/:id', (req, res) => {
  const id = req.params.id;
  db.get("SELECT * FROM submissions WHERE id = ?", [id], (err, sub) => {
    if (err || !sub) return res.status(404).send("Submission not found");
    res.render('claim-status', { sub });
  });
});

// Admin panel
app.get('/admin', (req, res) => {
  db.all("SELECT * FROM surveys", [], (err, surveys) => {
    if (err) console.error("ADMIN SURVEYS ERROR:", err.message);
    db.all("SELECT * FROM submissions ORDER BY id DESC", [], (err2, submissions) => {
      if (err2) console.error("ADMIN SUBMISSIONS ERROR:", err2.message);
      res.render('admin', {
        surveys: surveys || [],
        submissions: submissions || []
      });
    });
  });
});

// Admin: add survey/reward task
app.post('/admin/survey', (req, res) => {
  const { title, description, reward } = req.body;
  db.run(
    `INSERT INTO surveys (title, description, reward) VALUES (?, ?, ?)`,
    [title, description, reward],
    () => res.redirect('/admin')
  );
});

// Admin: save claim link for a submission
app.post('/admin/submission/:id/claim-link', (req, res) => {
  const { id } = req.params;
  const { claim_link } = req.body;
  db.run(
    `UPDATE submissions SET claim_link = ?, status = 'approved' WHERE id = ?`,
    [claim_link || '', id],
    () => res.redirect('/admin')
  );
});

// Admin: approve/reject submission
app.post('/admin/submission/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  db.run(`UPDATE submissions SET status = ? WHERE id = ?`, [status, id], () => {
    res.redirect('/admin');
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
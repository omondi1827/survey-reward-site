const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'survey-reward-secret-key',
  resave: false,
  saveUninitialized: true
}));

// Simple JSON storage
const DATA_FILE = path.join(__dirname, 'data', 'submissions.json');
function loadSubmissions() {
  if (!fs.existsSync(DATA_FILE)) return [];
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}
function saveSubmissions(list) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2));
}

// --- Routes ---

// Start survey (demo page with a "Finish Survey" button)
app.get('/', (req, res) => {
  res.render('survey');
});

// End-of-survey reward form
app.get('/reward-form', (req, res) => {
  res.render('reward-form', { error: null });
});

// Handle reward form submit
app.post('/reward-form', (req, res) => {
  const { phone, network } = req.body;
  if (!phone || !network) {
    return res.render('reward-form', { error: 'Please fill in all fields.' });
  }
  // Non-MTN redirect to guidance page
  if (network.toUpperCase() !== 'MTN') {
    return res.render('network-guide', { phone, network });
  }
  // Go to final verification step
  res.render('verify', { phone, network });
});

// After user changes to MTN on guidance page
app.post('/update-network', (req, res) => {
  const { phone, network } = req.body;
  if (network.toUpperCase() !== 'MTN') {
    return res.render('network-guide', { phone, network });
  }
  res.render('verify', { phone, network });
});

// Final verification submit
app.post('/submit-reward', (req, res) => {
  const { phone, network, confirmed } = req.body;
  if (confirmed !== 'yes') {
    return res.render('verify', { phone, network });
  }
  const list = loadSubmissions();
  list.push({
    id: Date.now(),
    phone,
    network,
    status: 'pending',
    createdAt: new Date().toISOString()
  });
  saveSubmissions(list);
  res.render('success', { phone, network });
});

// Admin page (view submissions)
app.get('/admin', (req, res) => {
  const submissions = loadSubmissions();
  res.render('admin', { submissions });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
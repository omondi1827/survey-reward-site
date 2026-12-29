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

// --- Data files ---
const SUBMISSIONS_FILE = path.join(__dirname, 'data', 'submissions.json');
const REWARDS_FILE = path.join(__dirname, 'data', 'rewards.json');

function loadJson(file, fallback = []) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function saveJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// --- 5 Default Survey Tasks ---
const SURVEYS = [
  { id: 1, title: "Mobile Data Usage Survey", desc: "Tell us how you use mobile data daily.", reward: 100, questions: 3 },
  { id: 2, title: "Network Provider Experience", desc: "Share your experience with your current network.", reward: 120, questions: 4 },
  { id: 3, title: "Mobile Money Usage", desc: "How often do you send or receive mobile money?", reward: 150, questions: 5 },
  { id: 4, title: "Daily App Usage", desc: "Which apps do you use most on your phone?", reward: 100, questions: 3 },
  { id: 5, title: "Customer Service Feedback", desc: "Rate customer support you recently received.", reward: 130, questions: 4 }
];

// --- User Routes ---
app.get('/', (req, res) => {
  res.render('survey', { surveys: SURVEYS });
});

app.get('/survey/:id', (req, res) => {
  const survey = SURVEYS.find(s => s.id === parseInt(req.params.id));
  if (!survey) return res.redirect('/');
  res.render('survey-detail', { survey });
});

app.get('/reward-form', (req, res) => {
  res.render('reward-form', { error: null });
});

app.post('/reward-form', (req, res) => {
  const { phone, network } = req.body;
  if (!phone || !network) {
    return res.render('reward-form', { error: 'Please fill in all fields.' });
  }
  if (network.toUpperCase() !== 'MTN') {
    return res.render('network-guide', { phone, network });
  }
  res.render('verify', { phone, network });
});

app.post('/update-network', (req, res) => {
  const { phone, network } = req.body;
  if (network.toUpperCase() !== 'MTN') {
    return res.render('network-guide', { phone, network });
  }
  res.render('verify', { phone, network });
});

app.post('/submit-reward', (req, res) => {
  const { phone, network, confirmed } = req.body;
  if (confirmed !== 'yes') {
    return res.render('verify', { phone, network });
  }
  // Clean duplicate numbers if any
  const cleanPhone = phone.split(',')[0].trim();

  const submissions = loadJson(SUBMISSIONS_FILE);
  submissions.push({
    id: Date.now(),
    phone: cleanPhone,
    network,
    status: 'pending',
    rewardLink: '',       // Admin can attach link per user later if needed
    rewardNote: '',
    createdAt: new Date().toISOString()
  });
  saveJson(SUBMISSIONS_FILE, submissions);

  // Load latest uploaded reward from admin
  const rewards = loadJson(REWARDS_FILE);
  const latestReward = rewards.length ? rewards[rewards.length - 1] : null;

  res.render('success', { phone: cleanPhone, network, reward: latestReward });
});

// --- Admin Routes ---
app.get('/admin', (req, res) => {
  const submissions = loadJson(SUBMISSIONS_FILE);
  const rewards = loadJson(REWARDS_FILE);
  res.render('admin', { submissions, rewards });
});

// Admin uploads a reward or reward link
app.post('/admin/rewards', (req, res) => {
  const { title, description, amount, rewardLink, instructions } = req.body;
  if (!title) return res.redirect('/admin');

  const rewards = loadJson(REWARDS_FILE);
  rewards.push({
    id: Date.now(),
    title,
    description: description || '',
    amount: amount || '',
    rewardLink: rewardLink || '',
    instructions: instructions || '',
    createdAt: new Date().toISOString()
  });
  saveJson(REWARDS_FILE, rewards);
  res.redirect('/admin');
});

// Delete a reward
app.post('/admin/rewards/delete/:id', (req, res) => {
  const id = parseInt(req.params.id);
  let rewards = loadJson(REWARDS_FILE);
  rewards = rewards.filter(r => r.id !== id);
  saveJson(REWARDS_FILE, rewards);
  res.redirect('/admin');
});

// Admin marks a user phone submission as paid
app.post('/admin/paid/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const submissions = loadJson(SUBMISSIONS_FILE);
  const item = submissions.find(s => s.id === id);
  if (item) {
    item.status = 'paid';
    saveJson(SUBMISSIONS_FILE, submissions);
  }
  res.redirect('/admin');
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
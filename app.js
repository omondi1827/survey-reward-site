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

const SUBMISSIONS_FILE = path.join(__dirname, 'data', 'submissions.json');
const REWARDS_FILE = path.join(__dirname, 'data', 'rewards.json');
const SETTINGS_FILE = path.join(__dirname, 'data', 'settings.json');

// Approximate exchange rates from 1 USD
const CURRENCIES = {
  USD: { symbol: '$', rate: 1, label: 'USD ($)' },
  KES: { symbol: 'KES ', rate: 129, label: 'KES (Kenya)' },
  UGX: { symbol: 'UGX ', rate: 3700, label: 'UGX (Uganda)' },
  TZS: { symbol: 'TZS ', rate: 2600, label: 'TZS (Tanzania)' },
  NGN: { symbol: '₦', rate: 1500, label: 'NGN (Nigeria)' },
  GHS: { symbol: 'GH₵', rate: 15, label: 'GHS (Ghana)' },
  ZAR: { symbol: 'R', rate: 18.5, label: 'ZAR (South Africa)' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR (€)' },
  GBP: { symbol: '£', rate: 0.79, label: 'GBP (£)' }
};

function loadJson(file, fallback = []) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function saveJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function getSettings() {
  const s = loadJson(SETTINGS_FILE, { currency: 'USD' });
  if (!CURRENCIES[s.currency]) s.currency = 'USD';
  return s;
}

// Helper to format reward ($31 to $45 base)
function formatReward(usdAmount, currencyCode) {
  const c = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const converted = usdAmount * c.rate;
  if (currencyCode === 'USD') return `$${usdAmount}`;
  return `${c.symbol}${Math.round(converted).toLocaleString()}`;
}

// 7 questions
const QUESTIONS = [
  { label: "1. How often do you use mobile data?", options: ["Daily", "Weekly", "Rarely"] },
  { label: "2. Is your current network reliable?", options: ["Yes", "No", "Sometimes"] },
  { label: "3. Would you recommend this service to a friend?", options: ["Yes", "No"] },
  { label: "4. How much do you spend on data per week?", options: ["Under 100", "100 - 300", "Over 300"] },
  { label: "5. Which device do you use most?", options: ["Smartphone", "Tablet", "Laptop"] },
  { label: "6. Have you experienced network downtime recently?", options: ["Yes", "No", "Not sure"] },
  { label: "7. How easy is it to top up your mobile credit?", options: ["Very Easy", "Easy", "Difficult"] }
];

// 12 surveys, each earning $31 to $45 USD
const SURVEYS = [
  { id: 1, title: "Mobile Data Usage Survey", desc: "Tell us how you use mobile data daily.", reward: 31 },
  { id: 2, title: "Network Provider Experience", desc: "Share your experience with your current network.", reward: 33 },
  { id: 3, title: "Mobile Money Usage", desc: "How often do you send or receive mobile money?", reward: 35 },
  { id: 4, title: "Daily App Usage", desc: "Which apps do you use most on your phone?", reward: 36 },
  { id: 5, title: "Customer Service Feedback", desc: "Rate customer support you recently received.", reward: 38 },
  { id: 6, title: "Internet Speed & Reliability", desc: "How reliable is your internet connection?", reward: 39 },
  { id: 7, title: "Rewards & Promotions Survey", desc: "What type of rewards do you prefer?", reward: 40 },
  { id: 8, title: "Mobile Banking Survey", desc: "How do you use mobile banking services?", reward: 41 },
  { id: 9, title: "Social Media Habits", desc: "How much time do you spend on social media?", reward: 42 },
  { id: 10, title: "Online Shopping Experience", desc: "Tell us about your online shopping habits.", reward: 43 },
  { id: 11, title: "Entertainment & Streaming", desc: "What do you watch or listen to on your phone?", reward: 44 },
  { id: 12, title: "Local Services Feedback", desc: "Rate local services in your area.", reward: 45 }
];

// Allow user to switch currency via query ?currency=GBP
app.use((req, res, next) => {
  if (req.query.currency && CURRENCIES[req.query.currency.toUpperCase()]) {
    req.session.currency = req.query.currency.toUpperCase();
  }
  if (!req.session.currency) {
    req.session.currency = getSettings().currency;
  }
  res.locals.currency = req.session.currency;
  res.locals.currencies = CURRENCIES;
  res.locals.formatReward = formatReward;
  next();
});

app.get('/', (req, res) => {
  res.render('survey', { surveys: SURVEYS });
});

app.get('/survey/:id', (req, res) => {
  const survey = SURVEYS.find(s => s.id === parseInt(req.params.id));
  if (!survey) return res.redirect('/');
  res.render('survey-detail', { survey, questions: QUESTIONS });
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
  const cleanPhone = phone.split(',')[0].trim();

  const submissions = loadJson(SUBMISSIONS_FILE);
  submissions.push({
    id: Date.now(),
    phone: cleanPhone,
    network,
    status: 'pending',
    createdAt: new Date().toISOString()
  });
  saveJson(SUBMISSIONS_FILE, submissions);

  const rewards = loadJson(REWARDS_FILE);
  const latestReward = rewards.length ? rewards[rewards.length - 1] : null;

  res.render('success', { phone: cleanPhone, network, reward: latestReward });
});

// Admin
app.get('/admin', (req, res) => {
  const submissions = loadJson(SUBMISSIONS_FILE);
  const rewards = loadJson(REWARDS_FILE);
  const settings = getSettings();
  res.render('admin', { submissions, rewards, defaultCurrency: settings.currency });
});

app.post('/admin/settings', (req, res) => {
  const currency = (req.body.currency || 'USD').trim().toUpperCase();
  if (CURRENCIES[currency]) {
    saveJson(SETTINGS_FILE, { currency });
  }
  res.redirect('/admin');
});

app.post('/admin/rewards', (req, res) => {
  const { title, description, amount, rewardLink, rewardImage, instructions } = req.body;
  if (!title) return res.redirect('/admin');

  const rewards = loadJson(REWARDS_FILE);
  rewards.push({
    id: Date.now(),
    title,
    description: description || '',
    amount: amount || '',
    rewardLink: rewardLink || '',
    rewardImage: rewardImage || '',
    instructions: instructions || '',
    createdAt: new Date().toISOString()
  });
  saveJson(REWARDS_FILE, rewards);
  res.redirect('/admin');
});

app.post('/admin/rewards/delete/:id', (req, res) => {
  const id = parseInt(req.params.id);
  let rewards = loadJson(REWARDS_FILE);
  rewards = rewards.filter(r => r.id !== id);
  saveJson(REWARDS_FILE, rewards);
  res.redirect('/admin');
});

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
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

// Full world currency list with approximate rates from 1 USD
const CURRENCIES = {
  USD: { symbol: '$', rate: 1, label: 'USD ($) - United States' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR (€) - Europe' },
  GBP: { symbol: '£', rate: 0.79, label: 'GBP (£) - United Kingdom' },
  KES: { symbol: 'KES ', rate: 129, label: 'KES - Kenya' },
  UGX: { symbol: 'UGX ', rate: 3700, label: 'UGX - Uganda' },
  TZS: { symbol: 'TZS ', rate: 2600, label: 'TZS - Tanzania' },
  NGN: { symbol: '₦', rate: 1500, label: 'NGN - Nigeria' },
  GHS: { symbol: 'GH₵', rate: 15, label: 'GHS - Ghana' },
  ZAR: { symbol: 'R', rate: 18.5, label: 'ZAR - South Africa' },
  RWF: { symbol: 'FRw ', rate: 1300, label: 'RWF - Rwanda' },
  ETB: { symbol: 'Br ', rate: 57, label: 'ETB - Ethiopia' },
  ZMW: { symbol: 'ZK ', rate: 26, label: 'ZMW - Zambia' },
  MWK: { symbol: 'MK ', rate: 1730, label: 'MWK - Malawi' },
  BWP: { symbol: 'P ', rate: 13.6, label: 'BWP - Botswana' },
  NAD: { symbol: 'N$', rate: 18.5, label: 'NAD - Namibia' },
  MZN: { symbol: 'MT ', rate: 63, label: 'MZN - Mozambique' },
  AOA: { symbol: 'Kz ', rate: 830, label: 'AOA - Angola' },
  EGP: { symbol: 'E£', rate: 48, label: 'EGP - Egypt' },
  MAD: { symbol: 'DH ', rate: 10, label: 'MAD - Morocco' },
  DZD: { symbol: 'DA ', rate: 134, label: 'DZD - Algeria' },
  TND: { symbol: 'DT ', rate: 3.1, label: 'TND - Tunisia' },
  CAD: { symbol: 'C$', rate: 1.36, label: 'CAD - Canada' },
  AUD: { symbol: 'A$', rate: 1.52, label: 'AUD - Australia' },
  NZD: { symbol: 'NZ$', rate: 1.64, label: 'NZD - New Zealand' },
  JPY: { symbol: '¥', rate: 150, label: 'JPY - Japan' },
  CNY: { symbol: '¥', rate: 7.2, label: 'CNY - China' },
  INR: { symbol: '₹', rate: 83, label: 'INR - India' },
  PKR: { symbol: '₨', rate: 278, label: 'PKR - Pakistan' },
  BDT: { symbol: '৳', rate: 110, label: 'BDT - Bangladesh' },
  LKR: { symbol: 'Rs ', rate: 300, label: 'LKR - Sri Lanka' },
  AED: { symbol: 'AED ', rate: 3.67, label: 'AED - UAE' },
  SAR: { symbol: 'SAR ', rate: 3.75, label: 'SAR - Saudi Arabia' },
  QAR: { symbol: 'QAR ', rate: 3.64, label: 'QAR - Qatar' },
  KWD: { symbol: 'KD ', rate: 0.31, label: 'KWD - Kuwait' },
  BHD: { symbol: 'BD ', rate: 0.38, label: 'BHD - Bahrain' },
  OMR: { symbol: 'OMR ', rate: 0.38, label: 'OMR - Oman' },
  JOD: { symbol: 'JD ', rate: 0.71, label: 'JOD - Jordan' },
  ILS: { symbol: '₪', rate: 3.7, label: 'ILS - Israel' },
  TRY: { symbol: '₺', rate: 32, label: 'TRY - Turkey' },
  RUB: { symbol: '₽', rate: 92, label: 'RUB - Russia' },
  UAH: { symbol: '₴', rate: 41, label: 'UAH - Ukraine' },
  PLN: { symbol: 'zł', rate: 4.0, label: 'PLN - Poland' },
  CZK: { symbol: 'Kč', rate: 23, label: 'CZK - Czechia' },
  HUF: { symbol: 'Ft', rate: 360, label: 'HUF - Hungary' },
  RON: { symbol: 'lei', rate: 4.58, label: 'RON - Romania' },
  BGN: { symbol: 'лв', rate: 1.8, label: 'BGN - Bulgaria' },
  SEK: { symbol: 'kr', rate: 10.5, label: 'SEK - Sweden' },
  NOK: { symbol: 'kr', rate: 10.8, label: 'NOK - Norway' },
  DKK: { symbol: 'kr', rate: 6.9, label: 'DKK - Denmark' },
  CHF: { symbol: 'CHF ', rate: 0.88, label: 'CHF - Switzerland' },
  BRL: { symbol: 'R$', rate: 5.1, label: 'BRL - Brazil' },
  MXN: { symbol: 'MX$', rate: 17, label: 'MXN - Mexico' },
  ARS: { symbol: 'AR$', rate: 850, label: 'ARS - Argentina' },
  CLP: { symbol: 'CLP$', rate: 950, label: 'CLP - Chile' },
  COP: { symbol: 'COL$', rate: 4000, label: 'COP - Colombia' },
  PEN: { symbol: 'S/', rate: 3.7, label: 'PEN - Peru' },
  SGD: { symbol: 'S$', rate: 1.35, label: 'SGD - Singapore' },
  MYR: { symbol: 'RM', rate: 4.7, label: 'MYR - Malaysia' },
  IDR: { symbol: 'Rp', rate: 15800, label: 'IDR - Indonesia' },
  PHP: { symbol: '₱', rate: 56, label: 'PHP - Philippines' },
  THB: { symbol: '฿', rate: 36, label: 'THB - Thailand' },
  VND: { symbol: '₫', rate: 25000, label: 'VND - Vietnam' },
  KRW: { symbol: '₩', rate: 1350, label: 'KRW - South Korea' },
  HKD: { symbol: 'HK$', rate: 7.8, label: 'HKD - Hong Kong' },
  TWD: { symbol: 'NT$', rate: 32, label: 'TWD - Taiwan' }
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

function formatReward(usdAmount, currencyCode) {
  const c = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const converted = usdAmount * c.rate;
  if (currencyCode === 'USD') return `$${usdAmount}`;
  return `${c.symbol}${Math.round(converted).toLocaleString()}`;
}

const QUESTIONS = [
  { label: "1. How often do you use mobile data?", options: ["Daily", "Weekly", "Rarely"] },
  { label: "2. Is your current network reliable?", options: ["Yes", "No", "Sometimes"] },
  { label: "3. Would you recommend this service to a friend?", options: ["Yes", "No"] },
  { label: "4. How much do you spend on data per week?", options: ["Under 100", "100 - 300", "Over 300"] },
  { label: "5. Which device do you use most?", options: ["Smartphone", "Tablet", "Laptop"] },
  { label: "6. Have you experienced network downtime recently?", options: ["Yes", "No", "Not sure"] },
  { label: "7. How easy is it to top up your mobile credit?", options: ["Very Easy", "Easy", "Difficult"] }
];

// Rewards range from $11 to $25 USD
const SURVEYS = [
  { id: 1, title: "Mobile Data Usage Survey", desc: "Tell us how you use mobile data daily.", reward: 11 },
  { id: 2, title: "Network Provider Experience", desc: "Share your experience with your current network.", reward: 12 },
  { id: 3, title: "Mobile Money Usage", desc: "How often do you send or receive mobile money?", reward: 13 },
  { id: 4, title: "Daily App Usage", desc: "Which apps do you use most on your phone?", reward: 14 },
  { id: 5, title: "Customer Service Feedback", desc: "Rate customer support you recently received.", reward: 15 },
  { id: 6, title: "Internet Speed & Reliability", desc: "How reliable is your internet connection?", reward: 16 },
  { id: 7, title: "Rewards & Promotions Survey", desc: "What type of rewards do you prefer?", reward: 17 },
  { id: 8, title: "Mobile Banking Survey", desc: "How do you use mobile banking services?", reward: 18 },
  { id: 9, title: "Social Media Habits", desc: "How much time do you spend on social media?", reward: 19 },
  { id: 10, title: "Online Shopping Experience", desc: "Tell us about your online shopping habits.", reward: 20 },
  { id: 11, title: "Entertainment & Streaming", desc: "What do you watch or listen to on your phone?", reward: 23 },
  { id: 12, title: "Local Services Feedback", desc: "Rate local services in your area.", reward: 25 }
];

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
  const newId = Date.now();

  submissions.push({
    id: newId,
    phone: cleanPhone,
    network,
    status: 'pending',
    rewardLink: '',
    rewardNote: '',
    createdAt: new Date().toISOString()
  });
  saveJson(SUBMISSIONS_FILE, submissions);

  req.session.lastSubmissionId = newId;
  req.session.phone = cleanPhone;

  res.redirect('/waiting');
});

app.get('/waiting', (req, res) => {
  const phone = req.session.phone || '';
  const submissions = loadJson(SUBMISSIONS_FILE);
  const mySub = submissions.find(s => s.phone === phone && s.id === req.session.lastSubmissionId);

  if (!mySub) {
    return res.redirect('/');
  }

  res.render('waiting', { phone: mySub.phone, network: mySub.network, submission: mySub });
});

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

app.post('/admin/assign/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const { rewardLink, rewardNote } = req.body;
  const submissions = loadJson(SUBMISSIONS_FILE);
  const item = submissions.find(s => s.id === id);
  if (item) {
    item.rewardLink = rewardLink || '';
    item.rewardNote = rewardNote || '';
    saveJson(SUBMISSIONS_FILE, submissions);
  }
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

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
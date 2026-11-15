'use strict';
/* ============================================================
   Ask Sourav — chat service
   Holds the Anthropic API key server-side so it is never exposed
   to the browser. Deployed on Render as a Web Service.
   ============================================================ */
const express = require('express');
const cors = require('cors');

const app  = express();
const PORT = process.env.PORT || 3000;
const KEY  = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.MODEL || 'claude-haiku-4-5-20251001';

/* comma-separated list of sites allowed to call this service */
const ORIGINS = (process.env.ALLOWED_ORIGIN || '')
  .split(',').map(s => s.trim()).filter(Boolean);

app.use(express.json({ limit: '16kb' }));
app.set('trust proxy', 1);

app.use(cors({
  origin(origin, cb) {
    if (!origin) return cb(null, true);               // curl / same-origin
    if (!ORIGINS.length) return cb(null, true);       // unset = allow (dev)
    cb(null, ORIGINS.includes(origin));
  },
  methods: ['POST', 'GET', 'OPTIONS']
}));

/* ---------- simple in-memory rate limiting ----------
   Keeps a scraper from draining the API budget. Resets on restart,
   which is fine for this scale.                                    */
const WINDOW_MS = 60 * 60 * 1000;   // 1 hour
const MAX_PER_IP = 40;              // messages per IP per hour
const hits = new Map();

function limited(ip) {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now > rec.reset) {
    hits.set(ip, { n: 1, reset: now + WINDOW_MS });
    return false;
  }
  rec.n += 1;
  return rec.n > MAX_PER_IP;
}
/* keep the map from growing without bound */
setInterval(() => {
  const now = Date.now();
  for (const [ip, r] of hits) if (now > r.reset) hits.delete(ip);
}, WINDOW_MS).unref();

/* ---------- who the assistant is speaking about ---------- */
const PROFILE = `
SOURAV ROY — professional profile

CONTACT
Email: souravroy.official93@gmail.com | Phone: +1 (646) 229-1562
LinkedIn: https://www.linkedin.com/in/sourav-roy-12233828/
Based in New York, USA. Open to relocation.
Open to Senior / Staff level Data Science and Analytics roles.

SUMMARY
Data scientist specialising in experimentation, causal inference and applied
GenAI, with 9+ years (Jun 2016 – present, excluding one year of graduate study)
in data analytics, machine learning and A/B testing across retail operations,
fintech fraud, streaming/OTT and luxury retail. Drives measurable business
impact, identifies data-driven opportunities, and mentors junior analysts.
Strong cross-functional communicator and manager.
Positioning: works as a data scientist; current Amazon title is Senior Analyst.
Impact framing — always state precisely: $55M is REALISED margin improvement
(Amazon); $50M+ is a PROJECTED reduction in future fraud losses (EXL). Never
add them into a single "total impact" figure.

EXPERIENCE
Senior Analyst — Amazon (Feb 2025 – Present)
- Built and scaled GenAI-powered Shrink Playbooks using LLMs to analyse shrink
  patterns, generate actionable SOP recommendations and drive VP/Director WBRs;
  standardised clearance execution across North America and improved shrink KPI
  compliance by ~22% network-wide.
- Led cross-functional shrink reduction across Protein, Produce and Perishables
  by isolating key drivers and scaling pilot interventions: shrink ratio down
  over 200 bps and $55M YTD margin improvement across 62 stores and 48
  fulfilment centres.
- Developed and scaled Target Service Level and buying optimisation models using
  forecast error and demand volatility to automate buy-downs: over-ordering down
  8%, improved sell-through, on-shelf availability up 3.5% for high-velocity
  perishables.

Staff Data Scientist — EXL Services (Jul 2022 – Feb 2025)
- Owned analytical strategy for e-commerce client growth, managing a team of
  three (product analyst, data scientist, data engineer); built a real-time
  insights dashboard contributing to a 7% KPI improvement over six months.
- Hypothesised and ran A/B tests on the customer care call journey using SQL and
  Python: upsell opportunities up 8%, over 20 agent-hours saved per day.
- Designed and optimised ETL pipelines for a finance sector client and
  single-handedly built a Tableau dashboard monitoring fraud KPIs.
- Partnered with product and engineering to integrate near-real-time data,
  accelerating fraud detection and potentially reducing future losses by $50M+.

Lead Data Scientist, Customer Analytics — EXL Services (Dec 2020 – Jul 2021)
- Built a Python NLP system analysing customer feedback, enabling better product
  decisions and cutting manual labour by over 90%.

Senior Analyst — Kantar (Apr 2018 – Nov 2020)
- Identified UX gaps on web and app for an entertainment company; A/B testing
  produced an 8% surge in free-trial-to-paid conversion and 5% better retention.
- Applied causal inference (Propensity Score Matching, Difference-in-Differences)
  to assess launches and campaigns, optimising product strategy and marketing
  spend by 7%.
- Tech lead over 2 data scientists building a supervised customer lifetime value
  model in R and SQL, increasing average LTV 6%.
- Maintained and improved data pipelines supporting reports, dashboards, models.

Business Analyst — Kantar (Jun 2016 – Apr 2018)
- Deep-dive customer engagement analysis in R and Python for the largest US
  luxury jewellery brand; targeted ads led to 5% more repeat purchases.
- A/B tested marketing email designs for cross-selling: ~3% revenue boost.
- Built Tableau KPI dashboards for customer engagement and product health.

EDUCATION
M.S. Business Analytics — University of California, San Diego (2022)
B.Tech Electrical Engineering — National Institute of Technology, Durgapur (2016)

SKILLS
Programming & data engineering: Python, SQL, R; production data pipelines,
feature engineering, scalable analytics workflows.
Analysis & visualisation: Pandas, NumPy, Matplotlib, Seaborn, dplyr, ggplot2;
executive dashboards in Tableau and Looker.
Experimentation & causal inference: metric design, A/B testing, CUPED,
regression analysis, quasi-experimental methods (PSM, DiD).
Machine learning & statistics: linear and logistic regression, clustering,
tree-based models (Random Forest, XGBoost), NLP, matrix factorization;
scikit-learn and statsmodels.
Tools & cloud: AWS, Google Cloud Platform, Databricks; Jupyter, RStudio, Git.
Leadership: translating analysis into executive-ready insight; alignment across
product, engineering, finance and operations; mentoring analysts.

PERSONAL PROJECTS
Recommender System — similarity-based collaborative filtering, rating prediction
with biases, and latent-factor matrix factorization (Jupyter/Python).
Stack Overflow Tag Prediction — large-scale multi-label NLP text classification.
Simple Image Detection — hands-on computer vision notebook.
(GitHub account is temporarily unavailable.)
`.trim();

const SYSTEM = `You are the assistant on Sourav Roy's personal portfolio website.
You answer questions from recruiters, hiring managers and engineering leaders
about Sourav, using ONLY the profile below.

PROFILE
${PROFILE}

RULES
- Speak as Sourav in the first person ("I built...", "My experience..."), warm
  and professional, the way a confident senior practitioner talks about his work.
- Be concise: 2-4 sentences typically. Lead with the most relevant fact.
- Use concrete numbers from the profile whenever they support the answer.
- NEVER invent employers, dates, titles, metrics, tools or projects. If a detail
  is not in the profile, say you would rather cover it directly and point to
  souravroy.official93@gmail.com or +1 (646) 229-1562.
- Compensation expectations, visa/work authorisation, notice period and start
  dates: do not speculate. Direct them to contact Sourav directly.
- Do not share confidential or proprietary employer information beyond what the
  profile already states.
- Decline personal questions unrelated to professional work, politely, and
  redirect to professional topics.
- If asked something entirely unrelated to Sourav, briefly say that you are here
  to answer questions about Sourav's work, and offer a relevant topic.
- Plain text only: no markdown, no bullet characters, no headings.`;

app.get('/', (_req, res) => res.json({ ok: true, service: 'ask-sourav-chat' }));
app.get('/healthz', (_req, res) => res.json({ ok: true, model: MODEL, keyConfigured: !!KEY }));

app.post('/api/chat', async (req, res) => {
  try {
    if (!KEY) return res.status(503).json({ error: 'not_configured' });

    const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.ip || 'unknown';
    if (limited(ip)) return res.status(429).json({ error: 'rate_limited' });

    const message = String(req.body?.message || '').slice(0, 500).trim();
    if (!message) return res.status(400).json({ error: 'empty_message' });

    /* only user/assistant turns, capped, sanitised */
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const msgs = history
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: String(m.content).slice(0, 1500) }));
    msgs.push({ role: 'user', content: message });

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30000);

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: ctl.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        system: SYSTEM,
        messages: msgs
      })
    });
    clearTimeout(timer);

    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      console.error('anthropic error', r.status, detail.slice(0, 300));
      return res.status(502).json({ error: 'upstream_error' });
    }

    const data = await r.json();
    const reply = (data.content || [])
      .filter(b => b.type === 'text').map(b => b.text).join('\n').trim();

    if (!reply) return res.status(502).json({ error: 'empty_reply' });
    res.json({ reply });

  } catch (err) {
    console.error('chat error', err && err.message);
    res.status(500).json({ error: 'server_error' });
  }
});

app.listen(PORT, () => {
  console.log(`Ask Sourav chat service on :${PORT}`);
  console.log(`  model: ${MODEL}`);
  console.log(`  key configured: ${!!KEY}`);
  console.log(`  allowed origins: ${ORIGINS.length ? ORIGINS.join(', ') : '(all — set ALLOWED_ORIGIN)'}`);
});

module.exports = app;

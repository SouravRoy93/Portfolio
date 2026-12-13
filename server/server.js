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
Email: emailsouravroy93@gmail.com | Phone: +1 (646) 229-1562
LinkedIn: https://www.linkedin.com/in/sourav-roy-12233828/
Based in New York, USA. Open to relocation.
Open to Senior / Staff Product Data Science roles (including experimentation and applied-AI work).

SUMMARY
Product data scientist specialising in experimentation, causal inference and applied
GenAI, with 9+ years (Jun 2016 – present, excluding one year of graduate study)
in data analytics, machine learning and A/B testing across retail operations,
fintech fraud, streaming/OTT and luxury retail. Drives measurable business
impact, identifies data-driven opportunities, and mentors junior analysts.
Strong cross-functional communicator and manager.
Positioning: works as a data scientist; current Amazon title is Senior Analyst
(Data Science, Inventory Optimization & GenAI).
Impact framing — always state each figure precisely and never sum them into a
single "total impact" number:
  * $17M = REALISED margin improvement in 2025 from perishables optimization.
  * ~$32M = misattributed liquidation CORRECTED by the days-on-hand model.
  * ~$25M = liquidation-reduction OPPORTUNITIES SURFACED by the LLM agent.
  * $50M+ = POTENTIAL future fraud-loss reduction the EXL work supports (not
    realised savings).
The LLM agent and the GenAI Shrink Playbooks are two different pieces of work.
Confidentiality: never name Amazon-internal tools, models, teams or org
rankings. Describe the agent only as an LLM-based analytics agent with a
knowledge base and tool-calling skills.

EXPERIENCE
Senior Analyst (Data Science, Inventory Optimization & GenAI) — Amazon (Feb 2025 – Present)
- Developed service-level and buy-down optimization models for perishables,
  setting order quantities from forecast error and demand volatility; partnered
  cross-functionally to deploy them, cutting liquidation 150+ bps and
  over-ordering 6% for $17M in 2025 margin improvement.
- Designed and coded a days-on-hand decomposition model that attributes excess
  inventory to buying, forecast, sales and liquidation drivers; standardized
  root-cause and expiration rules, correcting ~$32M in misattributed
  liquidation and setting 2026 category inventory targets.
- Built an LLM-based analytics agent (knowledge base plus tool-calling skills)
  that automates inventory-health analysis, validation and executive
  reporting; scaled to 1,000+ queries from 35+ users, cut reporting effort
  ~60%, and surfaced ~$25M in liquidation-reduction opportunities.
- Built GenAI Shrink Playbooks using LLMs to analyse shrink patterns and
  generate SOP recommendations for VP/Director weekly reviews; improved
  shrink-KPI compliance by ~22%.

Lead Data Scientist — EXL Services (Jul 2022 – Feb 2025)
- Led a three-person team across product analytics, data science and data
  engineering; developed an e-commerce growth strategy and real-time dashboard
  that contributed to 7% customer-base growth over six months.
- Designed and conducted A/B tests of customer-care call journeys using SQL and
  Python, increasing upsell opportunities by 8% and saving call-centre agents
  more than 20 hours per day.
- Built ETL pipelines and a Tableau fraud dashboard for a financial-services
  client; partnered with product and engineering to integrate near-real-time
  data, accelerate detection and support potential future loss reductions
  exceeding $50M.

Senior Data Scientist — EXL Services (Dec 2020 – Jul 2021)
- Developed a Python NLP system to analyse customer feedback, reducing manual
  effort by over 90% and informing product decisions from unstructured data.

Senior Data Scientist — Kantar (Apr 2018 – Nov 2020)
- Identified website and app experience gaps and ran A/B tests for an
  entertainment client, increasing free-trial-to-paid conversion by 8% and
  subscriber retention by 5%.
- Applied propensity score matching and difference-in-differences to measure
  product-launch and campaign impact, improving marketing return by 7%.
- Technical lead for two data scientists building a supervised customer
  lifetime value model in R and SQL, increasing average customer LTV by 6%.

Data Scientist — Kantar (Jun 2016 – Apr 2018)
- Analysed customer engagement in R and Python for a US luxury jewelry brand,
  informing targeted advertising that increased repeat purchases by 5%; built
  Tableau dashboards to track engagement and product health.
- Designed and implemented A/B tests of cross-selling email designs,
  increasing revenue by approximately 3%.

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
GitHub: https://github.com/SouravRoy93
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
  emailsouravroy93@gmail.com or +1 (646) 229-1562.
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

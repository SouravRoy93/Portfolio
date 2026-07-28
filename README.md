# Sourav Roy — Portfolio

A five-chapter interactive portfolio with an "Ask about Sourav" chat assistant.

```
public/                 the website (static — this is what visitors load)
  index.html            the whole portfolio, self-contained
  Profile_pic.jpg
  Sourav-Roy-Resume.pdf
server/                 the chat service (holds the API key)
  server.js
  package.json
render.yaml             Render blueprint — deploys both services
```

## How the chat works

It's a **hybrid**, which keeps it fast and cheap:

1. A **knowledge base built into the page** answers the common questions —
   experience, skills, impact, projects, availability, contact — instantly,
   with no server call and no cost. These answers are curated, so they can
   never be wrong.
2. Anything open-ended is forwarded to the **chat service**, which calls the
   Anthropic API with your key held safely server-side.

If the chat service isn't configured or is asleep, the page silently falls back
to the knowledge base. **The site never breaks because of the chat.**

---

## Deploying on Render

### Step 1 — Push this folder to GitHub or GitLab

```bash
cd site
git init
git add .
git commit -m "Portfolio with Ask Sourav chat"
git branch -M main
git remote add origin <your-repo-url>
git push -u origin main
```

### Step 2 — Create the services on Render

**Option A — Blueprint (both at once)**

1. Render Dashboard → **New +** → **Blueprint**
2. Connect the repo. Render reads `render.yaml` and proposes two services.
3. When prompted, set:
   - `ANTHROPIC_API_KEY` — your key from console.anthropic.com
   - `ALLOWED_ORIGIN` — leave blank for now, fill in after step 3
4. **Apply**.

**Option B — Manually (if you prefer clicking)**

*Static site:* New + → Static Site → pick the repo →
Publish directory `public` → Create.

*Chat service:* New + → Web Service → same repo →
Root directory `server`, Build `npm install`, Start `node server.js`,
Instance type Free → add the env vars above → Create.

### Step 3 — Connect the two

After both deploy you'll have URLs like:

- Site: `https://sourav-portfolio.onrender.com`
- Chat: `https://sourav-portfolio-chat.onrender.com`

Do two things:

1. In the **chat service** → Environment → set
   `ALLOWED_ORIGIN` to your site URL (e.g. `https://sourav-portfolio.onrender.com`).
   This stops other websites using your API budget.

2. In **`public/index.html`**, find this line near the bottom (search `CHAT_API`):

   ```js
   const CHAT_API = '';
   ```

   Set it to your chat URL plus `/api/chat`:

   ```js
   const CHAT_API = 'https://sourav-portfolio-chat.onrender.com/api/chat';
   ```

   Commit and push — Render redeploys automatically.

That's it.

---

## Good to know

**Free tier sleeps.** The free chat service spins down after ~15 minutes idle,
so the first question after a quiet spell can take 30–60 seconds. The portfolio
itself is a static site and is *never* affected — it always loads instantly, and
knowledge-base answers stay instant too. Upgrade the chat service to Starter
(~$7/month) if you want it always warm.

**Costs.** Static site: free. Chat service: free (or $7/mo). Anthropic API:
pay-per-use — pennies at portfolio traffic levels. The default model is
`claude-haiku-4-5-20251001` (fast and cheap); switch the `MODEL` env var to
`claude-sonnet-5` if you want richer answers at higher cost.

**Abuse protection.** The service limits each IP to 40 messages/hour, caps
message length at 500 characters, and only accepts requests from
`ALLOWED_ORIGIN`.

**Custom domain.** Render → your static site → Settings → Custom Domains.
Remember to add the new domain to `ALLOWED_ORIGIN` too.

**Health check.** `https://<chat-service>/healthz` returns whether the key is
configured and which model is in use — useful for debugging.

---

## Editing content

- **Chat answers** — the `KB` array in `index.html` (search `const KB=[`).
  Each entry has `k` (trigger phrases) and `a` (the answer, HTML allowed).
- **What the LLM knows** — the `PROFILE` string in `server/server.js`. Keep it
  in sync with your résumé; the model is instructed never to go beyond it.
- **Suggested questions** — the `CHIPS` array in `index.html`.
- **Résumé** — replace `public/Sourav-Roy-Resume.pdf` (keep the filename).

## Running locally

```bash
cd server
npm install
ANTHROPIC_API_KEY=sk-ant-... node server.js      # chat on :3000

cd ../public
python3 -m http.server 8080                       # site on :8080
```

Set `CHAT_API` to `http://localhost:3000/api/chat` while testing locally.

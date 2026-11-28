# GS • Relation | Strategic Communications & PR

Official web platform for **GS • Relation** — Strategic Communications, Reputation Advisory, Media Relations, Newsroom, Client Portal, and Executive Admin Command Center.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Recharts
- **Backend (Full-Stack Mode):** Node.js, Express, TypeScript (`server.ts`), Google Gemini API (`@google/genai`)

---

## Local Development

```bash
npm install
npm run dev
```

The app runs at `http://localhost:3000`.

### Environment Variables

Copy `.env.example` to `.env` when running the full-stack Node server:

```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"
```

---

## Upload to GitHub & Go Live

### 1. Push Code to GitHub

```bash
git init
git add .
git commit -m "Initial commit: GSRelation website"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

### 2. Option A — Free Static Live Hosting via GitHub Pages (Automatic)

This repository includes `.github/workflows/deploy.yml`, which automatically builds and deploys the frontend whenever you push to the `main` branch.

1. Open your repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Wait ~1–2 minutes for the **Deploy to GitHub Pages** workflow under the **Actions** tab to finish.
5. Note on custom domain: `public/CNAME` is set to `gsrelation.com`.
   - If you are hosting on `gsrelation.com`, point your domain DNS records to GitHub Pages.
   - If you want to preview on the default `https://<YOUR_USERNAME>.github.io/<YOUR_REPO>/` URL instead, remove `public/CNAME` before pushing.

### 3. Option B — Full-Stack Live Hosting (Frontend + Express API + AI Features)

To run the Express backend (`server.ts`) and Gemini AI endpoints in production (e.g., on **Render**, **Railway**, or a VPS):

- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Environment Variable:** `NODE_ENV=production`, `GEMINI_API_KEY=<your-key>`

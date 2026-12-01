# GS • Relation | Strategic Communications & PR

Official web platform for **GS • Relation** — Strategic Communications, Reputation Advisory, Media Relations, Newsroom, Client Portal, and Executive Admin Command Center.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Recharts
- **Cloud Database & Auth:** Firebase Firestore & Firebase Authentication (Google Sign-In for Executive Admin)
- **Full-Stack Option (Node.js):** Express & TypeScript (`server.ts`)

---

## Local Development

```bash
npm install
npm run dev
```

The app runs at `http://localhost:3000`.

### Environment Variables

Copy `.env.example` to `.env` if running the optional Express server (`server.ts`) with Gemini AI features:

```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"
```

---

## Upload to GitHub & Go Live on GitHub Pages

### 1. Push Code to GitHub

```bash
git init
git add .
git commit -m "Initial commit: GSRelation website"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

### 2. Enable GitHub Pages

This repository includes `.github/workflows/deploy.yml`, which automatically verifies TypeScript and deploys `./dist` whenever you push to `main` (or `master`):

1. Open your repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Wait ~1–2 minutes for **Deploy to GitHub Pages** under the **Actions** tab to finish — your site will be live at `https://<YOUR_USERNAME>.github.io/<YOUR_REPO>/`.
5. *(Optional)* To use a custom domain (e.g., `gsrelation.com`), configure it in **Settings → Pages → Custom domain** after pointing your DNS records to GitHub Pages.

### 3. Enable Google Admin Sign-In on Your Live Domain

If you sign into the Executive Admin Center on your live `github.io` URL:

1. Open the **Firebase Console** → **Authentication** → **Settings** → **Authorized domains**.
2. Add `<YOUR_USERNAME>.github.io` (or your custom domain).

---

## Optional Full-Stack Hosting (Node + Express)

If deploying the Node backend (`server.ts`) on Render, Railway, or a VPS:

- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Environment Variables:** `NODE_ENV=production`, `GEMINI_API_KEY=<your-key>`

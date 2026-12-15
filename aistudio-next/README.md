# L2 Online Mail Draft Creator — AI Studio version

This is the new full-stack React draft editor exported from Google AI Studio and adapted for the L2 Online Mail Draft Creator. The customer details and editable draft panels remain, the numbered panel badges are removed, and the L2 logo menu opens Mail, Assistant, or Query Corrector. Mail is the first screen.

## AI features

- **Create draft** calls the server-side `/api/analyze` route for a subject, cleaned query, and optional TallyPrime steps.
- **Correct spelling & grammar** and **Query Corrector** call `/api/spellcheck`.
- The Gemini API key is read only by `src/server/gemini.ts`. Never put a real key in browser code, GitHub, or `.env.example`.
- When you use an AI feature, submitted text is sent to this app's server and then to Google Gemini. The app server does not store drafts in a database or log submitted text.

## Local development

1. Copy `.env.example` to `.env`.
2. Put the Gemini key in `.env` only on a private development machine.
3. Run `npm install`, then `npm run dev`.
4. Open `http://localhost:3000`.

Never commit `.env`; the included `.gitignore` excludes it.

## Deploying this version

This is a full-stack Node.js app. The frontend and Gemini API routes need to run together on a server such as Google Cloud Run. GitHub Pages can publish the built frontend files but cannot run the Express API server, so a GitHub Pages URL alone cannot provide the AI features.

For a Cloud Run source deployment, use this folder as the service source. Build with `npm install && npm run build`, and start with `NODE_ENV=production npm start`. Set `APP_URL` to the deployed HTTPS URL. Store `GEMINI_API_KEY` in Google Secret Manager and attach it to the service at runtime; never commit it. Cloud Run supplies `PORT`.

AI Studio can keep the Gemini key in its server-side Secrets panel when deploying from AI Studio. If you deploy this GitHub copy yourself, configure the server secret in the hosting service. The Gemini API and hosting service may have usage charges; check their current plans before enabling public use.

## API routes

- `GET /api/health`
- `POST /api/analyze`
- `POST /api/spellcheck`

The server validates payload sizes, rate limits requests, restricts production origins, and does not log customer text.

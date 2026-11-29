# Star Industrial Academy

Responsive single-page React landing page for Star Manufacturing Unit India. Built with Vite, React functional components, CSS Modules, and the supplied local registration receiver.

## Requirements

- Node.js 18+
- Python 3 for the optional local registration receiver
- Microsoft Edge for the repeatable browser checks

## Getting started

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Use `localhost` rather than `127.0.0.1` because the supplied receiver allows only the `http://localhost:5173` CORS origin.

Start the receiver in another terminal:

```bash
python tools/local-registration-api/server.py
```

Health check:

```bash
curl http://127.0.0.1:8765/health
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the production site into `dist/` |
| `npm run preview` | Preview the production build at `http://localhost:4173` |
| `npm run build:offline` | Regenerate the self-contained client `index.html` in the parent folder |
| `npm run test:browser` | Run served-site checks in headless Edge |
| `npm run test:offline` | Rebuild and run offline-file checks in headless Edge |

## Structure

```text
src/
├── App.jsx                  Page composition and skip link
├── main.jsx                 React entry point
├── components/              Section components
├── data/content.js          Approved copy and program data
├── styles/                  Global tokens, shared primitives, CSS Modules
└── utils/registration.js    Validation and submission safety checks

scripts/build-offline.mjs    Inlines CSS, JS, and assets into ../index.html
tests/                       Playwright Core browser checks
tools/local-registration-api/ Supplied localhost-only receiver
```

## Design notes

- Mobile-first CSS with breakpoints at 768px and 1024px
- Shared layout primitives live in `src/styles/shared.module.css`
- No external fonts, icon libraries, or third-party assets
- Semantic landmarks, visible focus styles, reduced-motion support, and keyboard-accessible navigation/FAQ

## Registration privacy

The form submits only when all of these are true:

1. The browser is on `localhost`, `127.0.0.1`, or `[::1]`.
2. The app is in Vite development mode or `VITE_REGISTRATION_MODE=local` is explicitly set.
3. The configured endpoint hostname is also a loopback address.

Production builds, hosted previews, and the self-contained offline file use local-only confirmation mode. They make no registration request and keep entered details in the browser session only.

See `.env.example` for optional configuration.

## Deployment

Build with `npm run build` and deploy `dist/` as a static site. On Vercel:

- Root directory: repository root
- Build command: `npm run build`
- Output directory: `dist`

Do not set `VITE_REGISTRATION_MODE=local` in a hosted environment.

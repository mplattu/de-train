# DE-train

DE-train is a web-based training application for au pairs practising an au pair interview.

The application
* presents random questions which could be presented by an au pair employer (the family) in German
  language
* show these questions as text
* read them aloud using browsers' standard TTS functionality (in German)
* allow user (the trainee) to answer these questions


## Development

Requires Node.js 20+.

```sh
npm install
npm run dev       # start dev server
npm run build     # type-check and build static files into dist/
npm run preview   # serve the production build
```

The app is fully static (Vite + TypeScript, no framework). Saved answers and settings are
stored in the browser's LocalStorage. Text-to-speech uses the Web Speech API; answer dictation
is offered in browsers that support speech recognition (Chrome, Edge, Safari).
Questions live in `src/questions.ts`.

## Deployment

Every push to `main` builds the app and publishes `dist/` to GitHub Pages via
`.github/workflows/deploy.yml`. In the repository settings, set
**Pages → Build and deployment → Source** to **GitHub Actions**.

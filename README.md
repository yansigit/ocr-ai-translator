# Kimchigoose AI Translator

Chrome extension built with WXT, React, and TypeScript. It lets you select a region on a page, capture the visible area, crop it in an offscreen document, run OCR plus translation through an OpenAI-compatible vision model, and review the result in a side panel.

## Features

- Region selection overlay with keyboard shortcut support
- Screenshot capture and offscreen crop pipeline for MV3
- OpenAI-compatible OCR plus translation flow via Vercel AI SDK
- Tesseract.js offline OCR fallback when the API fails
- Side panel UI for current result, history, and settings
- Local storage for settings and translation history

## Stack

- WXT 0.20
- React 19
- TypeScript
- Tailwind CSS v4
- Vercel AI SDK
- Tesseract.js

## Commands

```bash
pnpm install
pnpm dev
pnpm build
pnpm check
pnpm lint
pnpm test:run
```

## Configuration

Set an API key in the extension settings UI after loading the build, or use [.env.example](/Volumes/PortableSSD/Projects/ocr-ai-translator/.env.example) as a reference for provider defaults during development.

The default provider preset targets OpenRouter with `google/gemini-2.0-flash-001`. Any OpenAI-compatible base URL can be configured in the settings tab.

## Release Pipeline

GitHub Actions currently does the following:

- Push to `main`: runs CI, deploys to staging, runs live staging integration tests, then deploys to production only if staging tests pass.
- Push tag `v*`: builds environment-specific Chrome and Firefox extension zip files and uploads them to GitHub Releases.

Release assets are split by backend environment:

- `prod` build: points to the production backend and is the only build that can later be published to the Chrome Web Store.
- `staging` build: points to the staging backend and is published to GitHub Releases only for testing.

Chrome Web Store publishing is wired for the production Chrome build only, and it is disabled by default.

### Current GitHub Actions config

- Repository variable: `CWS_PUBLISH_ENABLED=false`
- Environment: `chrome-web-store-production`
- Placeholder secrets added to the production CWS environment:
	- `CWS_EXTENSION_ID`
	- `CWS_CLIENT_ID`
	- `CWS_CLIENT_SECRET`
	- `CWS_REFRESH_TOKEN`

With the current setup, release tags publish four artifacts to GitHub Releases:

- production Chrome
- staging Chrome
- production Firefox
- staging Firefox

The staging artifacts are GitHub-only. The production Chrome artifact is the only one eligible for future CWS publishing, and that job is skipped safely until enabled.

### Enable Chrome Web Store publishing later

1. Replace the placeholder values in `chrome-web-store-production` with real credentials.
2. Set `CWS_PUBLISH_ENABLED` to `true`.
3. Optionally add required reviewers to `chrome-web-store-production` so public publishing needs approval.

The required credentials come from the Chrome Web Store Publish API OAuth setup:

- `CWS_EXTENSION_ID`: Chrome Web Store item ID
- `CWS_CLIENT_ID`: Google OAuth client ID
- `CWS_CLIENT_SECRET`: Google OAuth client secret
- `CWS_REFRESH_TOKEN`: OAuth refresh token with Chrome Web Store scope

## Project Structure

- [src/entrypoints/background/index.ts](/Volumes/PortableSSD/Projects/ocr-ai-translator/src/entrypoints/background/index.ts) orchestrates commands, capture, translation, and side panel handlers.
- [src/entrypoints/content/index.ts](/Volumes/PortableSSD/Projects/ocr-ai-translator/src/entrypoints/content/index.ts) injects the selection overlay into pages.
- [src/entrypoints/offscreen/main.ts](/Volumes/PortableSSD/Projects/ocr-ai-translator/src/entrypoints/offscreen/main.ts) performs image cropping in a DOM-capable context.
- [src/entrypoints/sidepanel/App.tsx](/Volumes/PortableSSD/Projects/ocr-ai-translator/src/entrypoints/sidepanel/App.tsx) renders the extension UI.

## Testing

The test suite covers storage behavior and key UI components. Run `pnpm test:run` before packaging the extension.
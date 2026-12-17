# Entry Refinement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One post-login loading moment, clean entry, in-game help and flag-based language selection.
**Architecture:** Keep silent preload and scoped resource barriers, but gate game screens only after start/authentication. Share AboutContent between public AboutPage and an in-game screen; replace the shared LanguageSelector with accessible flag buttons.
**Tech Stack:** Existing React/TypeScript/Vite/CSS/Vitest, no new dependencies.
**Spec:** `docs/superpowers/specs/2026-12-17-entry-refinement-design.md`

## Global Constraints
- No backend changes or new dependencies; preserve scoped retries and session-expiration handling.
- No asset loading bar before authentication, and no second start click after loading.
- Preserve public /sobre/ rendering/hydration and automatic language detection until explicit selection.

## Review Focus
- Deferred assets before login must not block login; post-login must await assets AND account images (Task 1 App tests).
- Restored sessions must enter loading on start and proceed directly to menu (Task 1 App tests).
- Asset retry and expired sessions must stay functional (Task 1 App tests).
- Flags must persist explicit language and track automatic detection/storage changes (Task 2 i18n tests).
- Internal help must return without navigation or losing the player; public SSR must hydrate cleanly (Task 3 App/About tests).

### Task 1: Single loading moment
**Files:** `frontend/src/App.tsx`, `frontend/src/App.test.tsx`, `frontend/src/components/TitleScreen.tsx`, `frontend/src/components/GameIntroduction.tsx`, `frontend/src/styles/app.css`.
**Interfaces:** Existing `useStartupLoading` returns readiness/error/retry; use it silently on title/auth. Show progress only for authenticated requested screens. `TitleScreen` drops GameIntroduction.
- [ ] Rewrite delayed-resource tests to assert login is available before assets complete, then one bar and direct menu entry.
- [ ] Run `npm test -- frontend/src/App.test.tsx`; observe failures for old double-loading behavior.
- [ ] Implement gates, retry, clean title and remove unused introduction component/styles.
- [ ] Run focused App and API tests; expect pass.

### Task 2: Flag language controls
**Files:** `frontend/src/i18n/LanguageSelector.tsx`, `frontend/src/i18n/language.css`, `frontend/src/i18n/i18n.test.tsx`, `frontend/src/assets.ts`, SVGs in `frontend/public/media/images/`, and tests formerly selecting options.
**Interfaces:** Preserve `LanguageSelector({details?: boolean})` and LanguageProvider. Buttons named Português/English with `aria-pressed`, local flags and keyboard activation.
- [ ] Change language-selection tests to click flags, assert active state/persistence/automatic mode and run to see failure.
- [ ] Add local SVGs, register assets and implement controls using existing locale/setPreference.
- [ ] Run i18n, About, App and Battle tests; expect pass after adapting interactions.

### Task 3: Internal About / How to play
**Files:** `frontend/src/components/AboutPage.tsx`, `frontend/src/components/GameHelp.tsx`, `frontend/src/styles/about-content.css`, `frontend/src/styles/about.css`, `frontend/src/main.tsx`, `frontend/src/about-main.tsx`, `frontend/src/features/menu/MainMenu.tsx`, `frontend/src/App.tsx`, translations and App/About tests.
**Interfaces:** Export `AboutContent({onReturn?: () => void})` for shared article content; internal callbacks replace links to the game root. Add `onOpenHelp: () => void` to MainMenu, `help` to GameScreen.
- [ ] Add an App test opening help and returning with the same user/background and no location navigation; run and observe missing menu item.
- [ ] Extract shared scoped article, add GameHelp and wire menu navigation; preserve public page and SSR.
- [ ] Run focused tests, typecheck and production web build; expect pass.

### Task 4: Verify and publish
- [ ] Browser-check initial/login/loading/menu/help/flags, keyboard, narrow viewport and errors/retry.
- [ ] Request final independent read-only review; fix important findings with regression tests.
- [ ] Run `npm test`, `npm run typecheck`, `npm run build:web`.
- [ ] Inspect status/diff/log; commit intended changes and push `github HEAD:develop` as approved.

## Execution record
- Approved inline refinement and publication on develop; clean initial tree at d5f7028.
- Interfaces: shared TitleScreen and LanguageSelector remain compatible with public prerender; AboutContent must not import CSS directly because the SEO Vite config imports it in Node.
- Tasks 1–3 complete: delayed startup, clean title, direct post-login menu, flags/keyboard/persistence and internal help tests passed after observed failures of the prior behavior.
- Final independent review: updated obsolete initial-HTML SEO assertions; treated internal links back to the production root as a functional navigation issue and removed those links only in internal mode. Internal-root-link regression observed failing, then passing. Public navigation preserved.
- Shared article styles are scoped to `.about-content`; the help toolbar keeps flag controls at intrinsic width. No new dependencies.
- Verification: `npm test` passed 44 files / 516 tests; final typecheck, production web build and production-HTML SEO tests passed.
- Browser QA with local API fixtures and real media: no progress on title or login while audio remains pending; one continuous loading stage after login; account images and audio awaited; simulated audio failure recovered on first retry directly to menu; internal help and language switching preserved session and URL. Public /sobre/ loaded with no API calls, both SVG flags decoded and no horizontal overflow at 390px. Existing mobile access notice preserved.
- Desktop screenshots of title and help inspected. Axe scans reported zero confirmed WCAG A/AA violations; gradient-button contrast and existing app-version labeling remained tool manual-review items.

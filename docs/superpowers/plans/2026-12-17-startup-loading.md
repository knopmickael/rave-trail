# Startup Loading Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gate game entry on completed assets and dependencies, with real progress and retry.

**Architecture:** Extend the existing bounded asset queue with completion promises, progress and shared Blob sources. Coordinate static startup and account data in a focused React hook; reuse TitleScreen as the loading/error boundary.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, existing CSS.

**Spec:** `docs/superpowers/specs/2026-12-17-startup-loading-design.md`

## Global Constraints
- No new dependencies or backend changes.
- Preserve Portuguese/English, existing visual style and reduced-motion preference.
- Reuse successful downloads; block entry on failure and permit retry.

## Review Focus
- Partial downloads must not count as ready: deferred Blob/decode tests in Task 1.
- Retrying must reuse successes and include newly discovered images: queue tests in Task 1.
- Restored sessions and fresh login must both await account data: App tests in Task 2.
- Late responses after account change/unmount must not open another account: App lifecycle tests in Task 2.
- Reduced motion and autoplay must preserve the static fallback: SkyBackground tests in Task 2.

### Task 1: Awaitable asset cache
**Files:** `frontend/src/asset-preloader.ts`, `frontend/src/asset-preloader.test.tsx`.
**Interfaces:** Keep `preloadDataAssets(data: unknown): void`; add `waitForAssets(data?: unknown): Promise<void>`, `preloadMediaAsset(src: string): Promise<string>`, `getAssetSource(src: string): string`, progress subscription; `preloadGameAssets(): Promise<void>`.
- [ ] Add tests for deferred image decode, complete media body, shared requests, bounded queue and retry.
- [ ] Run `npm test -- frontend/src/asset-preloader.test.tsx`; confirm new assertions fail.
- [ ] Implement tracked queue, timeout, progress and Blob source cache.
- [ ] Rerun the asset tests; expect all passing.

### Task 2: Gate entry and consume prepared resources
**Files:** `frontend/src/useStartupLoading.ts`, `frontend/src/App.tsx`, `frontend/src/App.test.tsx`, `frontend/src/api.test.tsx`, `frontend/src/components/TitleScreen.tsx`, `frontend/src/components/SkyBackground.tsx`, `frontend/src/components/SkyBackground.test.tsx`, `frontend/src/audio/useGameAudio.ts`, `frontend/src/features/battle/BattleScreen.tsx`, `frontend/src/i18n/messages.ts`, `frontend/src/styles/app.css`.
**Interfaces:** Consume Task 1 cache. Hook accepts account identity, data loader and module loader; returns readiness, phase, progress, error and retry. Account responses are ignored after cleanup. Gate menu and automatic multiplayer resume until ready.
- [ ] Add delayed startup/account tests and error/retry assertions; run and observe missing loading gate.
- [ ] Implement hook, accessible progress/retry UI and translated copy; use prepared Blob sources in sky/audio/battle.
- [ ] Adjust old tests that explicitly expected entry before account data completion.
- [ ] Run focused frontend tests, `npm run typecheck`, `npm run build:web`; expect pass.

### Task 3: Verify and publish
- [ ] Exercise loading, success, failure/retry and desktop/mobile behavior in browser.
- [ ] Review full diff and run `npm test`; fix concrete regressions.
- [ ] Inspect git status, diff and recent log; stage only intended files.
- [ ] Commit following repository style and push `HEAD:develop` to `github` as requested.

## Execution record
- Approved inline implementation, validation and publication in the conversation.
- Existing workspace is clean on `develop`, tracking `github/develop`; use this explicitly requested branch.
- Pre-flight: Task 2 consumes Task 1 promises, progress and cached sources; no conflicting interfaces.
- Tasks 1–2 complete: new completion/gating tests observed failing before implementation, then passing.
- Final independent review identified campaign-image retry, stale-session discovery, same-account reauthentication and static/account retry race. Fixed all four; regression tests in `startup-assets.test.tsx` and `useStartupLoading.test.tsx` observed failing then passing.
- Readiness barriers now use their own static/account resource sets. Session generation guards prevent obsolete API responses from discovering images. Ending a session clears account readiness.
- Verification: `npm test` passed 44 files / 514 tests; `npm run typecheck` and `npm run build:web` passed.
- Browser verification: desktop 1440×1000, delayed account catalog, 140 real media requests, complete Blob sky source playing at readyState 4, keyboard entry into menu, injected audio failure and recovery on first retry, reduced-motion fallback, existing 390px desktop-access notice. API fixtures used locally; no production account changed.
- Accessibility: loading-state axe WCAG A/AA scan reported zero confirmed violations; manual-review items for existing background-dependent contrast and app-version labeling were reported by the tool.

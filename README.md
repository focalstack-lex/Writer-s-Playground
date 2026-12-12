# Lantern

Cozy pixel writing environment for aspiring creatives. Local-first, calm by default, and built to stay private on your device.

## Quick start

```bash
npm install
npm run dev
```

## Verification commands

```bash
npm run typecheck       # TypeScript strict check
npm run lint            # ESLint plus Lantern invariant rules
npm test                # Vitest unit and integration suite
npm run map:code:check  # Confirm docs/CODE_MAP.md matches source
npm run build           # Production bundle
npm run verify:ui       # Playwright UI drive with screenshots in reports/ui-verification/
npm run verify:all      # Run every check in order
```

## Project map

- Design spec: `docs/superpowers/specs/2026-12-12-lantern-design.md`
- Scene art pipeline prompt: `docs/prompts/scene-creation-prompt.md`
- Codebase map: `docs/CODE_MAP.md`
- UI surface map: `docs/FEATURE_MAP.md`
- Development journal: `JOURNAL.md`

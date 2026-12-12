# Lantern Feature and UI Surface Map

Keep this map current whenever a UI surface, route, drawer, or keyboard shortcut is added or changed. When the map and the code disagree, the code wins and this file is updated in the same change.

## Mapped UI Surfaces (M0 baseline)

| Surface | Component | Stable handle (`data-testid` / selector) | Verified by `verify:ui` |
|---|---|---|---|
| Application shell | `src/app/App.tsx` | `[data-testid="lantern-shell"]` | Yes |
| Top bar | `src/app/App.tsx` | `[data-testid="lantern-topbar"]` | Yes |
| Writing panel | `src/app/App.tsx` | `[data-testid="writing-panel"]` | Yes |
| Editor input | `src/app/App.tsx` | `[data-testid="editor-surface"]` | Yes |
| Word count footer | `src/app/App.tsx` | `[data-testid="word-count"]` | Yes |
| Scene selector | `src/app/App.tsx` | `[data-testid="scene-select"]` | Yes |
| Theme toggle (Night / Paper) | `src/app/App.tsx` | `[data-testid="theme-toggle"]` | Yes |
| Mobile navigation drawer | `src/app/App.tsx` | `[data-testid="mobile-menu-toggle"]`, `[data-testid="mobile-drawer"]` | Yes |

## Planned Wave 1 and Wave 2 Surfaces (add testids as each worker lands)

- TipTap editor, toolbar, and selection bubble menu (`editor-core`)
- Library home, Trash view, Version History drawer, Import dropzone, Backup reminder (`data-trust`)
- `SceneStage`, `ScenePicker` drawer, six Living Scene overlays (`atmosphere-art`)
- Settings drawer and onboarding card (`settings-shell`)
- Sound mixer popover (`sound-engine`)
- Sprint timer widget and word goal ring (`momentum-sprint`)

## Verification Recipe (`npm run verify:ui`)

- Script: `scripts/verify-ui.mjs`
- Server: Vite dev server pinned to `http://127.0.0.1:5173` (`--strictPort`)
- Viewports: Desktop (`1440x900`), Laptop (`1280x720`), Mobile (`390x844`)
- Assertions: shell renders, typing updates live word count, theme toggle switches `data-theme="paper"`, scene switcher updates `data-scene`, mobile menu drawer opens, zero horizontal overflow across all viewports, zero uncaught console or page errors.
- Evidence directory: `reports/ui-verification/<timestamp>/` (`*.png`, `summary.json`, `console.log`).

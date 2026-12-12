# Lantern Development Journal

## [2026-12-12] Spec revision 2

Reviewed `docs/superpowers/specs/2026-12-12-lantern-design.md` with the product owner and added the top three improvements:

- Living scene (new section 7.1): scenes respond to writing through `--momentum` and `--sprint-progress` CSS variables. Momentum counts inserted characters only, uses a 60 second window against a 30 wpm target, eases up over about 10s and decays over about 45s. Idle never dims below the default scene. Toggle in settings, reduced-motion safe. Scheduled in M5.
- Trust: autosave now has a 2s maximum wait plus save on `visibilitychange` and `pagehide` (fixes the continuous-typing gap). Snapshots use tiered retention (hour, day, 30 days, cap 60) and are taken before destructive actions. Added a version history drawer with reversible restore, soft delete with Trash, .md/.txt import with boundary validation, and a full `.lantern` backup with validated merge or replace restore and a gentle library-only reminder. Scheduled in M1.
- Data model: `Doc` gains `projectId`, `order`, `revision`, `deletedAt`, `schemaVersion`; new `Project` interface; `Snapshot` gains `wordCount` and `reason`; settings gain `livingScene` and `backup`. Dexie v1 schema updated so projects (new M8) and sync (M7) need no migration.

Acceptance checklist, tests, milestones, risks, and open questions updated to match.

Verification: no em or en dashes in the spec (Select-String check returned no matches); list numbering in section 11 checked. Spec only, no code yet, so no build or tests to run.

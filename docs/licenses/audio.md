# Lantern Audio Provenance and License Ledger

## v1 Audio Architecture (100% Original Procedural Synthesis)

Lantern v1 ships **zero third-party copyrighted audio files** and makes **zero external network requests** for audio.

All typing sounds, room ambience loops, and the sprint completion chime are generated in real time inside the browser using original Web Audio API synthesis implemented in `src/lib/sound.ts`.

### Synthesized Assets in v1

| Channel | Identifier | Synthesis Description | Source | License |
|---|---|---|---|---|
| Keys | `mechanical` | 5 timbre variants of filtered noise burst and resonant body thock, plus distinct Enter double-thock | Original Web Audio DSP (`src/lib/sound.ts`) | Project original (MIT / proprietary repo license) |
| Keys | `soft-laptop` | 5 timbre variants of muted lowpass tap and soft membrane thump | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Keys | `typewriter` | 5 timbre variants of heavy metallic strike, plus two-partial carriage bell ding on Enter | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Keys | `quill` | 5 timbre variants of high-bandpass dry nib scratch across parchment | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Keys | `pencil` | 5 timbre variants of dual-band graphite grain on paper | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Ambience | `ember-cabin` | Sparse crackle noise buffer, warm lowpass flame rumble, and slow-modulated night wind | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Ambience | `rainy-cafe` | Bandpass rain hiss layered with modulated warm low-frequency interior murmur | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Ambience | `night-forest` | Soft amplitude-modulated cricket chorus with gentle bandpass breeze | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Ambience | `lamplight-field` | Dual sweeping bandpass wind layers through tall grass | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Ambience | `neon-desk` | Low distant city hum with quiet detuned fifth harmonic synth pad | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Ambience | `fuji-window` | Airy evening breeze with slow LFO modulation and soft harmonic shimmer | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |
| Sprint | `sprint-chime` | Warm two-note harmonic bell (C5 and G5 with soft overtone decay) | Original Web Audio DSP (`src/lib/sound.ts`) | Project original |

### Music Channel Policy (v1)

Per section 8 of `docs/superpowers/specs/2026-12-12-lantern-design.md`, the Music channel is reserved in the mixer architecture and intentionally hidden in the v1 UI until properly licensed or commissioned original music tracks are cleared and logged below.

---

## Future Sample Override Ledger (Optional CC0 / Licensed OGG and MP3 Assets)

If optional recorded sample packs (`public/sounds/typing/<pack>/*.ogg`, `*.mp3`) or ambience loops (`public/sounds/ambience/<scene>.ogg`, `.mp3`) are added in a later milestone, every file MUST be verified and recorded in this table before merging:

| Asset Path | Channel | Author / Creator | Source URL | License | Attribution Required | Added Date | Verified By |
|---|---|---|---|---|---|---|---|
| *(none shipped in v1)* | - | - | - | - | - | - | - |

### Verification Checklist for Future Audio Additions

1. Confirm license permits commercial and open static web distribution (prefer CC0 1.0 Public Domain Dedication or written work-for-hire commission).
2. Store both `.ogg` (Opus/Vorbis) and `.mp3` fallback formats locally under `public/sounds/` so the app remains 100% offline-capable.
3. Keep ambience loops seamless (30 to 90 seconds) and compressed to small file sizes.
4. Record exact source URL, license identifier, creator name, and verification date in the ledger above.

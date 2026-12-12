# Lucy's Console

Modular Bondage Club browser-console utility. The paste-ready build is `dist/lucys-console.js`; source modules are under `src/`.

## Run
Open `dist/lucys-console.js`, copy it, then paste into the developer console in a logged-in Bondage Club session. The draggable panel appears; press `?` for help.

## Commands
- `/heartlock {body_part} {owner_id} {target_id}` — apply the original Heart Padlock operation.
- `/heartlock free self` and `/heartlock free {body_part} self` — clear HeartLock tracking records.
- `/divinepadlock free self` and `/divinepadlock free {body_part} self` — recover Divine Padlock tracking.
- `/divinepadlock log clear` — back up and clear the Divine event log.
- `/dogs free self` and `/dogs free {body_part} self` — attempt DOGS-specific recovery.
- `/free self` — original broad unlock-and-remove operation.

Group aliases: arms, hands, legs, feet, neck, head, mouth, eyes, ears, hair, torso, breast(s), pelvis, vulva, butt, boots. Canonical `Item...` names are accepted.

## Layout
`src/core` shared runtime and router; `src/escapes` one module per lock; `src/commands` general commands; `src/ui` menu; `scripts/build.js` concatenates in a fixed order; `dist` is the ready-to-run bundle; `docs` explains architecture and recovery; `tests` contains static checks.

Run `npm run build` then `npm run check` after edits. Read [Architecture](docs/ARCHITECTURE.md) and [Recovery notes](docs/RECOVERY-NOTES.md) before changing recovery code.

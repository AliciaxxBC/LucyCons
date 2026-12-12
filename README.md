# Lucy's Console

Modular Bondage Club browser-console utility. The paste-ready build is `dist/lucys-console.js`; source modules are under `src/`.

## Run with a bookmark

1. Open Bondage Club in Chrome.
2. Create any bookmark (for example, bookmark the current page).
3. Edit that bookmark and replace its URL/address with the complete one-line bookmarklet from [dist/lucy-console.bookmarklet.txt](dist/lucy-console.bookmarklet.txt).
4. Save the bookmark and click it while Bondage Club is open.

The loader fetches the latest public `main` bundle with cache disabled, validates that the expected Lucy build was returned, then injects it as a JavaScript Blob. It prevents duplicate loads and displays an error if fetching or execution fails.

**Important:** Chrome may strip the `javascript:` prefix when pasting into a bookmark address field. Confirm that the saved URL still begins with `javascript:`. If Chrome removes it, edit the bookmark again and type the prefix manually before the remaining code.

## Manual fallback

Open [dist/lucys-console.js](dist/lucys-console.js), copy its contents, then paste into the developer console (F12) in a logged-in Bondage Club session. The draggable panel appears; press `?` for help.

## Commands
- `/heartlock {body_part} {owner_id} {target_id}` — apply the original Heart Padlock operation.
- `/heartlock free self` and `/heartlock free {body_part} self` — clear HeartLock tracking records.
- `/divinepadlock free self` and `/divinepadlock free {body_part} self` — read-only Divine Padlock status diagnostic. This does not unlock or rewrite protected data.
- `/divinepadlock log clear` — retained as a compatibility command, but disabled because Divine Padlock 1.26+ guards external save edits.
- `/dogs free self` and `/dogs free {body_part} self` — attempt DOGS-specific recovery.
- `/free self` — original broad unlock-and-remove operation.

Group aliases: arms, hands, legs, feet, neck, head, mouth, eyes, ears, hair, torso, breast(s), pelvis, vulva, butt, boots. Canonical `Item...` names are accepted.

## Divine Padlock recovery
The current Divine Padlock keeps a private runtime registry, restores edited saved values, guards direct appearance packets and has a separate permanent-strict marker. Editing `ULTIMATE_PADLOCK` is not a supported unlock route and may trigger its protections. The diagnostic reports the saved groups and strict state without changing them.

For an actual release, use the Divine Padlock's own item-inspection/unlock interface and configured combination, or an authorised keyholder. The wearer's BC owner is the safety keyholder for the single-key configuration. Self-placed locks are only wearer-editable during the first five-minute setup window. A full-collar owner has the supported control to lift permanent strict mode.

## Layout
`src/core` shared runtime and router; `src/escapes` one module per lock; `src/commands` general commands; `src/ui` menu; `scripts/build.js` concatenates in a fixed order and generates the bookmarklet file; `dist` contains the ready-to-run bundle and bookmarklet; `docs` explains architecture and recovery; `tests` contains static checks.

The menu owns presentation and forwards input to the command router. The router validates syntax and dispatches to the relevant lock module. Modules register their methods on `window.LucyConsole`; the build script combines them into one pasteable bundle, so there is no runtime network dependency between modules.

Run `npm run build` then `npm run check` after edits. Read [Architecture](docs/ARCHITECTURE.md) and [Recovery notes](docs/RECOVERY-NOTES.md) before changing recovery code.

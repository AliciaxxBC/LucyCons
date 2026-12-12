# Architecture and AI contribution guide

## Principles
Keep the UI, parser, shared helpers, and each lock integration separate. Preserve command syntax. Inspect the target addon's actual source/version before changing storage handling. Prefer small patches.

## Runtime and load order
The build concatenates ordinary browser scripts in a fixed order; no ES module loader is required. Modules register functions on `window.LucyConsole`. Load `namespace.js` first, feature modules next, command router after its dependencies, menu after the router, and `main.js` last.

## Module ownership
- `core/namespace.js`: shared namespace, status reporting, group aliases.
- `escapes/heartlock.js`: HeartLock tracking recovery and original lock-application routine.
- `escapes/divine-padlock.js`: self-only Divine Padlock recovery and explicitly requested, backed-up wearer event-log cleanup.
- `escapes/dogs.js`: DOGS storage and item-marker recovery.
- `commands/free-self.js`: general `/free self` operation.
- `core/commands.js`: command parsing, validation and dispatch only.
- `ui/menu.js`: panel, help, drag, minimise and close lifecycle.
- `main.js`: verifies module registration.

## Add a feature
1. Add `src/escapes/<name>.js` or `src/commands/<name>.js`.
2. Register public methods on `window.LucyConsole`.
3. Add the file to the ordered source list in `scripts/build.js` before the router.
4. Add validated command dispatch and help text.
5. Document storage keys, backups, sync and reload behaviour.
6. Extend static checks.
7. Run `npm run build` and `npm run check`, then inspect the diff.

## Recovery rules
Validate compressed data and expected schema before mutation; back up the exact original first; preserve unrelated profiles/settings; do not reuse another addon's audit schema; do not assume saved settings mirror a private runtime registry; state whether worn items are removed; and never equate static checks with live testing.

## AI handoff checklist
Read this file and `docs/RECOVERY-NOTES.md`; inspect the target module and upstream version; make the smallest patch; update docs/tests; rebuild; run checks; report what was and was not live-tested.

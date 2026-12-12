# Lucy's Console

Modular Bondage Club browser-console utility. The paste-ready build is dist/lucys-console.js; source modules are under src/.

## Run with a bookmark

1. Open Bondage Club in Chrome.
2. Create any bookmark (for example, bookmark the current page).
3. Edit that bookmark and replace its URL/address with the complete one-line bookmarklet from dist/lucy-console.bookmarklet.txt.
4. Save the bookmark and click it while Bondage Club is open.

The loader fetches the latest public main bundle with cache disabled, validates that the expected Lucy build was returned, then injects it as a JavaScript Blob. It prevents duplicate loads and displays an error if fetching or execution fails.

Important: Chrome may strip the javascript: prefix when pasting into a bookmark address field. Confirm that the saved URL still begins with javascript:. If Chrome removes it, edit the bookmark again and type the prefix manually before the remaining code.

## Manual fallback

Open dist/lucys-console.js, copy its contents, then paste into the developer console (F12) in a logged-in Bondage Club session. The draggable panel appears; press ? for help.

## Commands
- /heartlock {body_part} {owner_id} {target_id} — apply the original Heart Padlock operation.
- /heartlock free self and /heartlock free {body_part} self — clear HeartLock tracking records.
- /divinepadlock free self and /divinepadlock free {body_part} self — self-only Divine Padlock emergency recovery. It records each released group as a normal recognised `released_invalid` event, with the wearer's identity and plain item-name detail, so the locker-side missing-lock warning is not triggered. Disable Divine Padlock and reload before using it.
- /divinepadlock log clear — clear the entire Divine Padlock event log. Add a duration (for example, /divinepadlock log clear 1d) to clear only entries from that recent period; older entries are retained.
- /dogs free self and /dogs free {body_part} self — attempt DOGS-specific recovery.
- /free self — original broad unlock-and-remove operation.

Group aliases: arms, hands, legs, feet, neck, head, mouth, eyes, ears, hair, torso, breast(s), pelvis, vulva, butt, boots. Canonical Item... names are accepted.

## Divine Padlock emergency recovery

The 1.26+ recovery is intentionally two-stage. First disable the separate Divine Padlock userscript in Tampermonkey/Violentmonkey or disable its FUSAM entry, then reload Bondage Club. Load Lucy again using its bookmarklet and run /divinepadlock free self. Lucy verifies that Divine Padlock is not registered with the ModSDK before making changes.

The recovery creates a local backup, unlocks only positively identified Divine Padlock items on the logged-in player, removes their registry references and synced group references, and clears permanent strict mode only after no Divine Padlock groups or marked items remain. It preserves earlier audit entries and appends a recognised `released_invalid` event for each recovered group, using Divine Padlock's ordinary item-name detail (without an added Lucy-specific suffix). Divine Padlock's keyholder-side missing-lock detector uses this record, preventing the locker from being told that the padlock vanished without an unlock record. The worn restraint items remain in place. When an earlier Lucy build already recovered a lock without adding this event, running the same command again can repair the missing record from Lucy's original local backup, provided the same item is still worn and unlocked and no valid removal event already exists. Old Lucy-specific suffixes on the wearer's own recovery events are also normalised to plain item names. It never accepts a different player's member number.

After the automatic reload, click the Lucy bookmarklet again and rerun the command. verified clean is the post-reload check. Network submission is not proof of server acceptance; only the second run verifies that the state remained clear.

The backup is stored in a per-player key beginning localStorage.lucyDivineRecoveryBackup. See Recovery notes (docs/RECOVERY-NOTES.md) for details and limitations.

## Divine Padlock log clearing

The log-clear command edits only the logged-in wearer's `ULTIMATE_PADLOCK.padlock.log` array. With no duration it clears the entire event log; with a duration it removes entries whose timestamps fall within that look-back window. Supported units are seconds (`s`), minutes (`m`), hours (`h`), days (`d`) and weeks (`w`), using values such as `30m`, `12h`, `1d` or `2w`. Thus `1d` means the previous 24 hours. Entries older than the cutoff, future-dated entries and entries without a usable timestamp are retained.

Before running either form, disable the separate Divine Padlock userscript or FUSAM entry and reload Bondage Club. Its active anti-cheat watcher restores externally edited save data, so Lucy refuses to clear the log while Divine Padlock is loaded. Lucy backs up the original compressed settings in a unique `localStorage.lucyDivineLogClearBackup.*` key, verifies the edited data, submits the extension-settings sync and reloads the page. A successful local sync call is not proof of server acceptance; check the log after the reload before re-enabling Divine Padlock.

## Layout
src/core shared runtime and router; src/escapes one module per lock; src/commands general commands; src/ui menu; scripts/build.js concatenates in a fixed order and generates the bookmarklet file; dist contains the ready-to-run bundle and bookmarklet; docs explains architecture and recovery; tests contains static checks.

The menu owns presentation and forwards input to the command router. The router validates syntax and dispatches to the relevant lock module. Modules register their methods on window.LucyConsole; the build script combines them into one pasteable bundle, so there is no runtime network dependency between modules.

Run npm run build then npm run check after edits. Read Architecture (docs/ARCHITECTURE.md) and Recovery notes (docs/RECOVERY-NOTES.md) before changing recovery code.

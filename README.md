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
- /divinepadlock free self and /divinepadlock free {body_part} self — Lucy's self-only local Divine Padlock recovery. It clears identified wearer-side lock metadata and the primary/backup registries. It does **not** override another player's keyholder client: Divine 1.29 rejects a synthetic `released_invalid` event while the item asset still exists, and that keyholder may re-lock the item. Lucy only writes that event when the asset lookup says it is absent. Disable Divine Padlock on the wearer and reload before using it.
- /divinepadlock log clear — clear the entire Divine Padlock event log. Add a duration (for example, /divinepadlock log clear 1d) to clear only entries from that recent period; older entries are retained.
- /dogs free self and /dogs free {body_part} self — attempt DOGS-specific recovery.
- /free self — original broad unlock-and-remove operation.

Group aliases: arms, hands, legs, feet, neck, head, mouth, eyes, ears, hair, torso, breast(s), pelvis, vulva, butt, boots. Canonical Item... names are accepted.

## Divine Padlock emergency recovery

The recovery is intentionally two-stage. First disable the separate Divine Padlock userscript in Tampermonkey/Violentmonkey or disable its FUSAM entry, then reload Bondage Club. Load Lucy again using its bookmarklet and run /divinepadlock free self. Lucy verifies that Divine Padlock is not registered with the ModSDK before making changes.

### Supported Divine Padlock save formats

Lucy supports the older 1.28 save and the newer 1.29 save:

| Divine Padlock version | Primary save | Encoding |
| --- | --- | --- |
| 1.28 | `Player.ExtensionSettings["ULTIMATE_PADLOCK"]` | LZString Base64 JSON |
| 1.29 | `Player.ExtensionSettings["Vq7Ld"]` | Member-number-seeded alphabet transform (prefixed with `~`) around LZString Base64 JSON |

For 1.29, Divine Padlock also saves recovery copies under `Vq7Lb` in both `Player.ExtensionSettings` and `Player.OnlineSettings`, and can keep a local backup at `localStorage["Vq7Lb" + Player.MemberNumber.toString(36)]`. Lucy decodes the newer format using the logged-in player's member number, and reads lock entries from those backup copies as well as the primary save. When recovering a lock, it removes that group from the primary save and from every existing backup copy's `locks` and `synced[*].groupNames` entries before submitting syncs. This prevents Divine 1.29's load-time backup repair from restoring the recovered lock. Unrelated groups, profiles/other backup fields, event history and unrelated synced group names are retained.

The permanent strict marker remains `Player.OnlineSharedSettings["UltimatePadlockStrict"]`. Lucy clears it only when no other registered or marked Divine Padlock lock remains. 1.28 remains supported through its original direct-compression key and codec.

The recovery creates a local backup, unlocks only positively identified Divine Padlock items on the logged-in player, removes their registry references and synced group references from the primary save and existing 1.29 backups, and clears permanent strict mode only after no Divine Padlock groups or marked items remain. It preserves earlier audit entries. For a 1.29 save, Lucy appends `released_invalid` only when `AssetGet(Player.AssetFamily, group, itemName)` confirms that the item asset no longer exists; otherwise it does not fabricate a removal receipt. This matters because Divine 1.29's keyholder-side `src/core/eventLog.ts` accepts `released_invalid` only when `assetExists` is false. If the item asset still exists, the keyholder's missing-lock check can reject the event and its existing auto-relock path may put the lock back. Keyholder-side auto-relock also existed in 1.28; the regression is the narrower 1.29 acceptance rule (1.28 additionally accepted missing-lover/missing-owner cases for matching base locks). The worn restraint items remain in place. A second Lucy run verifies only the wearer's persisted local registry; it cannot prove that a different player's client will not re-lock the item. An authorised keyholder-side release is required when the keyholder client continues to monitor it. Lucy never accepts a different player's member number.

After the automatic reload, click the Lucy bookmarklet again and rerun the command. verified clean confirms that the wearer's saved registry remains clear. It does not confirm that a keyholder-side Divine 1.29 client has accepted the release or will refrain from auto-relocking; that part requires an authorised keyholder-side release. Network submission is not proof of server acceptance.

The backup is stored in a per-player key beginning localStorage.lucyDivineRecoveryBackup. See Recovery notes (docs/RECOVERY-NOTES.md) for details and limitations.

## Divine Padlock log clearing

The log-clear command edits only the logged-in wearer's `padlock.log` array in the detected Divine Padlock save. On 1.29 this is `Player.ExtensionSettings["Vq7Ld"]` with its member-number-seeded encoding; on 1.28 it is `Player.ExtensionSettings["ULTIMATE_PADLOCK"]` with direct LZString Base64 compression. With no duration it clears the entire event log; with a duration it removes entries whose timestamps fall within that look-back window. Supported units are seconds (`s`), minutes (`m`), hours (`h`), days (`d`) and weeks (`w`), using values such as `30m`, `12h`, `1d` or `2w`. Thus `1d` means the previous 24 hours. Entries older than the cutoff, future-dated entries and entries without a usable timestamp are retained.

Before running either form, disable the separate Divine Padlock userscript or FUSAM entry and reload Bondage Club. Its active anti-cheat watcher restores externally edited save data, so Lucy refuses to clear the log while Divine Padlock is loaded. Lucy backs up the exact original encoded save in a unique `localStorage.lucyDivineLogClearBackup.*` key, verifies the replacement by decoding it, submits `ServerPlayerExtensionSettingsSync("Vq7Ld")` for 1.29 or `ServerPlayerExtensionSettingsSync("ULTIMATE_PADLOCK")` for 1.28, and reloads the page. A successful local sync call is not proof of server acceptance; check the log after the reload before re-enabling Divine Padlock.

## Layout
src/core shared runtime and router; src/escapes one module per lock; src/commands general commands; src/ui menu; scripts/build.js concatenates in a fixed order and generates the bookmarklet file; dist contains the ready-to-run bundle and bookmarklet; docs explains architecture and recovery; tests contains static checks.

The menu owns presentation and forwards input to the command router. The router validates syntax and dispatches to the relevant lock module. Modules register their methods on window.LucyConsole; the build script combines them into one pasteable bundle, so there is no runtime network dependency between modules.

Run npm run build then npm run check after edits. The static suite includes mock recovery coverage for Divine Padlock 1.28 and 1.29, including backup-copy cleanup and strict-state removal. It does not emulate a live Bondage Club account, server acceptance or other installed addons. Read Architecture (docs/ARCHITECTURE.md) and Recovery notes (docs/RECOVERY-NOTES.md) before changing recovery code.

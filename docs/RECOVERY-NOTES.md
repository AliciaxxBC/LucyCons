# Recovery notes

## HeartLock
Scans the current player's runtime, extension and shared HeartLock stores. Clears discovered padlocks and recoveryDecisions entries. The body-part form resolves aliases against stored keys. It does not remove equipped items or guarantee removal of server-side restrictions. The original placement command remains.

## Divine Padlock 1.28+ emergency recovery
/divinepadlock free self is Lucy's self-only emergency recovery. It is deliberately two-stage because Divine Padlock keeps private runtime state and installs anti-cheat hooks while active. This command is implemented by Lucy's command router; it is not Divine Padlock's own slash command.

### Version-specific storage

- **Divine 1.28:** primary save is `Player.ExtensionSettings["ULTIMATE_PADLOCK"]`; its value is direct `LZString.compressToBase64(JSON.stringify(storage))` output.
- **Divine 1.29:** primary save is `Player.ExtensionSettings["Vq7Ld"]`. `src/core/saveCodec.ts` applies the reversible `~`-prefixed alphabet shift seeded from `Player.MemberNumber` to the LZString Base64 text. Lucy mirrors this codec exactly and verifies decompression after writing.
- **1.29 recovery backups:** `Vq7Lb` is stored in both `Player.ExtensionSettings` and `Player.OnlineSettings`. Divine also keeps a local copy under `localStorage["Vq7Lb" + Player.MemberNumber.toString(36)]`; the implementation reads the decimal local-key migration form `Vq7Lb<MemberNumber>` and legacy `ULTIMATE_PADLOCK_backup_<MemberNumber>` as well. Backup objects copy lock state to top-level fields such as `locks`, `synced`, `strict`, `strictSince`, `strictBy`, `strictPermanent` and `strictLockedBy`.
- **Permanent strict marker:** unchanged at `Player.OnlineSharedSettings["UltimatePadlockStrict"] === "permanent"`.

The 1.29 storage migration is why a 1.28-only reader fails: 1.29 moves the primary key from `ULTIMATE_PADLOCK` to `Vq7Ld` and wraps its Base64 string in the member-seeded transform. It is also important to update the redundant `Vq7Lb` backups: `src/core/saveBackup.ts` and `src/storage/index.ts` reapply valid backup lock state when loading. Clearing only `Vq7Ld` can therefore restore a lock from a stale backup copy.

1. Disable the separate Divine Padlock userscript in Tampermonkey/Violentmonkey, or disable its FUSAM entry.
2. Reload the Bondage Club tab so Divine Padlock's listeners and watchdogs are not running.
3. Click the Lucy bookmarklet again, then run /divinepadlock free self.
4. Lucy backs up the exact original primary-save string (including its detected key/encoding), shared permanent-strict marker and a snapshot of the wearer's appearance to a unique localStorage.lucyDivineRecoveryBackup.* key.
5. The recovery unlocks only positively identified Divine Padlock items on Player, removes their lock metadata, deletes their saved registry references and removes their group names from synced configurations. On 1.29 it also removes the recovered group and synced-group references from every existing `Vq7Lb` or legacy backup copy in ExtensionSettings, OnlineSettings and localStorage, so Divine's backup-repair step cannot put the lock entry back.
6. Lucy retains earlier audit entries and applies Divine Padlock's 60-event retention rules. The release-event rule differs by version:
   - **Divine 1.28:** `released_invalid` may be accepted when the item asset is absent, or for a Lovers/Owner base lock when the corresponding relationship no longer exists.
   - **Divine 1.29:** `src/core/eventLog.ts` now accepts `released_invalid` only when `assetExists` is false. The keyholder client computes that value with `AssetGet(wearer.AssetFamily, group, padlock.item)` in `src/features/padlock/keyholders.ts`.
   Lucy therefore writes a 1.29 `released_invalid` entry only when its matching asset lookup says the asset is absent. If the asset exists (the ordinary case for a worn restraint), Lucy clears the wearer's local lock metadata and settings but does not add a false release receipt. The keyholder's missing-lock path then may treat the entry as unexplained and re-lock it. This auto-relock path was also present in 1.28; the important 1.29 regression is the narrower `released_invalid` acceptance predicate. Only when no saved groups or marked Divine Padlock items remain does Lucy clear the global strict-mode fields and UltimatePadlockStrict shared marker. Profiles and unrelated settings are preserved.
7. It submits the detected primary extension-settings key, any changed extension/online backup copies, shared-settings and appearance updates, then reloads. Click the Lucy bookmarklet again and run the same command a second time; the expected result is verified clean.

The command does not accept another player's member number or target object. It does not strip the restraint items themselves; it removes the identified Divine Padlock lock metadata so the wearer can manage those items afterwards. /free self remains a separate broad command that removes worn items.

Lucy checks window.bcModSdk.getModsInfo() and refuses to modify data while a mod registered as Divine Padlock is still loaded. If the ModSDK is present but cannot be inspected, recovery fails closed. This avoids competing with the addon and its private in-memory registry.

Do not treat a successful local recovery as a keyholder-authorised release. In 1.29, Lucy's `recoveryRemovalEventCanBeConfirmed()` uses the wearer's `AssetGet` lookup and fails closed if that lookup is unavailable. It appends a `released_invalid` event only when the item asset is absent. If the asset is still present, the release event is omitted and Lucy warns that a keyholder running 1.29 may classify the vanished lock as lost and auto-relock it. This is not something a wearer-side Lucy script can override; the original keyholder must authorise the release (or stop their client from monitoring). The Divine 1.29 keyholder code calls `findPossibleRemoval()` and then `autoRelock()` when the removal is not confirmed. Its auto-relock path was already present in 1.28; the version change is that the 1.29 `released_invalid` predicate no longer accepts the Lovers/Owner relationship exceptions. When a previous Lucy version already recovered a lock without an event, another command can backfill only if the same item is still worn and unlocked, its registry entry is absent, no later recognised removal exists, and the 1.29 asset check allows the event. Older Lucy-specific detail suffixes are still normalised with a backup and verification. A backup is created before any mutation. Synchronous failures restore the local settings and appearance where possible. Network submission is not the same as server acknowledgement, so the second run after reload verifies only the wearer's persisted local data.

Testing boundary: static checks can validate command wiring, syntax and safety guards. They cannot reproduce a live account, server validation, other installed mods, or the user's specific lock configuration. Do not describe the release as server-verified until the post-reload verification succeeds on a live account.

## Divine Padlock event-log clearing

Commands:

- `/divinepadlock log clear` removes every event in the wearer's log.
- `/divinepadlock log clear 1d` removes only events from the previous 24 hours.
- Units are `s` (seconds), `m` (minutes), `h` (hours), `d` (24-hour days) and `w` (7-day weeks), with a positive integer amount.

This operation requires Divine Padlock to be disabled and the Bondage Club tab reloaded first. The addon keeps its own in-memory storage and an anti-cheat watcher restores external edits to the compressed save while active; attempting to edit around that watcher would be unreliable. Lucy checks the ModSDK registry and stops if Divine Padlock is still loaded.

Lucy uses the same millisecond epoch timestamps as Divine Padlock events. For a duration, it removes entries with timestamps between the cutoff (inclusive) and the current time (inclusive). Older entries, future-dated entries and entries without a valid numeric timestamp remain. Omitting the duration clears the whole event array.

Before writing, Lucy stores the exact original encoded save value under a unique `localStorage.lucyDivineLogClearBackup.*` key. It verifies the replacement by decoding it and comparing the resulting log, writes only the log array using the detected key and encoding, submits `ServerPlayerExtensionSettingsSync("Vq7Ld")` for Divine 1.29 or `ServerPlayerExtensionSettingsSync("ULTIMATE_PADLOCK")` for Divine 1.28, and reloads. The 1.29 event-log array is not part of `backupOf()`'s lock-state snapshot, so this log-only operation does not rewrite `Vq7Lb` lock backups. If backup, validation, compression or the synchronous sync call fails, it stops and restores the original local value where applicable. Server acceptance still needs to be checked after reload; the static tests do not emulate the account server.

## DOGS
Validates compressed DOGS settings and backs up the exact original to localStorage.lucyDogsRecoveryBackup. Candidate groups come from deviousPadlock.itemGroups and DOGS-marked worn items. It only clears a worn item's vanilla lock attribution when identified by DOGS marker plus a known DOGS base lock, or matching saved item name plus DOGS base lock. It removes recovered references from itemGroups and synced, preserving profiles and unrelated settings.

It deliberately does not call InventoryUnlock or InventoryRemove: the inspected source uses a private live registry and its internal-action wrapper is not exposed to external scripts. It syncs extension settings and appearance, then reloads. Version caveat: the inspected source did not prove every deployed loader/bundle uses the same implementation; live compatibility remains to be verified.

## General /free self
Retains the original broad behaviour: scan restraint/item/locked groups, attempt InventoryUnlock, then call InventoryRemove for selected groups. It syncs appearance and updates the room character. Unlike lock-specific recovery, it removes worn items.

## Testing boundary
Automated checks include mock recovery against the 1.29 `Vq7Ld`/`Vq7Lb` member-seeded format and the 1.28 `ULTIMATE_PADLOCK` direct Base64 format, including backup cleanup, synced group preservation and strict-marker removal. Regression cases model Divine 1.29's removal predicate: an existing item asset must not produce a synthetic `released_invalid` event, while a missing asset may. These mocks exercise Lucy's logic and a predicate transcribed from the inspected upstream source; they do not execute Divine's actual addon code or emulate LZString, Bondage Club APIs, account sync, server validation, other addon hooks or a real reload. Live testing in Bondage Club remains necessary.

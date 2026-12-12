# Recovery notes

## HeartLock
Scans the current player's runtime, extension and shared HeartLock stores. Clears discovered padlocks and recoveryDecisions entries. The body-part form resolves aliases against stored keys. It does not remove equipped items or guarantee removal of server-side restrictions. The original placement command remains.

## Divine Padlock 1.26+ emergency recovery
/divinepadlock free self is a self-only emergency recovery. It is deliberately two-stage because Divine Padlock keeps private runtime state and installs anti-cheat hooks while active.

1. Disable the separate Divine Padlock userscript in Tampermonkey/Violentmonkey, or disable its FUSAM entry.
2. Reload the Bondage Club tab so Divine Padlock's listeners and watchdogs are not running.
3. Click the Lucy bookmarklet again, then run /divinepadlock free self.
4. Lucy backs up the original compressed ULTIMATE_PADLOCK value, shared permanent-strict marker and a snapshot of the wearer's appearance to a unique localStorage.lucyDivineRecoveryBackup.* key.
5. The recovery unlocks only positively identified Divine Padlock items on Player, removes their lock metadata, deletes their saved registry references and removes their group names from synced configurations.
6. For every recovered group, Lucy appends Divine Padlock's recognised `released_invalid` removal event, with the wearer as the actor and the item's plain asset name as the detail, matching Divine Padlock's normal log presentation. Divine Padlock's keyholder-side missing-lock detector checks the wearer's log for a recognised removal event. Without it, the locker receives an unexplained-removal warning and may try to relock the wearer. Lucy retains earlier audit entries and follows Divine Padlock's 60-event retention rules. Only when no saved groups or marked Divine Padlock items remain does it clear the global strict-mode fields and UltimatePadlockStrict shared marker. Profiles and unrelated settings are preserved.
7. It submits the extension-settings, shared-settings and appearance updates, then reloads. Click the Lucy bookmarklet again and run the same command a second time; the expected result is verified clean.

The command does not accept another player's member number or target object. It does not strip the restraint items themselves; it removes the identified Divine Padlock lock metadata so the wearer can manage those items afterwards. /free self remains a separate broad command that removes worn items.

Lucy checks window.bcModSdk.getModsInfo() and refuses to modify data while a mod registered as Divine Padlock is still loaded. If the ModSDK is present but cannot be inspected, recovery fails closed. This avoids competing with the addon and its private in-memory registry.

The recovery preserves earlier audit entries and appends a truthful `released_invalid` event for each group it deliberately releases. The event is not recorded as a key unlock: it uses the standard `released_invalid` kind and the ordinary item-name detail. Divine Padlock's keyholder client recognises this removal kind, so the locker should not receive the unexplained-missing-padlock alert for this recovery. When a previous Lucy version already removed a lock without that event, another `/divinepadlock free self` run can backfill the event from Lucy's original local backup, but only if the same item is still worn and unlocked, its registry entry is absent, and no recognised removal event exists after that backup. The repair creates a separate backup of the current settings before writing. Older Lucy-specific detail suffixes are also removed from the wearer's own `released_invalid` events, with a backup and verification, so existing entries display in the standard format. A backup is created before any mutation. Synchronous failures restore the local settings and appearance where possible. Network submission is not the same as server acknowledgement, so the second run after reload is required to verify persistence.

Testing boundary: static checks can validate command wiring, syntax and safety guards. They cannot reproduce a live account, server validation, other installed mods, or the user's specific lock configuration. Do not describe the release as server-verified until the post-reload verification succeeds on a live account.

## Divine Padlock event-log clearing

Commands:

- `/divinepadlock log clear` removes every event in the wearer's log.
- `/divinepadlock log clear 1d` removes only events from the previous 24 hours.
- Units are `s` (seconds), `m` (minutes), `h` (hours), `d` (24-hour days) and `w` (7-day weeks), with a positive integer amount.

This operation requires Divine Padlock to be disabled and the Bondage Club tab reloaded first. The addon keeps its own in-memory storage and an anti-cheat watcher restores external edits to the compressed save while active; attempting to edit around that watcher would be unreliable. Lucy checks the ModSDK registry and stops if Divine Padlock is still loaded.

Lucy uses the same millisecond epoch timestamps as Divine Padlock events. For a duration, it removes entries with timestamps between the cutoff (inclusive) and the current time (inclusive). Older entries, future-dated entries and entries without a valid numeric timestamp remain. Omitting the duration clears the whole event array.

Before writing, Lucy stores the exact original compressed `ULTIMATE_PADLOCK` value under a unique `localStorage.lucyDivineLogClearBackup.*` key. It verifies the compressed replacement by decoding it and comparing the resulting log, writes only the log array, submits `ServerPlayerExtensionSettingsSync("ULTIMATE_PADLOCK")`, and reloads. If backup, validation, compression or the synchronous sync call fails, it stops and restores the original local value where applicable. Server acceptance still needs to be checked after reload; the static tests do not emulate the account server.

## DOGS
Validates compressed DOGS settings and backs up the exact original to localStorage.lucyDogsRecoveryBackup. Candidate groups come from deviousPadlock.itemGroups and DOGS-marked worn items. It only clears a worn item's vanilla lock attribution when identified by DOGS marker plus a known DOGS base lock, or matching saved item name plus DOGS base lock. It removes recovered references from itemGroups and synced, preserving profiles and unrelated settings.

It deliberately does not call InventoryUnlock or InventoryRemove: the inspected source uses a private live registry and its internal-action wrapper is not exposed to external scripts. It syncs extension settings and appearance, then reloads. Version caveat: the inspected source did not prove every deployed loader/bundle uses the same implementation; live compatibility remains to be verified.

## General /free self
Retains the original broad behaviour: scan restraint/item/locked groups, attempt InventoryUnlock, then call InventoryRemove for selected groups. It syncs appearance and updates the room character. Unlike lock-specific recovery, it removes worn items.

## Testing boundary
Automated checks validate JavaScript syntax and key structure only. They do not emulate Bondage Club APIs, account sync, server validation, other addon hooks or reload. Record live testing separately.

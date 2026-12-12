# Recovery notes

## HeartLock
Scans the current player's runtime, extension and shared HeartLock stores. Clears discovered `padlocks` and `recoveryDecisions` entries. The body-part form resolves aliases against stored keys. It does not remove equipped items or guarantee removal of server-side restrictions. The original placement command remains.

## Divine Padlock
Reads compressed `ULTIMATE_PADLOCK` settings, validates `padlock.locks`, and backs up the exact compressed original to `localStorage.divinePadlockRecoveryBackup`. For recovered groups it appends the recognised `released_invalid` event, removes only selected registry and synced-group references, and clears global strict/permanent-strict fields only when saved attribution matches and no other registered groups remain. `allowStrictLock` is preserved. Settings are recompressed, synced and followed by reload.

`/divinepadlock log clear` backs up to `localStorage.divinePadlockLogClearBackup`, changes only the log, verifies the compressed result, syncs and reloads.

## DOGS
Validates compressed `DOGS` settings and backs up the exact original to `localStorage.lucyDogsRecoveryBackup`. Candidate groups come from `deviousPadlock.itemGroups` and DOGS-marked worn items. It only clears a worn item's vanilla lock attribution when identified by DOGS marker plus a known DOGS base lock, or matching saved item name plus DOGS base lock. It removes recovered references from `itemGroups` and `synced`, preserving profiles and unrelated settings.

It deliberately does not call `InventoryUnlock` or `InventoryRemove`: the inspected DOGS hook uses a private live registry and its internal-action wrapper was not exposed to external scripts. It syncs extension settings and appearance, then reloads. **Version caveat:** the inspected source did not prove every deployed loader/bundle uses the same implementation; live compatibility remains to be verified.

## General /free self
Retains the original broad behaviour: scan restraint/item/locked groups, attempt `InventoryUnlock`, then call `InventoryRemove` for selected groups. It syncs appearance and updates the room character. Unlike lock-specific recovery, it removes worn items.

## Testing boundary
Automated checks validate JavaScript syntax and key structure only. They do not emulate Bondage Club APIs, addon hooks, server sync or reload. Record live testing separately.

# Recovery notes

## HeartLock
Scans the current player's runtime, extension and shared HeartLock stores. Clears discovered `padlocks` and `recoveryDecisions` entries. The body-part form resolves aliases against stored keys. It does not remove equipped items or guarantee removal of server-side restrictions. The original placement command remains.

## Divine Padlock (1.26+)
`/divinepadlock free self` is now a **read-only diagnostic**, not a forced unlock. It reads the current player's compressed `ULTIMATE_PADLOCK` settings and reports registered groups, saved/worn item names, owner member numbers, strict-mode flags and the permanent-strict shared marker. The body-part form filters the report to one group.

The previous implementation edited the compressed save, deleted lock registry references, altered strict-mode fields, wrote a synthetic `released_invalid` event, synced the edited value and reloaded. That is not a valid unlock path. The current Divine Padlock source records the last saved value, restores it when edited, guards direct appearance packets and keeps the permanent-strict shared marker. A dropped marker can restore permanent strict mode; an unreadable save is reset with permanent strict restored. External save mutation is therefore removed from Lucy's Divine Padlock module.

Use the Divine Padlock's own item inspection/unlock flow with the configured combination, or an authorised keyholder. The wearer's BC owner is the safety keyholder for the single-key configuration. A self-placed lock can only be changed by the wearer during its first five-minute setup window. A full-collar owner has the supported control to lift permanent strict mode.

`/divinepadlock log clear` remains recognised for compatibility but is disabled: it no longer rewrites protected settings or the audit log.

## DOGS
Validates compressed `DOGS` settings and backs up the exact original to `localStorage.lucyDogsRecoveryBackup`. Candidate groups come from `deviousPadlock.itemGroups` and DOGS-marked worn items. It only clears a worn item's vanilla lock attribution when identified by DOGS marker plus a known DOGS base lock, or matching saved item name plus DOGS base lock. It removes recovered references from `itemGroups` and `synced`, preserving profiles and unrelated settings.

It deliberately does not call `InventoryUnlock` or `InventoryRemove`: the inspected DOGS hook uses a private live registry and its internal-action wrapper was not exposed to external scripts. It syncs extension settings and appearance, then reloads. **Version caveat:** the inspected source did not prove every deployed loader/bundle uses the same implementation; live compatibility remains to be verified.

## General /free self
Retains the original broad behaviour: scan restraint/item/locked groups, attempt `InventoryUnlock`, then call `InventoryRemove` for selected groups. It syncs appearance and updates the room character. Unlike lock-specific recovery, it removes worn items.

## Testing boundary
Automated checks validate JavaScript syntax and key structure only. They do not emulate Bondage Club APIs, addon hooks, server sync, keyholder permissions or reload. Record live testing separately.

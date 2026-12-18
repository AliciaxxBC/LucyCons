/* ===== src/core/namespace.js ===== */
(function(global){"use strict";const LC=global.LucysConsole=global.LucysConsole||{};LC.version="1.0.0";LC.report=ok=>{if(LC.statusElement)LC.statusElement.textContent=ok?"worked":"failed"};LC.convertGroup=value=>{const aliases={arms:"ItemArms",hands:"ItemHands",legs:"ItemLegs",feet:"ItemFeet",neck:"ItemNeck",head:"ItemHead",mouth:"ItemMouth",eyes:"ItemEyes",ears:"ItemEars",hair:"ItemHood",torso:"ItemTorso",breast:"ItemBreast",breasts:"ItemBreast",pelvis:"ItemPelvis",vulva:"ItemVulva",butt:"ItemButt",boots:"ItemBoots"};const lower=String(value).toLowerCase();if(aliases[lower])return aliases[lower];if(/^Item[A-Za-z0-9]+$/.test(value))return value;return "Item"+value.charAt(0).toUpperCase()+value.slice(1)};})(window);

/* ===== src/escapes/heartlock.js ===== */
(function(LC){"use strict";
    LC.recoverHeartLock = function(requestedGroup = null) {
        const character = Player;

        const runtime = character.HeartLock;
        const extension = character.ExtensionSettings?.AFC_HeartLock;
        const shared = character.OnlineSharedSettings?.AFC_HeartLock;

        const stores = [runtime, extension, shared];
        const groups = new Set();

        if (requestedGroup) {
            const wantedGroup = LC.convertGroup(requestedGroup);
            const candidates = new Set();

            // Collect actual keys from all tracking stores.
            for (const store of stores) {
                for (const group of Object.keys(store?.padlocks || {})) {
                    candidates.add(group);
                }

                for (const group of Object.keys(store?.recoveryDecisions || {})) {
                    candidates.add(group);
                }
            }

            // Also check equipped HeartLock items.
            for (const item of character.Appearance || []) {
                const property = item.Property;

                if (
                    property?.Name === "Heart Padlock" ||
                    property?.HeartLockId
                ) {
                    const group = item.Asset?.Group?.Name;
                    if (group) candidates.add(group);
                }
            }

            // Match aliases and stored names to the same inventory group.
            for (const candidate of candidates) {
                if (LC.convertGroup(candidate) === wantedGroup) {
                    groups.add(candidate);
                }
            }

            // Also clear the canonical key if it exists directly.
            groups.add(wantedGroup);

        } else {
            // Original full-clear discovery logic.
            for (const item of character.Appearance || []) {
                const property = item.Property;

                if (
                    property?.Name === "Heart Padlock" ||
                    property?.HeartLockId
                ) {
                    const group = item.Asset?.Group?.Name;
                    if (group) groups.add(group);
                }
            }

            for (const store of stores) {
                for (const group of Object.keys(store?.padlocks || {})) {
                    groups.add(group);
                }
            }
        }

        if (!groups.size) {
            console.log(
                "[Lucy's Console] No HeartLock records or equipped Heart Padlocks found."
            );
            LC.report(true);
            return;
        }

        const results = [];

        for (const group of groups) {
            for (const store of stores) {
                const decision = store?.recoveryDecisions?.[group];

                if (decision && typeof decision === "object") {
                    decision.accepted = false;
                }
            }

            for (const store of stores) {
                if (store?.padlocks) {
                    delete store.padlocks[group];
                }
            }

            for (const store of stores) {
                if (store?.recoveryDecisions) {
                    delete store.recoveryDecisions[group];
                }
            }

            results.push({
                group,
                runtimeCleared: !runtime?.padlocks?.[group],
                extensionCleared: !extension?.padlocks?.[group],
                sharedCleared: !shared?.padlocks?.[group],
                runtimeDecisionCleared:
                    !runtime?.recoveryDecisions?.[group],
                extensionDecisionCleared:
                    !extension?.recoveryDecisions?.[group],
                sharedDecisionCleared:
                    !shared?.recoveryDecisions?.[group]
            });
        }

        console.log("=== HEARTLOCK SELF-RECOVERY RESULTS ===");
        console.table(results);
        console.log("Processed groups:", [...groups]);
        console.log("Recovery scan completed for Player.");
        console.log(
            "Note: equipped padlocks and server-side restrictions are not removed by this operation."
        );

        LC.report(true);
    };
LC.applyHeartLock = function(parts) {
            // ORIGINAL HEARTLOCK COMMAND
            if (parts.length !== 4 ||
                parts[0]?.toLowerCase() !== "/heartlock") {
                throw Error("Invalid command format");
            }

            const group = LC.convertGroup(parts[1]);
            const ownerId = Number(parts[2]);
            const targetId = Number(parts[3]);

            if (!Number.isSafeInteger(ownerId) ||
                !Number.isSafeInteger(targetId) ||
                ownerId <= 0 || targetId <= 0) {
                throw Error("Invalid member numbers");
            }

            const target = targetId === Player.MemberNumber
                ? Player
                : ChatRoomCharacter?.find(
                    c => c.MemberNumber === targetId
                );

            if (!target)
                throw Error("Target not found in room");

            const owner = ownerId === Player.MemberNumber
                ? Player
                : ChatRoomCharacter?.find(
                    c => c.MemberNumber === ownerId
                );

            if (!owner)
                throw Error("Lock owner not found in room");

            const item = target.Appearance?.find(
                x => x.Asset?.Group?.Name === group
            );

            if (!item)
                throw Error("No equipped item in that group");

            if (item.Property?.LockedBy)
                throw Error("Item is already locked");

            const lockAsset = AssetGet(
                target.AssetFamily,
                "ItemMisc",
                "HighSecurityPadlock"
            );

            if (!lockAsset)
                throw Error("Lock asset unavailable");

            const lock = AppearanceItem.fromAsset(lockAsset);

            InventoryLock(target, item, lock, ownerId);

            if (item.Property?.LockedBy !== "HighSecurityPadlock")
                throw Error("Lock application failed");

            item.Property.Name = "Heart Padlock";

            CharacterRefresh(target, true, false);

            if (typeof ChatRoomCharacterUpdate === "function")
                ChatRoomCharacterUpdate(target);

            LC.report(true);
};
})(window.LucysConsole);

/* ===== src/escapes/divine-padlock.js ===== */
(function (LC) {
    "use strict";

    const STORAGE_KEY = "Vq7Ld";
    const LEGACY_STORAGE_KEY = "ULTIMATE_PADLOCK";
    const BACKUP_STORAGE_KEY = "Vq7Lb";
    const LEGACY_BACKUP_STORAGE_KEY = "UltimatePadlockBackup";
    const PERMANENT_STRICT_MARK_KEY = "UltimatePadlockStrict";
    const BACKUP_PREFIX = "lucyDivineRecoveryBackup";
    const BASE_LOCKS = new Set(["ExclusivePadlock", "LoversPadlock", "OwnerPadlock"]);

    const isRecord = value =>
        value !== null && typeof value === "object" && !Array.isArray(value);

    function cloneJSON(value) {
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    }

    // Divine Padlock 1.29 wraps LZString's Base64 output in a reversible
    // member-number-seeded alphabet shift. Older 1.28 values have no "~" prefix
    // and remain ordinary LZString Base64, so the decoder supports both formats.
    const SAVE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
    const SAVE_PREFIX = "~";
    const SAVE_SALT = 0x5f3c_a2d1;

    function saveShift(text, seed, sign) {
        let state = (Math.imul(seed ^ SAVE_SALT, 0x9e37_79b1) ^ 0x85eb_ca6b) >>> 0;
        const next = () => {
            state = (state + 0x6d2b_79f5) >>> 0;
            let value = state;
            value = Math.imul(value ^ (value >>> 15), value | 1);
            value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
            return ((value ^ (value >>> 14)) >>> 0) % SAVE_ALPHABET.length;
        };
        let output = "";
        let previous = 0;
        for (const character of text) {
            const index = SAVE_ALPHABET.indexOf(character);
            if (index < 0) return null;
            const offset = (next() + previous) % SAVE_ALPHABET.length;
            const shifted = (index + sign * offset + SAVE_ALPHABET.length) % SAVE_ALPHABET.length;
            output += SAVE_ALPHABET[shifted];
            previous = sign === 1 ? shifted : index;
        }
        return output;
    }

    function decompressDivineSave(raw, memberNumber) {
        if (typeof raw !== "string" || !raw) {
            throw Error("Divine Padlock save data is empty or not a string.");
        }
        const base64 = raw.startsWith(SAVE_PREFIX)
            ? saveShift(raw.slice(SAVE_PREFIX.length), memberNumber, -1)
            : raw;
        if (typeof base64 !== "string") {
            throw Error("Divine Padlock's 1.29 save encoding could not be decoded for this player.");
        }
        const decoded = LZString.decompressFromBase64(base64);
        if (typeof decoded !== "string" || !decoded) {
            throw Error("The compressed Divine Padlock save could not be decompressed.");
        }
        return decoded;
    }

    function compressDivineSave(json, memberNumber, obfuscated) {
        const base64 = LZString.compressToBase64(json);
        if (typeof base64 !== "string" || !base64) {
            throw Error("The Divine Padlock save could not be compressed.");
        }
        const shifted = obfuscated ? saveShift(base64, memberNumber, 1) : base64;
        if (typeof shifted !== "string") {
            throw Error("The Divine Padlock save could not be encoded.");
        }
        return obfuscated ? SAVE_PREFIX + shifted : shifted;
    }

    function readBackupCopies(memberNumber) {
        const copies = [];
        const holders = [
            { holder: Player.OnlineSettings, name: "Player.OnlineSettings" },
            { holder: Player.ExtensionSettings, name: "Player.ExtensionSettings" }
        ];
        for (const entry of holders) {
            if (!isRecord(entry.holder)) continue;
            const selectedKey = entry.holder[BACKUP_STORAGE_KEY] !== null &&
                entry.holder[BACKUP_STORAGE_KEY] !== undefined
                ? BACKUP_STORAGE_KEY : LEGACY_BACKUP_STORAGE_KEY;
            const raw = entry.holder[selectedKey];
            if (typeof raw !== "string" || !raw) continue;
            {
                const key = selectedKey;
                let data;
                try {
                    data = JSON.parse(decompressDivineSave(raw, memberNumber));
                } catch (error) {
                    throw Error("The Divine Padlock backup at " + entry.name + "[" + key +
                        "] could not be checked safely: " + error.message);
                }
                if (!isRecord(data)) {
                    throw Error("The Divine Padlock backup at " + entry.name + "[" + key +
                        "] has an invalid structure.");
                }
                copies.push({ holder: entry.holder, holderName: entry.name, key, raw, data });
            }
        }

        // Divine 1.29 reads the local backup only when neither account settings
        // holder supplied a usable backup. Match that fallback for discovery.
        if (copies.length === 0) {
            const localKeys = [
                "Vq7Lb" + memberNumber.toString(36),
                "Vq7Lb" + memberNumber,
                LEGACY_STORAGE_KEY + "_backup_" + memberNumber
            ];
            for (const key of localKeys) {
                const raw = localStorage.getItem(key);
                if (raw === null) continue;
                let data;
                try {
                    data = JSON.parse(decompressDivineSave(raw, memberNumber));
                } catch (error) {
                    throw Error("The Divine Padlock local backup " + key +
                        " could not be checked safely: " + error.message);
                }
                if (!isRecord(data)) {
                    throw Error("The Divine Padlock local backup " + key + " has an invalid structure.");
                }
                copies.push({ holder: null, holderName: "localStorage", key, raw, data });
                break;
            }
        }
        return copies;
    }

    function backupPadlockSection(backup) {
        return isRecord(backup?.padlock) ? backup.padlock : backup;
    }

    function stripRecoveredGroupsFromBackup(backup, groups, clearGlobalStrict) {
        const section = backupPadlockSection(backup);
        if (!isRecord(section)) throw Error("A Divine Padlock backup has no usable padlock data.");
        if (section.locks !== undefined && !isRecord(section.locks)) {
            throw Error("A Divine Padlock backup lock registry is malformed.");
        }
        if (section.locks) {
            for (const group of groups) delete section.locks[group];
        }
        if (section.synced !== undefined && !Array.isArray(section.synced)) {
            throw Error("A Divine Padlock backup synced registry is malformed.");
        }
        if (Array.isArray(section.synced)) {
            section.synced = section.synced
                .map(config => {
                    if (!isRecord(config)) return config;
                    const groupNames = Array.isArray(config.groupNames)
                        ? config.groupNames.filter(group => !groups.includes(group))
                        : [];
                    return { ...config, groupNames };
                })
                .filter(config =>
                    !isRecord(config) ||
                    !Array.isArray(config.groupNames) ||
                    config.groupNames.length > 0
                );
        }
        if (clearGlobalStrict) {
            for (const field of [
                "strict", "strictSince", "strictBy", "strictByName",
                "strictPermanent", "strictLockedBy", "strictLockedByName"
            ]) delete section[field];
        }
        return backup;
    }

    function prepareBackupWrites(memberNumber, groups, clearGlobalStrict) {
        const writes = [];
        const seen = new Set();
        const add = (kind, holder, key, raw) => {
            const identity = kind + ":" + key + ":" +
                (holder === Player.ExtensionSettings ? "extension" :
                    holder === Player.OnlineSettings ? "online" : "local");
            if (seen.has(identity) || typeof raw !== "string" || !raw) return;
            seen.add(identity);
            let decoded;
            try {
                decoded = JSON.parse(decompressDivineSave(raw, memberNumber));
            } catch (error) {
                throw Error("Could not verify an existing Divine Padlock backup (" + key +
                    "); no recovery data was changed: " + error.message);
            }
            if (!isRecord(decoded)) throw Error("An existing Divine Padlock backup (" + key + ") is malformed.");
            const next = stripRecoveredGroupsFromBackup(cloneJSON(decoded), groups, clearGlobalStrict);
            if (JSON.stringify(next) === JSON.stringify(decoded)) return;
            const updated = compressDivineSave(JSON.stringify(next), memberNumber, raw.startsWith(SAVE_PREFIX));
            const verification = JSON.parse(decompressDivineSave(updated, memberNumber));
            if (JSON.stringify(verification) !== JSON.stringify(next)) {
                throw Error("The updated Divine Padlock backup (" + key + ") failed verification.");
            }
            writes.push({ kind, holder, key, oldValue: raw, newValue: updated, applied: false });
        };

        for (const holder of [Player.ExtensionSettings, Player.OnlineSettings]) {
            if (!isRecord(holder)) continue;
            const selectedKey = holder[BACKUP_STORAGE_KEY] !== null &&
                holder[BACKUP_STORAGE_KEY] !== undefined
                ? BACKUP_STORAGE_KEY : LEGACY_BACKUP_STORAGE_KEY;
            add(holder === Player.ExtensionSettings ? "extension" : "online",
                holder, selectedKey, holder[selectedKey]);
        }

        const localKeys = [
            "Vq7Lb" + memberNumber.toString(36),
            "Vq7Lb" + memberNumber,
            LEGACY_STORAGE_KEY + "_backup_" + memberNumber
        ];
        for (const key of localKeys) {
            const raw = localStorage.getItem(key);
            if (raw !== null) add("local", null, key, raw);
        }
        return writes;
    }

    function applyBackupWrites(writes) {
        for (const write of writes) {
            if (write.kind === "local") localStorage.setItem(write.key, write.newValue);
            else write.holder[write.key] = write.newValue;
            write.applied = true;
        }
    }

    function restoreBackupWrites(writes) {
        for (const write of [...writes].reverse()) {
            if (!write.applied) continue;
            try {
                if (write.kind === "local") localStorage.setItem(write.key, write.oldValue);
                else write.holder[write.key] = write.oldValue;
            } catch (error) {
                console.error("[Lucy's Console] Could not restore a Divine Padlock backup copy:", write.key, error);
            }
        }
    }

    function setRecoveryStatus(message) {
        if (LC.statusElement) LC.statusElement.textContent = message;
    }

    function assertDivinePadlockDisabled() {
        const sdk = window.bcModSdk;
        if (!sdk) return;

        if (typeof sdk.getModsInfo !== "function") {
            throw Error(
                "The game's ModSDK is present but its mod registry cannot be checked. " +
                "Recovery stopped rather than risk editing a live protected save."
            );
        }

        const mods = sdk.getModsInfo();
        if (!Array.isArray(mods)) {
            throw Error("The ModSDK returned an unreadable mod list. Nothing was changed.");
        }

        const loaded = mods.find(info =>
            String(info?.name || info?.fullName || "").trim().toLowerCase() === "divine padlock"
        );

        if (loaded) {
            throw Error(
                "Divine Padlock is still loaded in this tab. Disable its separate userscript " +
                "or FUSAM entry, reload Bondage Club, then run Lucy's Console again. " +
                "This operation intentionally refuses to fight an active lock listener."
            );
        }
    }

    function readOwnRecoveryData() {
        if (typeof Player === "undefined" || !Player ||
            !Number.isSafeInteger(Player.MemberNumber)) {
            throw Error("The logged-in player could not be verified.");
        }

        if (!isRecord(Player.ExtensionSettings)) {
            throw Error("Player extension settings are unavailable.");
        }

        const currentRaw = Player.ExtensionSettings[STORAGE_KEY];
        const legacyRaw = Player.ExtensionSettings[LEGACY_STORAGE_KEY];
        const storageKey = typeof currentRaw === "string" && currentRaw
            ? STORAGE_KEY
            : typeof legacyRaw === "string" && legacyRaw
                ? LEGACY_STORAGE_KEY
                : null;
        const raw = storageKey === STORAGE_KEY ? currentRaw : storageKey === LEGACY_STORAGE_KEY ? legacyRaw : null;
        if (!storageKey || typeof raw !== "string" || !raw) {
            throw Error("Divine Padlock saved settings were not found under Vq7Ld or the legacy ULTIMATE_PADLOCK key. Nothing was changed.");
        }

        if (typeof LZString === "undefined" ||
            typeof LZString.decompressFromBase64 !== "function" ||
            typeof LZString.compressToBase64 !== "function") {
            throw Error("The game's save decoder/encoder is unavailable. Nothing was changed.");
        }

        let saved;
        try {
            saved = JSON.parse(decompressDivineSave(raw, Player.MemberNumber));
        } catch (error) {
            throw Error(
                "Divine Padlock settings could not be read: " + error.message +
                ". The original save has not been changed."
            );
        }

        if (!isRecord(saved?.padlock)) {
            throw Error("The saved Divine Padlock section is missing or malformed. Nothing was changed.");
        }

        const padlock = saved.padlock;
        const primaryLocks = padlock.locks === undefined ? {} : padlock.locks;
        if (!isRecord(primaryLocks)) {
            throw Error("The saved Divine Padlock lock registry is malformed. Nothing was changed.");
        }
        for (const [group, entry] of Object.entries(primaryLocks)) {
            if (!isRecord(entry)) {
                throw Error("The saved lock entry for " + group + " is malformed. Nothing was changed.");
            }
        }
        if (padlock.synced !== undefined && !Array.isArray(padlock.synced)) {
            throw Error("The saved synced-lock registry is malformed. Nothing was changed.");
        }
        if (padlock.log !== undefined && !Array.isArray(padlock.log)) {
            throw Error("The saved Divine Padlock event log is malformed. Nothing was changed.");
        }

        const backupCopies = readBackupCopies(Player.MemberNumber);
        const locks = {};
        let backupStrict = false;
        let backupStrictPermanent = false;
        let backupStrictLockedBy = null;
        let backupStrictBy = null;
        for (const copy of backupCopies) {
            const backup = backupPadlockSection(copy.data);
            if (!isRecord(backup)) throw Error("A Divine Padlock backup has a malformed structure.");
            if (backup.locks !== undefined && !isRecord(backup.locks)) {
                throw Error("A Divine Padlock backup lock registry is malformed.");
            }
            Object.assign(locks, backup.locks || {});
            backupStrict ||= backup.strict === true;
            backupStrictPermanent ||= backup.strictPermanent === true;
            backupStrictLockedBy ??= backup.strictLockedBy ?? null;
            backupStrictBy ??= backup.strictBy ?? null;
        }
        Object.assign(locks, primaryLocks);
        for (const [group, entry] of Object.entries(locks)) {
            if (!isRecord(entry)) {
                throw Error("The saved lock entry for " + group + " is malformed. Nothing was changed.");
            }
        }

        return {
            memberNumber: Player.MemberNumber,
            raw,
            storageKey,
            obfuscated: raw.startsWith(SAVE_PREFIX),
            saved,
            padlock,
            locks,
            backupCopies,
            strict: padlock.strict === true || backupStrict,
            strictPermanent: padlock.strictPermanent === true || backupStrictPermanent,
            strictLockedBy: padlock.strictLockedBy ?? backupStrictLockedBy,
            strictBy: padlock.strictBy ?? backupStrictBy,
            permanentMark: Player.OnlineSharedSettings?.[PERMANENT_STRICT_MARK_KEY] === "permanent"
        };
    }

    function appearanceItemForGroup(group) {
        return (Player.Appearance || []).find(item =>
            item?.Asset?.Group?.Name === group
        ) || (typeof InventoryGet === "function" ? InventoryGet(Player, group) : null);
    }

    function backupAppearance() {
        return (Player.Appearance || []).map(item => ({
            group: item?.Asset?.Group?.Name ?? null,
            name: item?.Asset?.Name ?? null,
            property: cloneJSON(item?.Property ?? null)
        }));
    }

    function restoreAppearance(snapshot) {
        for (const savedItem of snapshot || []) {
            if (!savedItem.group) continue;
            const item = appearanceItemForGroup(savedItem.group);
            if (!item || item.Asset?.Name !== savedItem.name) continue;
            if (savedItem.property === null) delete item.Property;
            else item.Property = cloneJSON(savedItem.property);
        }
    }

    function syncOwnAppearance() {
        const inRoom = typeof ServerPlayerIsInChatRoom === "function" &&
            ServerPlayerIsInChatRoom();

        if (inRoom) {
            if (typeof ChatRoomCharacterUpdate !== "function") {
                throw Error("The room appearance-sync function is unavailable.");
            }
            ChatRoomCharacterUpdate(Player);
            return;
        }

        if (typeof ServerPlayerAppearanceSync !== "function") {
            throw Error("The account appearance-sync function is unavailable.");
        }
        ServerPlayerAppearanceSync();
    }

    // Keep using the first backup as the source of truth across repeated retries.
    // Later attempts may have already removed the saved registry and item marker.
    function findOriginalRecoveryEvidence(memberNumber) {
        const prefix = BACKUP_PREFIX + "." + memberNumber + ".";
        let selected = null;
        let selectedTime = Number.POSITIVE_INFINITY;

        try {
            for (let index = 0; index < localStorage.length; index++) {
                const key = localStorage.key(index);
                if (!key || !key.startsWith(prefix)) continue;
                const timestamp = Number(key.slice(prefix.length));
                if (!Number.isFinite(timestamp) || timestamp >= selectedTime) continue;

                const value = JSON.parse(localStorage.getItem(key));
                if (value?.memberNumber !== memberNumber ||
                    typeof value.extensionSettingsRaw !== "string" ||
                    !Array.isArray(value.appearance)) {
                    throw Error("A prior recovery backup is incomplete.");
                }
                selected = { key, value };
                selectedTime = timestamp;
            }

            if (!selected) return {
                key: null,
                byGroup: new Map(),
                releasedByGroup: new Map(),
                backupTimestamp: null
            };

            const decoded = decompressDivineSave(selected.value.extensionSettingsRaw, memberNumber);
            const original = decoded ? JSON.parse(decoded) : null;
            const originalLocks = original?.padlock?.locks ?? {};
            if (!isRecord(originalLocks)) {
                throw Error("The first recovery backup contains a malformed lock registry.");
            }

            const byGroup = new Map();
            const releasedByGroup = new Map();
            for (const oldItem of selected.value.appearance) {
                const group = oldItem?.group;
                const name = oldItem?.name;
                if (typeof group !== "string" || typeof name !== "string") continue;

                const oldProperty = oldItem.property || {};
                const oldEntry = originalLocks[group];
                const wasMarked = oldProperty.UltimatePadlock === true;
                const wasSavedLock = oldEntry?.item?.name === name &&
                    BASE_LOCKS.has(oldProperty.LockedBy);
                if (!wasMarked && !wasSavedLock) continue;

                const current = appearanceItemForGroup(group);
                if (!current || current.Asset?.Name !== name) continue;

                const currentProperty = current.Property || {};
                const stillMarked = currentProperty.UltimatePadlock === true;
                const sameOriginalBaseLock =
                    BASE_LOCKS.has(currentProperty.LockedBy) &&
                    currentProperty.LockedBy === oldProperty.LockedBy &&
                    (oldProperty.LockMemberNumber === undefined ||
                        currentProperty.LockMemberNumber === oldProperty.LockMemberNumber);

                if (stillMarked || sameOriginalBaseLock) {
                    byGroup.set(group, {
                        itemName: name,
                        lockedBy: currentProperty.LockedBy ?? null
                    });
                } else if (currentProperty.LockedBy === undefined ||
                    currentProperty.LockedBy === null) {
                    // The same item is still worn, but its Divine marker and
                    // base-lock attribution have already been cleared. Keep
                    // this separate from active lock evidence for log repair.
                    releasedByGroup.set(group, {
                        itemName: name,
                        backupTimestamp: selectedTime
                    });
                }
            }

            return { key: selected.key, byGroup, releasedByGroup, backupTimestamp: selectedTime };
        } catch (error) {
            throw Error(
                "The original recovery backup could not be checked safely: " + error.message +
                ". Nothing was changed."
            );
        }
    }

    // "released_invalid" is version-sensitive. Divine 1.29 accepts it in the
    // keyholder's missing-lock check only when AssetGet says the item asset no
    // longer exists. Never fabricate a removal receipt for a still-available asset.
    const EVENT_LOG_MAX = 60;
    const REMOVAL_EVENT_KINDS = new Set([
        "unlocked_key", "unlocked_combination", "unlocked_timer", "released_invalid"
    ]);

    // Older Lucy builds appended this text to event details. Remove it from
    // this wearer's own release events so the log uses Divine Padlock's normal
    // "Released (invalid base lock) · Group · Actor · Item" presentation.
    const LEGACY_RECOVERY_DETAIL_SUFFIX = " (Lucy's Console recovery)";

    function normalizeLegacyRecoveryDetails(state) {
        const log = state.padlock.log === undefined ? [] : state.padlock.log;
        if (!Array.isArray(log)) {
            throw Error("The saved Divine Padlock event log is malformed. Nothing was changed.");
        }

        let normalized = 0;
        for (const event of log) {
            if (event?.kind !== "released_invalid" ||
                event.by !== state.memberNumber ||
                typeof event.detail !== "string" ||
                !event.detail.endsWith(LEGACY_RECOVERY_DETAIL_SUFFIX)) continue;

            event.detail = event.detail
                .slice(0, -LEGACY_RECOVERY_DETAIL_SUFFIX.length)
                .slice(0, 80);
            normalized++;
        }
        state.padlock.log = log;
        return normalized;
    }
    const KEPT_EVENT_KINDS = new Set([
        "unlocked_key", "unlocked_combination", "unlocked_timer", "released_invalid",
        "locked", "strict_enabled", "strict_disabled", "strict_permanent",
        "strict_unpermanent", "collar_lock_on", "collar_lock_off",
        "strict_locked", "strict_unlocked", "safeword_undone"
    ]);

    function recoveryRemovalEventCanBeConfirmed(state, group, itemName) {
        // Divine 1.29's keyholder-side predicate is:
        // released_invalid => !AssetGet(wearer.AssetFamily, group, savedItemName).
        // If we cannot check the same catalog fact locally, fail closed and do
        // not write an event that the keyholder client is known to reject.
        if (!state.obfuscated) return true; // Keep the 1.28 legacy behavior.
        if (typeof AssetGet !== "function") return false;
        try {
            return !AssetGet(Player.AssetFamily, group, itemName);
        } catch {
            return false;
        }
    }

    function appendRecoveryRemovalEvents(state, groups, originalEvidence) {
        const log = state.padlock.log === undefined ? [] : state.padlock.log;
        if (!Array.isArray(log)) {
            throw Error("The saved Divine Padlock event log is malformed. Recovery stopped before saving.");
        }

        const systemTime =
            typeof CurrentTime === "number" && Number.isFinite(CurrentTime) && CurrentTime > 0
                ? CurrentTime
                : Date.now();
        const latestLogTime = log.reduce((latest, event) =>
            Number.isFinite(event?.t) ? Math.max(latest, event.t) : latest, 0);
        const timestamp = Math.max(systemTime, latestLogTime);
        let appended = 0;

        for (const group of groups) {
            if (typeof group !== "string" || !/^Item[A-Za-z0-9]{1,40}$/.test(group)) {
                throw Error("A recovered Divine Padlock group is invalid; no recovery event was written.");
            }

            const itemName =
                state.locks[group]?.item?.name ||
                originalEvidence.byGroup.get(group)?.itemName ||
                appearanceItemForGroup(group)?.Asset?.Name ||
                group;
            const detail = String(itemName).slice(0, 80);

            if (!recoveryRemovalEventCanBeConfirmed(state, group, itemName)) continue;

            log.push({
                t: timestamp,
                kind: "released_invalid",
                group,
                by: state.memberNumber,
                detail
            });
            appended++;

            // Match Divine Padlock's event-log retention: routine entries
            // are evicted first, while removal and strict-state events are kept.
            while (log.length > EVENT_LOG_MAX) {
                const routineIndex = log.findIndex(event => !KEPT_EVENT_KINDS.has(event?.kind));
                log.splice(routineIndex < 0 ? 0 : routineIndex, 1);
            }
        }

        state.padlock.log = log;
        return appended;
    }

    // Repair a prior Lucy recovery only when its original backup proves the
    // exact item/group, the same item is still worn and now unlocked, its registry
    // entry is absent, and no recognised removal event was recorded after the backup.
    function findPriorRecoveryGroups(state, originalEvidence, wantedGroup) {
        const log = Array.isArray(state.padlock.log) ? state.padlock.log : [];
        return [...(originalEvidence.releasedByGroup || new Map())]
            .filter(([group, evidence]) => {
                if (wantedGroup && LC.convertGroup(group) !== wantedGroup) return false;
                if (Object.prototype.hasOwnProperty.call(state.locks, group)) return false;

                const item = appearanceItemForGroup(group);
                if (!item || item.Asset?.Name !== evidence.itemName) return false;
                const property = item.Property || {};
                if (property.UltimatePadlock === true ||
                    (property.LockedBy !== undefined && property.LockedBy !== null)) return false;
                if (!recoveryRemovalEventCanBeConfirmed(state, group, evidence.itemName)) return false;

                const alreadyRecorded = log.some(event =>
                    event?.group === group &&
                    REMOVAL_EVENT_KINDS.has(event.kind) &&
                    Number.isFinite(event.t) &&
                    event.t >= evidence.backupTimestamp
                );
                return !alreadyRecorded;
            })
            .map(([group]) => group);
    }

    // Emergency recovery applies only to Player. It must be run after Divine Padlock
    // has been disabled and the tab reloaded, so its private hooks/watchers are absent.
    // It unlocks identified Divine Padlock items but deliberately leaves the restraints worn.
    LC.recoverDivinePadlock = function (requestedGroup = null) {
        assertDivinePadlockDisabled();

        const state = readOwnRecoveryData();
        const wantedGroup = requestedGroup ? LC.convertGroup(requestedGroup) : null;
        const markedGroups = (Player.Appearance || [])
            .filter(item => item?.Property?.UltimatePadlock === true)
            .map(item => item.Asset?.Group?.Name)
            .filter(Boolean);

        const originalEvidence = findOriginalRecoveryEvidence(state.memberNumber);
        const candidates = new Set([
            ...Object.keys(state.locks),
            ...markedGroups,
            ...originalEvidence.byGroup.keys()
        ]);
        const groups = [...candidates].filter(group =>
            !wantedGroup || LC.convertGroup(group) === wantedGroup
        );

        const hasStrictState = state.strict || state.strictPermanent ||
            state.strictLockedBy !== null || state.strictBy !== null || state.permanentMark;

        if (groups.length === 0 && !hasStrictState) {
            const priorRecoveryGroups = findPriorRecoveryGroups(state, originalEvidence, wantedGroup);
            if (priorRecoveryGroups.length > 0) {
                if (typeof ServerPlayerExtensionSettingsSync !== "function") {
                    throw Error("ServerPlayerExtensionSettingsSync is unavailable. Nothing was changed.");
                }

                const repairBackupKey =
                    "lucyDivineRecoveryLogRepairBackup." + state.memberNumber + "." + Date.now();
                try {
                    localStorage.setItem(repairBackupKey, JSON.stringify({
                        createdAt: new Date().toISOString(),
                        memberNumber: state.memberNumber,
                        extensionSettingsRaw: state.raw,
                        groups: priorRecoveryGroups
                    }));
                } catch (error) {
                    throw Error("Could not back up the current Divine Padlock log. Nothing was changed: " + error.message);
                }

                const recoveryLogEntries = appendRecoveryRemovalEvents(state, priorRecoveryGroups, originalEvidence);
                let updatedRaw;
                try {
                    updatedRaw = compressDivineSave(JSON.stringify(state.saved), state.memberNumber, state.obfuscated);
                    const verificationText = updatedRaw ? decompressDivineSave(updatedRaw, state.memberNumber) : null;
                    const verification = verificationText ? JSON.parse(verificationText) : null;
                    const verifiedLog = verification?.padlock?.log;
                    const verified = Array.isArray(verifiedLog) && priorRecoveryGroups.every(group => {
                        const expectedItemName = originalEvidence.releasedByGroup.get(group)?.itemName;
                        const expectedDetail = String(expectedItemName || group).slice(0, 80);
                        return verifiedLog.some(event =>
                            event?.group === group &&
                            event.kind === "released_invalid" &&
                            event.by === state.memberNumber &&
                            event.detail === expectedDetail
                        );
                    });
                    if (!verified) throw Error("The repaired recovery log failed verification.");
                } catch (error) {
                    throw Error("Could not encode or verify the repaired recovery log. Original settings remain unchanged: " + error.message);
                }

                Player.ExtensionSettings[state.storageKey] = updatedRaw;
                try {
                    ServerPlayerExtensionSettingsSync(state.storageKey);
                } catch (error) {
                    Player.ExtensionSettings[state.storageKey] = state.raw;
                    throw Error("Log repair sync failed; original local settings restored: " + error.message);
                }

                console.info("[Lucy's Console] Repaired missing keyholder-facing recovery records:", priorRecoveryGroups);
                console.info("Recognised recovery events recorded:", recoveryLogEntries);
                console.info("Backup:", "localStorage." + repairBackupKey);
                LC.report(true);
                setRecoveryStatus("previous Lucy recovery records repaired — refreshing to sync the log");
                setTimeout(() => location.reload(), 1600);
                return;
            }

            const normalizedLegacyEvents = normalizeLegacyRecoveryDetails(state);
            if (normalizedLegacyEvents > 0) {
                if (typeof ServerPlayerExtensionSettingsSync !== "function") {
                    throw Error("ServerPlayerExtensionSettingsSync is unavailable. Nothing was changed.");
                }

                const formatBackupKey =
                    "lucyDivineRecoveryLogFormatBackup." + state.memberNumber + "." + Date.now();
                try {
                    localStorage.setItem(formatBackupKey, JSON.stringify({
                        createdAt: new Date().toISOString(),
                        memberNumber: state.memberNumber,
                        extensionSettingsRaw: state.raw,
                        normalizedEvents: normalizedLegacyEvents
                    }));
                } catch (error) {
                    throw Error("Could not back up the current Divine Padlock log. Nothing was changed: " + error.message);
                }

                let updatedRaw;
                try {
                    updatedRaw = compressDivineSave(JSON.stringify(state.saved), state.memberNumber, state.obfuscated);
                    const verificationText = updatedRaw ? decompressDivineSave(updatedRaw, state.memberNumber) : null;
                    const verification = verificationText ? JSON.parse(verificationText) : null;
                    const verifiedLog = verification?.padlock?.log;
                    const hasLegacySuffix = Array.isArray(verifiedLog) && verifiedLog.some(event =>
                        event?.kind === "released_invalid" &&
                        event.by === state.memberNumber &&
                        typeof event.detail === "string" &&
                        event.detail.endsWith(LEGACY_RECOVERY_DETAIL_SUFFIX)
                    );
                    if (!Array.isArray(verifiedLog) || hasLegacySuffix) {
                        throw Error("The normal-format recovery log failed verification.");
                    }
                } catch (error) {
                    throw Error("Could not encode or verify the normal-format recovery log. Original settings remain unchanged: " + error.message);
                }

                Player.ExtensionSettings[state.storageKey] = updatedRaw;
                try {
                    ServerPlayerExtensionSettingsSync(state.storageKey);
                } catch (error) {
                    Player.ExtensionSettings[state.storageKey] = state.raw;
                    throw Error("Log format sync failed; original local settings restored: " + error.message);
                }

                console.info("[Lucy's Console] Normalised previous recovery log entries:", normalizedLegacyEvents);
                console.info("Backup:", "localStorage." + formatBackupKey);
                LC.report(true);
                setRecoveryStatus("recovery log updated to normal Divine Padlock format — refreshing");
                setTimeout(() => location.reload(), 1600);
                return;
            }

            console.info(
                "[Lucy's Console] Divine Padlock recovery verified clean: no registered lock groups, " +
                "strict flags or permanent-strict marker remain."
            );
            LC.report(true);
            setRecoveryStatus("verified clean — no Divine Padlock locks or strict marker found");
            return;
        }

        // Build a plan before changing anything. An item is eligible only when
        // it carries Divine Padlock's marker, or matches its saved item name and
        // one of the base-lock types used by the mod.
        const plan = [];
        const skipped = [];
        for (const group of groups) {
            const entry = state.locks[group];
            const item = appearanceItemForGroup(group);

            if (!item) {
                plan.push({ group, item: null, staleEntry: !!entry });
                continue;
            }

            const property = item.Property || {};
            const marked = property.UltimatePadlock === true;
            const savedName = entry?.item?.name;
            const matchesSavedLock =
                typeof savedName === "string" &&
                item.Asset?.Name === savedName &&
                BASE_LOCKS.has(property.LockedBy);

            const backupIdentified = originalEvidence.byGroup.has(group) &&
                originalEvidence.byGroup.get(group).itemName === item.Asset?.Name;

            if (!marked && !matchesSavedLock && !backupIdentified) {
                skipped.push({
                    group,
                    item: item.Asset?.Name ?? "(unknown item)",
                    reason: "Not positively identified as a Divine Padlock item; left unchanged."
                });
                continue;
            }

            plan.push({ group, item, marked, matchesSavedLock, backupIdentified });
        }

        const sharedSettings = Player.OnlineSharedSettings;
        const markerPresent = sharedSettings?.[PERMANENT_STRICT_MARK_KEY] === "permanent";
        const initialAppearanceBackup = backupAppearance();

        const inRoom = typeof ServerPlayerIsInChatRoom === "function" &&
            ServerPlayerIsInChatRoom();
        const appearanceMayChange = plan.some(entry => entry.item);
        if (typeof ServerPlayerExtensionSettingsSync !== "function") {
            throw Error("ServerPlayerExtensionSettingsSync is unavailable. Nothing was changed.");
        }
        if (markerPresent &&
            (typeof ServerAccountUpdate === "undefined" ||
             typeof ServerAccountUpdate.QueueData !== "function")) {
            throw Error("Shared account-settings sync is unavailable. Nothing was changed.");
        }
        if (appearanceMayChange) {
            if (inRoom && typeof ChatRoomCharacterUpdate !== "function") {
                throw Error("Room appearance sync is unavailable. Nothing was changed.");
            }
            if (!inRoom && typeof ServerPlayerAppearanceSync !== "function") {
                throw Error("Account appearance sync is unavailable. Nothing was changed.");
            }
        }

        const backupKey = BACKUP_PREFIX + "." + state.memberNumber + "." + Date.now();
        const backup = {
            createdAt: new Date().toISOString(),
            memberNumber: state.memberNumber,
            extensionSettingsRaw: state.raw,
            permanentStrictMarker: markerPresent ? "permanent" : null,
            appearance: initialAppearanceBackup
        };

        try {
            localStorage.setItem(backupKey, JSON.stringify(backup));
        } catch (error) {
            throw Error("Could not save the recovery backup. Nothing was changed: " + error.message);
        }

        const recovered = [];
        const failed = [];
        let appearanceChanged = false;
        let backupWrites = [];

        try {
            for (const entry of plan) {
                const group = entry.group;

                if (!entry.item) {
                    recovered.push(group);
                    continue;
                }

                let item = appearanceItemForGroup(group);
                if (!item) {
                    recovered.push(group);
                    continue;
                }

                // Try the normal game unlock first. The Divine Padlock addon is
                // already confirmed unloaded; the marker-based fallback removes
                // only the lock metadata belonging to this identified item.
                if (item.Property?.LockedBy && typeof InventoryUnlock === "function") {
                    try {
                        InventoryUnlock(Player, group);
                    } catch (error) {
                        console.warn(
                            "[Lucy's Console] InventoryUnlock did not complete for " + group +
                            "; using the identified-item cleanup fallback.",
                            error
                        );
                    }
                }

                item = appearanceItemForGroup(group);
                if (!item) {
                    recovered.push(group);
                    appearanceChanged = true;
                    continue;
                }

                if (entry.marked || entry.matchesSavedLock || entry.backupIdentified) {
                    if (item.Property) {
                        delete item.Property.LockedBy;
                        delete item.Property.LockMemberNumber;
                        delete item.Property.UltimatePadlock;
                    }
                }

                const stillLocked = item.Property?.LockedBy !== undefined &&
                    item.Property?.LockedBy !== null;
                const stillMarked = item.Property?.UltimatePadlock === true;

                if (stillLocked || stillMarked) {
                    failed.push({
                        group,
                        item: item.Asset?.Name ?? "(unknown item)",
                        reason: "The identified lock metadata remained after the cleanup attempt."
                    });
                    continue;
                }

                recovered.push(group);
                appearanceChanged = true;
            }

            const nextLocks = { ...state.locks };
            for (const group of recovered) delete nextLocks[group];
            state.padlock.locks = nextLocks;

            if (Array.isArray(state.padlock.synced)) {
                state.padlock.synced = state.padlock.synced
                    .map(config => {
                        if (!isRecord(config)) return config;
                        const groupNames = Array.isArray(config.groupNames)
                            ? config.groupNames.filter(group => !recovered.includes(group))
                            : [];
                        return { ...config, groupNames };
                    })
                    .filter(config =>
                        !isRecord(config) ||
                        !Array.isArray(config.groupNames) ||
                        config.groupNames.length > 0
                    );
            }

            const remainingGroups = Object.keys(nextLocks);
            const markedRemain = (Player.Appearance || []).some(item =>
                item?.Property?.UltimatePadlock === true
            );
            const unrecoveredBackupGroups = [...originalEvidence.byGroup.keys()]
                .filter(group => !recovered.includes(group));
            const clearGlobalStrict =
                remainingGroups.length === 0 &&
                !markedRemain &&
                failed.length === 0 &&
                unrecoveredBackupGroups.length === 0;

            if (clearGlobalStrict) {
                for (const field of [
                    "strict",
                    "strictSince",
                    "strictBy",
                    "strictByName",
                    "strictPermanent",
                    "strictLockedBy",
                    "strictLockedByName"
                ]) {
                    delete state.padlock[field];
                }
                if (isRecord(Player.OnlineSharedSettings)) {
                    delete Player.OnlineSharedSettings[PERMANENT_STRICT_MARK_KEY];
                }
            }

            if (recovered.length === 0 && !clearGlobalStrict) {
                restoreAppearance(initialAppearanceBackup);
                console.warn("[Lucy's Console] No Divine Padlock groups could be safely recovered.", skipped, failed);
                LC.report(false);
                setRecoveryStatus("no eligible Divine Padlock items found — nothing was changed");
                return;
            }

            const recoveryLogEntries = appendRecoveryRemovalEvents(state, recovered, originalEvidence);
            const updatedRaw = compressDivineSave(JSON.stringify(state.saved), state.memberNumber, state.obfuscated);
            if (typeof updatedRaw !== "string" || !updatedRaw) {
                throw Error("The recovered settings could not be encoded.");
            }
            const verificationText = decompressDivineSave(updatedRaw, state.memberNumber);
            const verification = verificationText ? JSON.parse(verificationText) : null;
            if (!isRecord(verification?.padlock?.locks) ||
                recovered.some(group => Object.prototype.hasOwnProperty.call(verification.padlock.locks, group))) {
                throw Error("The updated lock registry failed its verification check.");
            }

            // 1.29 merges its redundant Vq7Lb backup copies back into the live
            // storage on load. Remove the recovered registry/synced references
            // from every existing copy before syncing, or those locks return.
            backupWrites = prepareBackupWrites(state.memberNumber, recovered, clearGlobalStrict);
            if (backupWrites.some(write => write.kind === "online") &&
                (typeof ServerAccountUpdate === "undefined" ||
                 typeof ServerAccountUpdate.QueueData !== "function")) {
                throw Error("OnlineSettings backup sync is unavailable; no recovery data was changed.");
            }

            Player.ExtensionSettings[state.storageKey] = updatedRaw;
            if (clearGlobalStrict && isRecord(Player.OnlineSharedSettings)) {
                delete Player.OnlineSharedSettings[PERMANENT_STRICT_MARK_KEY];
            }
            applyBackupWrites(backupWrites);

            ServerPlayerExtensionSettingsSync(state.storageKey);
            const extensionBackupKeys = [...new Set(backupWrites
                .filter(write => write.kind === "extension")
                .map(write => write.key))];
            for (const key of extensionBackupKeys) ServerPlayerExtensionSettingsSync(key);
            if (backupWrites.some(write => write.kind === "online")) {
                ServerAccountUpdate.QueueData({ OnlineSettings: Player.OnlineSettings }, true);
            }
            if (clearGlobalStrict && markerPresent) {
                ServerAccountUpdate.QueueData({
                    OnlineSharedSettings: Player.OnlineSharedSettings
                });
            }
            if (appearanceChanged) {
                if (typeof CharacterRefresh === "function") CharacterRefresh(Player, true, false);
                syncOwnAppearance();
            }

            console.group("[Lucy's Console] Divine Padlock emergency recovery");
            console.log("Player member number:", state.memberNumber);
            console.log("Recovered groups:", recovered);
            console.log("Remaining registered groups:", remainingGroups);
            console.log("Global strict state cleared:", clearGlobalStrict);
            console.log("Recognised recovery events recorded:", recoveryLogEntries);
            const keyholderUnconfirmedGroups = state.obfuscated
                ? recovered.length - recoveryLogEntries
                : 0;
            console.log("1.29 groups without a keyholder-confirmable release event:", keyholderUnconfirmedGroups);
            if (keyholderUnconfirmedGroups > 0) {
                console.warn(
                    "[Lucy's Console] Local Divine Padlock data was cleared, but a keyholder running 1.29 " +
                    "can still classify this as a missing lock while the item asset exists and may re-lock it. " +
                    "The original keyholder must authorise the release; Lucy cannot make their client accept " +
                    "an invalid removal event."
                );
            }
            console.log("Permanent strict shared marker cleared:", clearGlobalStrict && markerPresent);
            console.log("Backup:", "localStorage." + backupKey);
            console.log("Original verification backup:", originalEvidence.key || "(none found)");
            if (skipped.length) console.table(skipped);
            if (failed.length) console.table(failed);
            console.info(
                "Recovery updates were submitted for this player's settings and appearance. " +
                "The worn restraint items were left in place; only their identified padlock metadata was removed."
            );
            console.groupEnd();

            LC.report(failed.length === 0 && skipped.length === 0);
            setRecoveryStatus(keyholderUnconfirmedGroups > 0
                ? "local recovery submitted — a Divine 1.29 keyholder may re-lock this item; authorised release required"
                : "recovery submitted — reloading; reopen Lucy and run /divinepadlock free self to verify");
            setTimeout(() => location.reload(), 1600);
        } catch (error) {
            Player.ExtensionSettings[state.storageKey] = state.raw;
            restoreBackupWrites(backupWrites);
            restoreAppearance(initialAppearanceBackup);
            if (markerPresent && isRecord(Player.OnlineSharedSettings)) {
                Player.OnlineSharedSettings[PERMANENT_STRICT_MARK_KEY] = "permanent";
            }
            throw Error(
                "Recovery stopped after a synchronous error. The original local settings and appearance " +
                "were restored where possible. Backup: localStorage." + backupKey + ". " + error.message
            );
        }
    };

    const LOG_DURATION_UNITS = Object.freeze({
        s: 1_000,
        m: 60_000,
        h: 60 * 60_000,
        d: 24 * 60 * 60_000,
        w: 7 * 24 * 60 * 60_000
    });

    function parseLogClearDuration(value) {
        if (value === undefined) return null;
        const match = /^([1-9][0-9]*)([smhdw])$/i.exec(String(value).trim());
        if (!match) {
            throw Error(
                "Invalid log-clear time. Use a positive duration such as 30m, 12h, 1d or 1w. " +
                "Omit the time to clear the entire log."
            );
        }
        const amount = Number(match[1]);
        const unit = match[2].toLowerCase();
        const durationMs = amount * LOG_DURATION_UNITS[unit];
        if (!Number.isSafeInteger(durationMs) || durationMs <= 0) {
            throw Error("That log-clear duration is too large or invalid.");
        }
        return { label: String(amount) + unit, durationMs };
    }

    // Clear only the wearer's stored event log. Divine Padlock must be disabled:
    // its active anti-cheat watcher restores externally edited save data.
    LC.clearDivineLog = function (durationInput) {
        const duration = parseLogClearDuration(durationInput);
        assertDivinePadlockDisabled();

        const state = readOwnRecoveryData();
        const log = state.padlock.log === undefined ? [] : state.padlock.log;
        if (!Array.isArray(log)) {
            throw Error("The saved Divine Padlock event log is malformed. Nothing was changed.");
        }

        const now =
            typeof CurrentTime === "number" && Number.isFinite(CurrentTime) && CurrentTime > 0
                ? CurrentTime
                : Date.now();
        const cutoff = duration ? now - duration.durationMs : null;
        const remaining = duration
            ? log.filter(event =>
                !Number.isFinite(event?.t) || event.t < cutoff || event.t > now
            )
            : [];
        const removedCount = log.length - remaining.length;

        if (removedCount === 0) {
            const scope = duration ? "from the last " + duration.label : "in the log";
            console.info("[Lucy's Console] No Divine Padlock log entries found " + scope + ".");
            LC.report(true);
            setRecoveryStatus("no matching log entries — nothing to clear");
            return;
        }

        if (typeof ServerPlayerExtensionSettingsSync !== "function") {
            throw Error("ServerPlayerExtensionSettingsSync is unavailable. Nothing was changed.");
        }

        const backupKey =
            "lucyDivineLogClearBackup." + state.memberNumber + "." + Date.now();
        try {
            localStorage.setItem(backupKey, JSON.stringify({
                createdAt: new Date().toISOString(),
                memberNumber: state.memberNumber,
                mode: duration ? duration.label : "all",
                durationMs: duration?.durationMs ?? null,
                cutoff,
                now,
                removedEvents: removedCount,
                originalEventCount: log.length,
                extensionSettingsRaw: state.raw
            }));
        } catch (error) {
            throw Error("Could not back up the original Divine Padlock log. Nothing was changed: " + error.message);
        }

        state.padlock.log = remaining;
        let updatedRaw;
        try {
            updatedRaw = compressDivineSave(JSON.stringify(state.saved), state.memberNumber, state.obfuscated);
            const verificationText = updatedRaw ? decompressDivineSave(updatedRaw, state.memberNumber) : null;
            const verification = verificationText ? JSON.parse(verificationText) : null;
            const verifiedLog = verification?.padlock?.log;
            if (!Array.isArray(verifiedLog) ||
                JSON.stringify(verifiedLog) !== JSON.stringify(remaining)) {
                throw Error("The updated event log did not match the requested clear operation.");
            }
        } catch (error) {
            throw Error(
                "Could not encode or verify the cleared Divine Padlock log. " +
                "The original saved settings remain unchanged: " + error.message
            );
        }

        Player.ExtensionSettings[state.storageKey] = updatedRaw;
        try {
            ServerPlayerExtensionSettingsSync(state.storageKey);
        } catch (error) {
            Player.ExtensionSettings[state.storageKey] = state.raw;
            throw Error("Log-clear sync failed; the original local settings were restored: " + error.message);
        }

        console.group("[Lucy's Console] Divine Padlock log clear");
        console.log("Player member number:", state.memberNumber);
        console.log("Scope:", duration ? "last " + duration.label : "entire log");
        console.log("Entries cleared:", removedCount);
        console.log("Entries retained:", remaining.length);
        if (duration) {
            console.log("Cutoff:", new Date(cutoff).toISOString());
            console.log("Un-timestamped and future-dated entries were retained.");
        }
        console.log("Backup:", "localStorage." + backupKey);
        console.groupEnd();

        LC.report(true);
        setRecoveryStatus(
            "cleared " + removedCount + " Divine Padlock log entries — refreshing to sync"
        );
        setTimeout(() => location.reload(), 1600);
    };
})(window.LucysConsole);

/* ===== src/escapes/dogs.js ===== */
(function(LC){"use strict";
    LC.recoverDOGS = function(requestedGroup = null) {
        const character = Player;
        const KEY = "DOGS";
        const BACKUP_KEY = "lucyDogsRecoveryBackup";
        const BASE_LOCKS = new Set([
            "ExclusivePadlock",
            "LoversPadlock",
            "OwnerPadlock"
        ]);

        if (!character?.ExtensionSettings) {
            throw Error("Player extension settings are unavailable.");
        }
        if (
            typeof LZString?.decompressFromBase64 !== "function" ||
            typeof LZString?.compressToBase64 !== "function"
        ) {
            throw Error("LZString compression functions are unavailable; nothing was changed.");
        }
        if (typeof ServerPlayerExtensionSettingsSync !== "function") {
            throw Error("ServerPlayerExtensionSettingsSync is unavailable; nothing was changed.");
        }
        if (typeof InventoryGet !== "function") {
            throw Error("InventoryGet is unavailable; nothing was changed.");
        }

        const raw = character.ExtensionSettings[KEY];
        if (typeof raw !== "string" || !raw) {
            throw Error("DOGS saved storage was not found. Nothing was changed.");
        }

        let data;
        try {
            const decoded = LZString.decompressFromBase64(raw);
            if (!decoded) throw Error("Empty decompressed storage.");
            data = JSON.parse(decoded);
        } catch (error) {
            throw Error("DOGS saved storage could not be decoded: " + error.message + ". Nothing was changed.");
        }

        const dogs = data?.deviousPadlock;
        if (!dogs || typeof dogs !== "object" || Array.isArray(dogs)) {
            throw Error("DOGS storage has no valid deviousPadlock section; nothing was changed.");
        }

        const itemGroups = dogs.itemGroups;
        if (itemGroups !== undefined &&
            (!itemGroups || typeof itemGroups !== "object" || Array.isArray(itemGroups))) {
            throw Error("DOGS itemGroups registry is malformed; nothing was changed.");
        }

        // DOGS identifies current locks through its saved group registry and
        // the live item markers. Include either source so stale/orphaned
        // registry entries and marked worn locks can both be recovered.
        const candidates = new Set(Object.keys(itemGroups || {}));
        for (const appearanceItem of character.Appearance || []) {
            const property = appearanceItem?.Property;
            const hasDOGSMarker =
                property?.IsDeviousLock === true ||
                (typeof property?.LockMessage === "string" &&
                    property.LockMessage.startsWith("\u200b"));
            if (!hasDOGSMarker || !BASE_LOCKS.has(property?.LockedBy)) continue;
            const group = appearanceItem.Asset?.Group?.Name;
            if (group) candidates.add(group);
        }

        let groups = [...candidates];
        if (requestedGroup) {
            const wantedGroup = LC.convertGroup(requestedGroup);
            groups = groups.filter(group => LC.convertGroup(group) === wantedGroup);
        }

        if (!groups.length) {
            console.log("[Lucy's Console] No matching DOGS padlock registry entries or marked items were found.");
            LC.report(true);
            return;
        }

        // Preserve the exact compressed DOGS settings before any live or
        // saved state is changed, matching the Divine recovery's backup-first flow.
        try {
            localStorage.setItem(BACKUP_KEY, raw);
        } catch (error) {
            throw Error("Could not create the DOGS recovery backup; nothing was changed: " + error.message);
        }

        const removedGroups = [];
        const failedGroups = [];

        for (const group of groups) {
            const item = InventoryGet(character, group);
            const entry = itemGroups?.[group];

            if (item) {
                const property = item.Property;
                const hasDOGSMarker =
                    property?.IsDeviousLock === true ||
                    (typeof property?.LockMessage === "string" &&
                        property.LockMessage.startsWith("\u200b"));
                const hasDOGSBaseLock = BASE_LOCKS.has(property?.LockedBy);
                const matchesSavedItem =
                    entry?.item?.name === item.Asset?.Name && hasDOGSBaseLock;

                // Do not touch an unrelated vanilla lock or restraint merely
                // because it occupies a group that once had a DOGS entry.
                if (!(hasDOGSMarker && hasDOGSBaseLock) && !matchesSavedItem) {
                    failedGroups.push({
                        group,
                        reason: "The worn item is not positively identified as the saved DOGS padlock; it was left unchanged."
                    });
                    continue;
                }

                // The current DOGS source shows why the old implementation
                // failed: InventoryUnlock's hook checks its live in-memory
                // registry, which is not the parsed ExtensionSettings object.
                // Clear only the vanilla lock attribution and DOGS markers
                // on this positively identified item. This is the live-item
                // equivalent of DOGS' own cleanup after its registry entry is removed.
                if (property) {
                    if (hasDOGSBaseLock) {
                        delete property.LockedBy;
                        delete property.LockMemberNumber;
                    }
                    delete property.IsDeviousLock;
                    delete property.HonestLock;
                    if (typeof property.LockMessage === "string" &&
                        property.LockMessage.startsWith("\u200b")) {
                        const remainingMessage = property.LockMessage.slice(1);
                        if (remainingMessage) property.LockMessage = remainingMessage;
                        else delete property.LockMessage;
                    }
                }

                if (BASE_LOCKS.has(property?.LockedBy)) {
                    failedGroups.push({
                        group,
                        reason: "The DOGS base-lock attribution remained after cleanup; the registry entry was retained."
                    });
                    continue;
                }
            }

            removedGroups.push(group);
        }

        if (!removedGroups.length) {
            console.warn("[Lucy's Console] DOGS recovery made no changes.", failedGroups);
            console.log("Backup:", "localStorage." + BACKUP_KEY);
            LC.report(false);
            return;
        }

        // Remove the recovered registry entries and their shared group links.
        // Keep profiles, global DOGS settings and every unrelated group intact.
        for (const group of removedGroups) {
            if (dogs.itemGroups) delete dogs.itemGroups[group];
        }
        if (dogs.itemGroups && Object.keys(dogs.itemGroups).length === 0) {
            delete dogs.itemGroups;
        }

        if (Array.isArray(dogs.synced)) {
            dogs.synced = dogs.synced
                .map(config => {
                    if (!config || typeof config !== "object") return config;
                    const groupNames = Array.isArray(config.groupNames)
                        ? config.groupNames.filter(group => !removedGroups.includes(group))
                        : [];
                    return { ...config, groupNames };
                })
                .filter(config =>
                    !config || typeof config !== "object" ||
                    !Array.isArray(config.groupNames) ||
                    config.groupNames.length > 0
                );
        }

        let updatedRaw;
        try {
            updatedRaw = LZString.compressToBase64(JSON.stringify(data));
            if (typeof updatedRaw !== "string" || !updatedRaw) {
                throw Error("Compression returned empty storage.");
            }
        } catch (error) {
            throw Error("Could not encode the recovered DOGS storage. Original backup: localStorage." + BACKUP_KEY + ". Error: " + error.message);
        }

        character.ExtensionSettings[KEY] = updatedRaw;
        ServerPlayerExtensionSettingsSync(KEY);

        // Do not call ChatRoomCharacterUpdate here: DOGS keeps a separate
        // in-memory registry and its appearance-change hooks can restore a
        // lock before a reload has rebuilt that registry from the cleaned data.
        // Push the already-cleaned appearance, then reload immediately.
        if (typeof ServerPlayerAppearanceSync === "function") {
            ServerPlayerAppearanceSync();
        }

        console.log("=== DOGS SELF-RECOVERY ===");
        console.table(removedGroups.map(group => ({
            group,
            registryEntryRemoved: true,
            liveDOGSMarkersRemoved: true
        })));
        if (failedGroups.length) console.table(failedGroups);
        console.log("Recovered groups:", removedGroups);
        console.log("Groups not recovered:", failedGroups.length);
        console.log("DOGS profiles and unrelated settings were preserved.");
        console.log("Backup:", "localStorage." + BACKUP_KEY);
        console.log("Reloading so DOGS rebuilds its runtime registry from the cleaned settings.");

        LC.report(failedGroups.length === 0);
        location.reload();
    };
})(window.LucysConsole);

/* ===== src/commands/free-self.js ===== */
(function(LC){"use strict";
    LC.freeSelf = function() {
        const groups = new Set(
            (Player.Appearance || [])
                .filter(a =>
                    a.Asset?.Group?.IsRestraint ||
                    a.Asset?.Group?.Category === "Item" ||
                    a.Property?.LockedBy
                )
                .map(a => a.Asset?.Group?.Name)
                .filter(Boolean)
        );

        let removed = 0;

        for (const group of groups) {
            const item = InventoryGet(Player, group);
            if (!item) continue;

            try {
                InventoryUnlock(Player, group);
            } catch (e) {
                console.warn(
                    "[Lucy's Console] Unlock attempt failed:",
                    group,
                    e
                );
            }

            InventoryRemove(Player, group);
            removed++;

            console.log(
                "Removed:",
                item.Asset.Name,
                "from",
                group
            );
        }

        if (typeof ServerPlayerAppearanceSync === "function")
            ServerPlayerAppearanceSync();

        if (typeof ChatRoomCharacterUpdate === "function")
            ChatRoomCharacterUpdate(Player);

        console.log("Done. Removed", removed, "items.");
        LC.report(true);
    };
})(window.LucysConsole);

/* ===== src/core/commands.js ===== */
(function(LC){"use strict";LC.run=function(){try{const value=LC.inputElement.value.trim();if(value==="?help"){LC.showHelp();return}const p=value.split(/\s+/),c=p[0]?.toLowerCase(),a=p[1]?.toLowerCase(),s=p[2]?.toLowerCase();if(c==="/free"){if(p.length!==2||a!=="self")throw Error("Use /free self");LC.freeSelf();return}if(c==="/dogs"&&a==="free"){if(p.length===3&&s==="self"){LC.recoverDOGS();return}if(p.length===4&&s!=="self"&&p[3].toLowerCase()==="self"){LC.recoverDOGS(p[2]);return}throw Error("Use /dogs free self OR /dogs free {body_part} self")}if(c==="/heartlock"&&a==="free"){if(p.length===3&&s==="self"){LC.recoverHeartLock();return}if(p.length===4&&s!=="self"&&p[3].toLowerCase()==="self"){LC.recoverHeartLock(p[2]);return}throw Error("Use /heartlock free self OR /heartlock free {body_part} self")}if(c==="/divinepadlock"&&a==="log"){if(s!=="clear"||(p.length!==3&&p.length!==4))throw Error("Use /divinepadlock log clear [duration: 30m, 12h, 1d, 1w]");LC.clearDivineLog(p[3]);return}if(c==="/divinepadlock"&&a==="free"){if(p.length===3&&s==="self"){LC.recoverDivinePadlock();return}if(p.length===4&&p[3].toLowerCase()==="self"){LC.recoverDivinePadlock(p[2]);return}throw Error("Use /divinepadlock free self OR /divinepadlock free {body_part} self")}if(p.length!==4||c!=="/heartlock")throw Error("Invalid command format");LC.applyHeartLock(p)}catch(e){console.error("[Lucy's Console]",e);LC.report(false)}};})(window.LucysConsole);

/* ===== src/ui/menu.js ===== */
(function (LC) {
    "use strict";

    const ID = "lucys-console";
    const STYLE_ID = ID + "-style";
    const HELP_ID = ID + "-help";

    function makeDraggable(element, handle) {
        let drag = null;
        handle.addEventListener("pointerdown", event => {
            if (event.target.closest("button")) return;
            const rect = element.getBoundingClientRect();
            drag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
            if (typeof handle.setPointerCapture === "function") handle.setPointerCapture(event.pointerId);
        });
        handle.addEventListener("pointermove", event => {
            if (!drag) return;
            element.style.left = (drag.left + event.clientX - drag.x) + "px";
            element.style.top = (drag.top + event.clientY - drag.y) + "px";
        });
        const stop = () => { drag = null; };
        handle.addEventListener("pointerup", stop);
        handle.addEventListener("pointercancel", stop);
    }

    function showHelp() {
        document.getElementById(HELP_ID)?.remove();
        const help = document.createElement("div");
        help.id = HELP_ID;
        help.innerHTML = [
            '<div class="lc-head"><strong>Lucys Console — Help</strong><button data-action="close" type="button">×</button></div>',
            '<div class="lc-format">',
            '/heartlock {body_part} {owner_id} {target_id}<br><br>',
            '/heartlock free self<br><br>/heartlock free {body_part} self<br><br>',
            '/divinepadlock free self (disable Divine Padlock and reload first)<br><br>',
            '/divinepadlock free {body_part} self<br><br>',
            '/divinepadlock log clear (clear the entire log; disable Divine Padlock and reload first)<br><br>',
            '/divinepadlock log clear 1d (last 24 hours; s/m/h/d/w)<br><br>',
            '/dogs free self<br><br>',
            '/dogs free {body_part} self<br><br>/free self</div>'
        ].join("");
        (document.body || document.documentElement).appendChild(help);
        help.querySelector('[data-action="close"]').onclick = () => help.remove();
        makeDraggable(help, help.querySelector(".lc-head"));
    }

    function mountMenu() {
        document.getElementById(ID)?.remove();
        document.getElementById(STYLE_ID)?.remove();
        document.getElementById(HELP_ID)?.remove();

        const host = document.body || document.documentElement;
        const styleHost = document.head || host || document.documentElement;
        if (!host || !styleHost) throw Error("The page DOM is not ready (document body/root is missing).");

        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent =
            "#lucys-console,#lucys-console-help{position:fixed!important;z-index:2147483647!important;" +
            "display:block;visibility:visible!important;opacity:1!important;pointer-events:auto!important;" +
            "background:#292d33;color:white;border:1px solid #68717d;border-radius:9px;padding:8px;" +
            "box-sizing:border-box;font:13px Arial,sans-serif;user-select:none;box-shadow:0 4px 18px #000b}" +
            "#lucys-console{top:100px!important;left:100px!important;width:430px!important;min-height:76px}" +
            "#lucys-console *,#lucys-console-help *{box-sizing:border-box}" +
            "#lucys-console .lc-head,#lucys-console-help .lc-head{display:flex;align-items:center;" +
            "justify-content:space-between;min-height:24px;cursor:grab;margin-bottom:7px}" +
            "#lucys-console .lc-buttons{display:flex;gap:5px}" +
            "#lucys-console button,#lucys-console-help button{color:white;background:#414750;border:0;" +
            "border-radius:5px;cursor:pointer;padding:5px 9px}" +
            "#lucys-console button:hover,#lucys-console-help button:hover{background:#59616c}" +
            "#lucys-console .lc-line{display:flex;gap:6px}" +
            "#lucys-console input{min-width:0;flex:1;background:#383e46;color:white;border:1px solid #69727e;" +
            "border-radius:5px;padding:8px;outline:none;user-select:text}" +
            "#lucys-console .lc-status{font-size:11px;min-height:14px;margin-top:5px;color:#d3d8df}" +
            "#lucys-console.lc-min{width:43px!important;min-height:43px;height:43px;padding:0;border-radius:50%;" +
            "display:flex!important;align-items:center;justify-content:center;cursor:grab;font-size:19px}" +
            "#lucys-console.lc-min .lc-content{display:none}" +
            "#lucys-console-help{top:170px;left:160px;width:290px}" +
            "#lucys-console-help .lc-format{background:#383e46;border-radius:5px;padding:10px;text-align:center;" +
            "font-family:monospace;line-height:1.35;overflow-wrap:anywhere}";
        styleHost.appendChild(style);

        const root = document.createElement("div");
        root.id = ID;
        root.innerHTML = [
            '<div class="lc-content">',
            '<div class="lc-head"><strong>Lucys Console</strong><div class="lc-buttons">',
            '<button data-action="help" type="button">?</button>',
            '<button data-action="min" type="button">−</button>',
            '<button data-action="close" type="button">×</button></div></div>',
            '<div class="lc-line"><input autocomplete="off" spellcheck="false" ',
            'placeholder="/heartlock arms 263258 266607">',
            '<button data-action="run" type="button">Run</button></div>',
            '<div class="lc-status">Ready — enter a command or press ? for help.</div>',
            '</div><span class="lc-bubble" style="display:none">L</span>'
        ].join("");

        root.style.cssText = [
            "position:fixed!important", "z-index:2147483647!important",
            "top:100px!important", "left:100px!important", "width:430px!important",
            "display:block!important", "visibility:visible!important",
            "opacity:1!important", "pointer-events:auto!important"
        ].join(";");

        host.appendChild(root);
        const input = root.querySelector("input");
        const status = root.querySelector(".lc-status");
        const head = root.querySelector(".lc-head");
        if (!input || !status || !head || !root.isConnected) {
            root.remove();
            style.remove();
            throw Error("Lucy panel was created but could not be attached to the document.");
        }

        LC.inputElement = input;
        LC.statusElement = status;
        LC.menuElement = root;
        LC.showHelp = showHelp;

        root.querySelector('[data-action="run"]').onclick = LC.run;
        input.addEventListener("keydown", event => {
            if (event.key === "Enter") LC.run();
        });
        root.querySelector('[data-action="help"]').onclick = showHelp;
        root.querySelector('[data-action="min"]').onclick = () => {
            root.classList.add("lc-min");
            root.querySelector(".lc-bubble").style.display = "block";
        };
        root.querySelector('[data-action="close"]').onclick = () => {
            if (!confirm("Close Lucy's Console?")) return;
            root.remove();
            document.getElementById(HELP_ID)?.remove();
            style.remove();
            delete LC.inputElement;
            delete LC.statusElement;
            delete LC.menuElement;
            window.__LUCY_CONSOLE_MENU_READY__ = false;
        };

        makeDraggable(root, head);

        let bubbleDrag = null;
        let bubbleMoved = false;
        root.addEventListener("pointerdown", event => {
            if (!root.classList.contains("lc-min")) return;
            const rect = root.getBoundingClientRect();
            bubbleDrag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
            bubbleMoved = false;
            if (typeof root.setPointerCapture === "function") root.setPointerCapture(event.pointerId);
        });
        root.addEventListener("pointermove", event => {
            if (!bubbleDrag) return;
            const dx = event.clientX - bubbleDrag.x;
            const dy = event.clientY - bubbleDrag.y;
            if (Math.abs(dx) + Math.abs(dy) > 4) bubbleMoved = true;
            root.style.left = (bubbleDrag.left + dx) + "px";
            root.style.top = (bubbleDrag.top + dy) + "px";
        });
        const stopBubbleDrag = () => {
            if (bubbleDrag && !bubbleMoved && root.classList.contains("lc-min")) {
                root.classList.remove("lc-min");
                root.querySelector(".lc-bubble").style.display = "none";
            }
            bubbleDrag = null;
        };
        root.addEventListener("pointerup", stopBubbleDrag);
        root.addEventListener("pointercancel", () => { bubbleDrag = null; });

        window.__LUCY_CONSOLE_MENU_READY__ = true;
        window.__LUCY_CONSOLE_MENU_ERROR__ = null;
        console.log("Lucy's Console loaded; menu mounted.", root);
    }

    try {
        window.__LUCY_CONSOLE_MENU_READY__ = false;
        window.__LUCY_CONSOLE_MENU_ERROR__ = null;
        mountMenu();
    } catch (error) {
        window.__LUCY_CONSOLE_MENU_READY__ = false;
        window.__LUCY_CONSOLE_MENU_ERROR__ = error && error.message ? error.message : String(error);
        console.error("[Lucy's Console] Menu startup failed:", error);
        throw error;
    }
})(window.LucysConsole);

/* ===== src/main.js ===== */
(function(g){"use strict";const L=g.LucysConsole;const req=["recoverHeartLock","applyHeartLock","recoverDivinePadlock","clearDivineLog","recoverDOGS","freeSelf","run"];const miss=req.filter(k=>typeof L[k]!=="function");if(miss.length)throw Error("Missing Lucy modules: "+miss.join(", "));if(typeof Player==="undefined"||!Player)console.warn("[Lucy's Console] Loaded outside logged-in character context.")})(window);

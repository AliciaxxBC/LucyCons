(function (LC) {
    "use strict";

    const STORAGE_KEY = "ULTIMATE_PADLOCK";
    const PERMANENT_STRICT_MARK_KEY = "UltimatePadlockStrict";
    const BACKUP_PREFIX = "lucyDivineRecoveryBackup";
    const BASE_LOCKS = new Set(["ExclusivePadlock", "LoversPadlock", "OwnerPadlock"]);

    const isRecord = value =>
        value !== null && typeof value === "object" && !Array.isArray(value);

    function cloneJSON(value) {
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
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

        const raw = Player.ExtensionSettings[STORAGE_KEY];
        if (typeof raw !== "string" || !raw) {
            throw Error("Divine Padlock saved settings were not found. Nothing was changed.");
        }

        if (typeof LZString === "undefined" ||
            typeof LZString.decompressFromBase64 !== "function" ||
            typeof LZString.compressToBase64 !== "function") {
            throw Error("The game's save decoder/encoder is unavailable. Nothing was changed.");
        }

        let saved;
        try {
            const decoded = LZString.decompressFromBase64(raw);
            if (typeof decoded !== "string" || !decoded) {
                throw Error("The compressed save could not be decoded.");
            }
            saved = JSON.parse(decoded);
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
        const locks = padlock.locks === undefined ? {} : padlock.locks;
        if (!isRecord(locks)) {
            throw Error("The saved Divine Padlock lock registry is malformed. Nothing was changed.");
        }
        for (const [group, entry] of Object.entries(locks)) {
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

        return {
            memberNumber: Player.MemberNumber,
            raw,
            saved,
            padlock,
            locks,
            strict: padlock.strict === true,
            strictPermanent: padlock.strictPermanent === true,
            strictLockedBy: padlock.strictLockedBy ?? null,
            strictBy: padlock.strictBy ?? null,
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

            const decoded = LZString.decompressFromBase64(selected.value.extensionSettingsRaw);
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

    // Divine Padlock's keyholder client suppresses its missing-lock warning only
    // when the wearer's log contains a recognised removal event for that group.
    // "released_invalid" is an existing removal kind; the detail makes the
    // wearer-initiated Lucy recovery explicit rather than pretending a key was used.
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

        for (const group of groups) {
            if (typeof group !== "string" || !/^Item[A-Za-z0-9]{1,40}$/.test(group)) {
                throw Error("A recovered Divine Padlock group is invalid; no recovery event was written.");
            }

            const itemName =
                state.locks[group]?.item?.name ||
                originalEvidence.byGroup.get(group)?.itemName ||
                appearanceItemForGroup(group)?.Asset?.Name ||
                group;

            log.push({
                t: timestamp,
                kind: "released_invalid",
                group,
                by: state.memberNumber,
                detail: String(itemName).slice(0, 80)
            });

            // Match Divine Padlock 1.26's event-log retention: routine entries
            // are evicted first, while removal and strict-state events are kept.
            while (log.length > EVENT_LOG_MAX) {
                const routineIndex = log.findIndex(event => !KEPT_EVENT_KINDS.has(event?.kind));
                log.splice(routineIndex < 0 ? 0 : routineIndex, 1);
            }
        }

        state.padlock.log = log;
        return groups.length;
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
                    updatedRaw = LZString.compressToBase64(JSON.stringify(state.saved));
                    const verificationText = updatedRaw ? LZString.decompressFromBase64(updatedRaw) : null;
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

                Player.ExtensionSettings[STORAGE_KEY] = updatedRaw;
                try {
                    ServerPlayerExtensionSettingsSync(STORAGE_KEY);
                } catch (error) {
                    Player.ExtensionSettings[STORAGE_KEY] = state.raw;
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
                    updatedRaw = LZString.compressToBase64(JSON.stringify(state.saved));
                    const verificationText = updatedRaw ? LZString.decompressFromBase64(updatedRaw) : null;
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

                Player.ExtensionSettings[STORAGE_KEY] = updatedRaw;
                try {
                    ServerPlayerExtensionSettingsSync(STORAGE_KEY);
                } catch (error) {
                    Player.ExtensionSettings[STORAGE_KEY] = state.raw;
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
            const updatedRaw = LZString.compressToBase64(JSON.stringify(state.saved));
            if (typeof updatedRaw !== "string" || !updatedRaw) {
                throw Error("The recovered settings could not be encoded.");
            }
            const verificationText = LZString.decompressFromBase64(updatedRaw);
            const verification = verificationText ? JSON.parse(verificationText) : null;
            if (!isRecord(verification?.padlock?.locks) ||
                recovered.some(group => Object.prototype.hasOwnProperty.call(verification.padlock.locks, group))) {
                throw Error("The updated lock registry failed its verification check.");
            }

            Player.ExtensionSettings[STORAGE_KEY] = updatedRaw;
            if (clearGlobalStrict && isRecord(Player.OnlineSharedSettings)) {
                delete Player.OnlineSharedSettings[PERMANENT_STRICT_MARK_KEY];
            }

            ServerPlayerExtensionSettingsSync(STORAGE_KEY);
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
            setRecoveryStatus(
                "recovery submitted — reloading; reopen Lucy and run /divinepadlock free self to verify"
            );
            setTimeout(() => location.reload(), 1600);
        } catch (error) {
            Player.ExtensionSettings[STORAGE_KEY] = state.raw;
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
            updatedRaw = LZString.compressToBase64(JSON.stringify(state.saved));
            const verificationText = updatedRaw ? LZString.decompressFromBase64(updatedRaw) : null;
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

        Player.ExtensionSettings[STORAGE_KEY] = updatedRaw;
        try {
            ServerPlayerExtensionSettingsSync(STORAGE_KEY);
        } catch (error) {
            Player.ExtensionSettings[STORAGE_KEY] = state.raw;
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

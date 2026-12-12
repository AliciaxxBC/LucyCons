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
})(window.LucyConsole);

/* ===== src/escapes/divine-padlock.js ===== */
(function(LC){"use strict";
    LC.recoverDivinePadlock = function(requestedGroup = null) {
        const character = Player;
        const KEY = "ULTIMATE_PADLOCK";
        const BACKUP_KEY = "divinePadlockRecoveryBackup";

        if (!character || !Number.isSafeInteger(character.MemberNumber)) {
            throw Error("Current character could not be verified.");
        }

        const raw = character.ExtensionSettings?.[KEY];
        if (typeof raw !== "string" || !raw) {
            throw Error("Divine Padlock storage not found.");
        }

        if (
            typeof LZString?.decompressFromBase64 !== "function" ||
            typeof LZString?.compressToBase64 !== "function"
        ) {
            throw Error("LZString compression functions are unavailable.");
        }

        if (typeof ServerPlayerExtensionSettingsSync !== "function") {
            throw Error("Server extension-settings sync is unavailable; nothing was changed.");
        }

        let data;
        try {
            const decoded = LZString.decompressFromBase64(raw);
            if (!decoded) throw Error("Empty decompressed storage.");
            data = JSON.parse(decoded);
        } catch (error) {
            throw Error("Divine Padlock storage decoding failed: " + error.message);
        }

        const padlock = data?.padlock;
        if (!padlock || typeof padlock !== "object" || Array.isArray(padlock)) {
            throw Error("Divine Padlock storage has no valid padlock section.");
        }

        const locks = padlock.locks;
        if (!locks || typeof locks !== "object" || Array.isArray(locks)) {
            throw Error("Divine Padlock lock registry is missing or invalid.");
        }

        const availableGroups = Object.keys(locks).filter(group =>
            locks[group] && typeof locks[group] === "object"
        );
        const groups = requestedGroup
            ? availableGroups.filter(group =>
                LC.convertGroup(group) === LC.convertGroup(requestedGroup)
            )
            : availableGroups;

        if (!groups.length) {
            const description = requestedGroup
                ? `No saved Divine Padlock entry found for ${LC.convertGroup(requestedGroup)}.`
                : "No saved Divine Padlock entries found.";
            console.log("[Lucy's Console] " + description);
            LC.report(true);
            return;
        }

        // Strict and permanent-strict state are global, not per inventory
        // group. Recovery can disable either mode, but only when it removes
        // every registered lock and the saved controller/owner attribution
        // matches this character and one of the recovered entries.
        const remainingGroups = availableGroups.filter(group => !groups.includes(group));
        let clearStrict = false;

        if (padlock.strict === true || padlock.strictPermanent === true) {
            const selectedOwners = new Set(
                groups
                    .map(group => locks[group]?.owner)
                    .filter(owner => Number.isSafeInteger(owner))
            );

            // Permanent strict mode can legitimately have no strictLockedBy
            // value saved. In that case, the initiating character is still
            // verified by strictBy, and the all-groups check below ensures
            // this recovery removes the complete global lock registry.
            const hasRecordedStrictOwner =
                padlock.strictLockedBy !== undefined &&
                padlock.strictLockedBy !== null;
            const strictMatches =
                padlock.strictBy === character.MemberNumber &&
                (
                    hasRecordedStrictOwner
                        ? selectedOwners.has(padlock.strictLockedBy)
                        : padlock.strictPermanent === true
                );

            if (!strictMatches) {
                throw Error("Strict-mode ownership does not match this recovery. Nothing was changed.");
            }

            if (remainingGroups.length) {
                throw Error(
                    "Other Divine Padlock entries remain. Recover all groups with /divinepadlock free self before disabling global strict/permanent mode. Nothing was changed."
                );
            }

            clearStrict = true;
        }

        // Preserve the original compressed storage before touching parsed data.
        try {
            localStorage.setItem(BACKUP_KEY, raw);
        } catch (error) {
            throw Error("Could not create the Divine Padlock backup. Nothing was changed: " + error.message);
        }

        // Record a recognised removal event before deleting each registry
        // entry. Divine Padlock's keyholder protection checks these events
        // before reporting a vanished lock as unexplained removal.
        // released_invalid is an existing recognised removal kind; the
        // detail makes clear that Lucy's Console performed the recovery.
        if (!Array.isArray(padlock.log)) {
            padlock.log = [];
        }

        const recoveryTimestamp =
            typeof CurrentTime === "number" &&
            Number.isFinite(CurrentTime) &&
            CurrentTime > 0
                ? CurrentTime
                : Date.now();

        for (const group of groups) {
            const entry = locks[group];
            padlock.log.push({
                t: recoveryTimestamp,
                kind: "released_invalid",
                group,
                detail: `${entry?.item?.name ?? group} (Lucy Console recovery)`.slice(0, 80)
            });
            delete locks[group];
        }

        // Divine Padlock retains at most 60 events.
        padlock.log = padlock.log.slice(-60);

        // Remove only the selected groups from synced configurations.
        if (Array.isArray(padlock.synced)) {
            padlock.synced = padlock.synced
                .map(config => {
                    if (!config || typeof config !== "object") return config;
                    const groupNames = Array.isArray(config.groupNames)
                        ? config.groupNames.filter(group => !groups.includes(group))
                        : [];
                    return { ...config, groupNames };
                })
                .filter(config =>
                    !config || typeof config !== "object" ||
                    !Array.isArray(config.groupNames) ||
                    config.groupNames.length > 0
                );
        }

        // Strict state is global. Clear it only when the checks above prove
        // that it belongs to the recovered lock set. Keep allowStrictLock.
        if (clearStrict) {
            for (const field of [
                "strict",
                "strictSince",
                "strictBy",
                "strictPermanent",
                "strictLockedBy"
            ]) {
                delete padlock[field];
            }
        }

        let updatedRaw;
        try {
            updatedRaw = LZString.compressToBase64(JSON.stringify(data));
            if (typeof updatedRaw !== "string" || !updatedRaw) {
                throw Error("Compression returned empty storage.");
            }
        } catch (error) {
            // Parsed data has not been written to Player yet; original remains intact.
            throw Error("Could not encode recovered storage. Original storage remains unchanged: " + error.message);
        }

        character.ExtensionSettings[KEY] = updatedRaw;
        ServerPlayerExtensionSettingsSync(KEY);

        console.log("=== DIVINE PADLOCK RECOVERY ===");
        console.log("Recovered groups:", groups);
        console.log("Remaining lock groups:", Object.keys(locks));
        console.log("Strict/permanent state cleared:", clearStrict);
        console.log("Strict mode now:", padlock.strict);
        console.log("Permanent strict mode now:", padlock.strictPermanent);
        console.log("Backup:", `localStorage.${BACKUP_KEY}`);
        console.log("Synced settings submitted. Reloading to discard stale addon runtime state...");
        LC.report(true);
        location.reload();
    };
    LC.clearDivineLog = function() {
        const character = Player;
        const KEY = "ULTIMATE_PADLOCK";
        const BACKUP_KEY = "divinePadlockLogClearBackup";

        if (!character || !Number.isSafeInteger(character.MemberNumber)) {
            throw Error("Current character could not be verified.");
        }

        if (!character.ExtensionSettings ||
            typeof character.ExtensionSettings[KEY] !== "string" ||
            !character.ExtensionSettings[KEY]) {
            throw Error("Divine Padlock storage not found.");
        }

        if (
            typeof LZString?.decompressFromBase64 !== "function" ||
            typeof LZString?.compressToBase64 !== "function"
        ) {
            throw Error("LZString compression functions are unavailable.");
        }

        if (typeof ServerPlayerExtensionSettingsSync !== "function") {
            throw Error("Server extension-settings sync is unavailable; nothing was changed.");
        }

        const raw = character.ExtensionSettings[KEY];

        let data;
        try {
            const decoded = LZString.decompressFromBase64(raw);
            if (!decoded) throw Error("Empty decompressed storage.");
            data = JSON.parse(decoded);
        } catch (error) {
            throw Error("Divine Padlock storage decoding failed: " + error.message);
        }

        const padlock = data?.padlock;
        if (!padlock || typeof padlock !== "object" || Array.isArray(padlock)) {
            throw Error("Divine Padlock storage has no valid padlock section.");
        }

        const oldCount = Array.isArray(padlock.log)
            ? padlock.log.length
            : 0;

        // Preserve the complete original compressed settings first.
        try {
            localStorage.setItem(BACKUP_KEY, raw);
        } catch (error) {
            throw Error("Could not create the log-clear backup. Nothing was changed: " + error.message);
        }

        // Change only the event log. All other Divine Padlock settings remain.
        padlock.log = [];

        let updatedRaw;
        try {
            updatedRaw = LZString.compressToBase64(JSON.stringify(data));

            if (typeof updatedRaw !== "string" || !updatedRaw) {
                throw Error("Compression returned empty storage.");
            }

            // Verify that the newly compressed data really contains an empty log.
            const verification = JSON.parse(
                LZString.decompressFromBase64(updatedRaw)
            );

            if (!Array.isArray(verification?.padlock?.log) ||
                verification.padlock.log.length !== 0) {
                throw Error("The cleared log could not be verified.");
            }
        } catch (error) {
            throw Error("Could not encode or verify cleared log. Original storage remains unchanged: " + error.message);
        }

        // Write the cleared settings and submit them to the server.
        character.ExtensionSettings[KEY] = updatedRaw;

        try {
            ServerPlayerExtensionSettingsSync(KEY);
        } catch (error) {
            // Restore the local original if the sync call itself fails.
            character.ExtensionSettings[KEY] = raw;
            throw Error("Server sync failed; original local settings restored: " + error.message);
        }

        console.log("=== DIVINE PADLOCK LOG CLEAR ===");
        console.log("Events cleared:", oldCount);
        console.log("Other settings preserved.");
        console.log("Backup: localStorage." + BACKUP_KEY);
        console.log("Cleared settings submitted. Reloading to discard stale runtime log...");

        LC.report(true);

        // A reload is necessary because Divine Padlock keeps its own
        // in-memory storage and can otherwise write the old log back.
        location.reload();
    };
})(window.LucyConsole);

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
})(window.LucyConsole);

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
})(window.LucyConsole);

/* ===== src/core/commands.js ===== */
(function(LC){"use strict";LC.run=function(){try{const value=LC.inputElement.value.trim();if(value==="?help"){LC.showHelp();return}const p=value.split(/\s+/),c=p[0]?.toLowerCase(),a=p[1]?.toLowerCase(),s=p[2]?.toLowerCase();if(c==="/free"){if(p.length!==2||a!=="self")throw Error("Use /free self");LC.freeSelf();return}if(c==="/dogs"&&a==="free"){if(p.length===3&&s==="self"){LC.recoverDOGS();return}if(p.length===4&&s!=="self"&&p[3].toLowerCase()==="self"){LC.recoverDOGS(p[2]);return}throw Error("Use /dogs free self OR /dogs free {body_part} self")}if(c==="/heartlock"&&a==="free"){if(p.length===3&&s==="self"){LC.recoverHeartLock();return}if(p.length===4&&s!=="self"&&p[3].toLowerCase()==="self"){LC.recoverHeartLock(p[2]);return}throw Error("Use /heartlock free self OR /heartlock free {body_part} self")}if(c==="/divinepadlock"&&a==="log"){if(p.length!==3||s!=="clear")throw Error("Use /divinepadlock log clear");LC.clearDivineLog();return}if(c==="/divinepadlock"&&a==="free"){if(p.length===3&&s==="self"){LC.recoverDivinePadlock();return}if(p.length===4&&p[3].toLowerCase()==="self"){LC.recoverDivinePadlock(p[2]);return}throw Error("Use /divinepadlock free self OR /divinepadlock free {body_part} self")}if(p.length!==4||c!=="/heartlock")throw Error("Invalid command format");LC.applyHeartLock(p)}catch(e){console.error("[Lucy's Console]",e);LC.report(false)}};})(window.LucysConsole);

/* ===== src/ui/menu.js ===== */
(function(LC){"use strict";const ID="lucys-console";document.getElementById(ID)?.remove();document.getElementById(ID+"-style")?.remove();document.getElementById(ID+"-help")?.remove();const style=document.createElement("style");style.id=ID+"-style";style.textContent=`
#${ID},#${ID}-help{position:fixed;z-index:999999;background:#292d33;color:white;border:1px solid #505761;border-radius:9px;padding:8px;box-sizing:border-box;font:13px Arial,sans-serif;user-select:none;box-shadow:0 4px 18px #0008}
#${ID}{top:100px;left:100px;width:430px}#${ID} *,#${ID}-help *{box-sizing:border-box}
#${ID} .lc-head,#${ID}-help .lc-head{display:flex;align-items:center;justify-content:space-between;height:22px;cursor:grab;margin-bottom:6px}
#${ID} .lc-buttons{display:flex;gap:5px}#${ID} button,#${ID}-help button{color:white;background:#414750;border:0;border-radius:5px;cursor:pointer;padding:4px 8px}
#${ID} button:hover,#${ID}-help button:hover{background:#59616c}#${ID} .lc-line{display:flex;gap:6px}
#${ID} input{min-width:0;flex:1;background:#383e46;color:white;border:1px solid #555e69;border-radius:5px;padding:7px;outline:none}
#${ID} .lc-status{font-size:11px;height:13px;margin-top:4px}#${ID}.lc-min{width:43px;height:43px;padding:0;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:grab;font-size:19px}
#${ID}.lc-min .lc-content{display:none}#${ID}-help{top:170px;left:160px;width:270px}#${ID}-help .lc-format{background:#383e46;border-radius:5px;padding:10px;text-align:center;font-family:monospace;color:white;overflow-wrap:anywhere}`;
document.head.appendChild(style);const root=document.createElement("div");root.id=ID;root.innerHTML=`<div class="lc-content"><div class="lc-head"><strong>Lucy's Console</strong><div class="lc-buttons"><button data-action="help">?</button><button data-action="min">−</button><button data-action="close">×</button></div></div><div class="lc-line"><input placeholder="/heartlock arms 263258 266607"><button data-action="run">Run</button></div><div class="lc-status">Ready</div></div><span class="lc-bubble" style="display:none">L</span>`;document.body.appendChild(root);LC.inputElement=root.querySelector("input");LC.statusElement=root.querySelector(".lc-status");
function drag(el,handle){let d=null;handle.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;const r=el.getBoundingClientRect();d={x:e.clientX,y:e.clientY,l:r.left,t:r.top};handle.setPointerCapture(e.pointerId)});handle.addEventListener("pointermove",e=>{if(!d)return;el.style.left=`${d.l+e.clientX-d.x}px`;el.style.top=`${d.t+e.clientY-d.y}px`});handle.addEventListener("pointerup",()=>d=null)}
LC.showHelp=function(){document.getElementById(ID+"-help")?.remove();const h=document.createElement("div");h.id=ID+"-help";h.innerHTML=`<div class="lc-head"><strong>?</strong><button data-action="close">×</button></div><div class="lc-format">/heartlock {body_part} {owner_id} {target_id}<br><br>/heartlock free self<br><br>/heartlock free {body_part} self<br><br>/divinepadlock free self<br><br>/divinepadlock free {body_part} self<br><br>/divinepadlock log clear<br><br>/dogs free self<br><br>/dogs free {body_part} self<br><br>/free self</div>`;document.body.appendChild(h);h.querySelector('[data-action="close"]').onclick=()=>h.remove();drag(h,h.querySelector(".lc-head"))};
root.querySelector('[data-action="run"]').onclick=LC.run;LC.inputElement.addEventListener("keydown",e=>{if(e.key==="Enter")LC.run()});root.querySelector('[data-action="help"]').onclick=LC.showHelp;root.querySelector('[data-action="min"]').onclick=()=>{root.classList.add("lc-min");root.querySelector(".lc-bubble").style.display="block"};root.querySelector('[data-action="close"]').onclick=()=>{if(confirm("Close Lucy's Console?")){root.remove();document.getElementById(ID+"-help")?.remove();style.remove();delete LC.inputElement;delete LC.statusElement}};drag(root,root.querySelector(".lc-head"));let bd=null,bm=false;root.addEventListener("pointerdown",e=>{if(!root.classList.contains("lc-min"))return;const r=root.getBoundingClientRect();bd={x:e.clientX,y:e.clientY,l:r.left,t:r.top};bm=false;root.setPointerCapture(e.pointerId)});root.addEventListener("pointermove",e=>{if(!bd)return;const dx=e.clientX-bd.x,dy=e.clientY-bd.y;if(Math.abs(dx)+Math.abs(dy)>4)bm=true;root.style.left=`${bd.l+dx}px`;root.style.top=`${bd.t+dy}px`});root.addEventListener("pointerup",()=>{if(bd&&!bm&&root.classList.contains("lc-min")){root.classList.remove("lc-min");root.querySelector(".lc-bubble").style.display="none"}bd=null});console.log("Lucy's Console loaded.")})(window.LucysConsole);

/* ===== src/main.js ===== */
(function(g){"use strict";const L=g.LucysConsole;const req=["recoverHeartLock","applyHeartLock","recoverDivinePadlock","clearDivineLog","recoverDOGS","freeSelf","run"];const miss=req.filter(k=>typeof L[k]!=="function");if(miss.length)throw Error("Missing Lucy modules: "+miss.join(", "));if(typeof Player==="undefined"||!Player)console.warn("[Lucy's Console] Loaded outside logged-in character context.")})(window);

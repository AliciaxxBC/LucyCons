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

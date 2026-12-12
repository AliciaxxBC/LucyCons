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

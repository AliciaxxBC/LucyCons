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

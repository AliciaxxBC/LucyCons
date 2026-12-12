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

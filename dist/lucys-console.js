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

    const STORAGE_KEY = "ULTIMATE_PADLOCK";
    const PERMANENT_STRICT_MARK_KEY = "UltimatePadlockStrict";

    const isRecord = value =>
        value !== null && typeof value === "object" && !Array.isArray(value);

    function readOwnDivineState() {
        if (typeof Player === "undefined" || !Player ||
            !Number.isSafeInteger(Player.MemberNumber)) {
            throw Error("The logged-in player could not be verified.");
        }

        const raw = Player.ExtensionSettings?.[STORAGE_KEY];
        if (typeof raw !== "string" || !raw) {
            throw Error("Divine Padlock saved settings were not found.");
        }
        if (typeof LZString?.decompressFromBase64 !== "function") {
            throw Error("The game's save decoder is unavailable. Nothing was changed.");
        }

        let saved;
        try {
            const decoded = LZString.decompressFromBase64(raw);
            if (typeof decoded !== "string" || !decoded) {
                throw Error("The compressed save could not be decoded.");
            }
            saved = JSON.parse(decoded);
        } catch (error) {
            throw Error("Divine Padlock settings could not be read: " + error.message +
                ". Do not clear or overwrite this save; use the mod's supported recovery route.");
        }

        const padlock = saved?.padlock;
        if (!isRecord(padlock)) {
            throw Error("The saved Divine Padlock section is missing or malformed. Nothing was changed.");
        }

        const locks = padlock.locks === undefined ? {} : padlock.locks;
        if (!isRecord(locks)) {
            throw Error("The saved Divine Padlock lock registry is malformed. Nothing was changed.");
        }

        return {
            memberNumber: Player.MemberNumber,
            locks,
            strict: padlock.strict === true,
            strictPermanent: padlock.strictPermanent === true,
            strictLockedBy: padlock.strictLockedBy ?? null,
            strictBy: padlock.strictBy ?? null,
            permanentMark: Player.OnlineSharedSettings?.[PERMANENT_STRICT_MARK_KEY] === "permanent"
        };
    }

    function setDiagnosticStatus(message) {
        if (LC.statusElement) LC.statusElement.textContent = message;
    }

    // Read-only diagnostic. It deliberately does not edit ExtensionSettings,
    // appearance, shared settings, audit events or network packets.
    LC.recoverDivinePadlock = function (requestedGroup = null) {
        const state = readOwnDivineState();
        const wantedGroup = requestedGroup ? LC.convertGroup(requestedGroup) : null;

        const entries = Object.entries(state.locks).filter(([group, entry]) =>
            isRecord(entry) && (!wantedGroup || LC.convertGroup(group) === wantedGroup)
        );

        const rows = entries.map(([group, entry]) => {
            const worn = Player.Appearance?.find(item =>
                item.Asset?.Group?.Name === group
            );
            return {
                group,
                savedItem: entry.item?.name ?? "(not recorded)",
                wornItem: worn?.Asset?.Name ?? "(empty)",
                ownerMemberNumber: entry.owner ?? "(not recorded)",
                selfPlaced: entry.owner === state.memberNumber
            };
        });

        console.group("[Lucy's Console] Divine Padlock diagnostic (read-only)");
        console.log("Player member number:", state.memberNumber);
        console.log("Registered Divine Padlock groups:", rows.length);
        console.table(rows);
        console.log("Strict mode:", state.strict);
        console.log("Permanent strict mode in saved settings:", state.strictPermanent);
        console.log("Permanent strict shared marker:", state.permanentMark);
        console.log("Strict mode controller:", state.strictBy);
        console.log("Strict lock holder:", state.strictLockedBy);
        console.info("No saved settings, lock entries, appearance items or server packets were changed.");

        console.info(
            "For a release, use the Divine Padlock's own item-inspection/unlock interface with its " +
            "configured combination, or ask an authorised keyholder to open it. The wearer's BC owner " +
            "is the safety keyholder for the single-key configuration."
        );

        if (rows.some(row => row.selfPlaced)) {
            console.warn(
                "At least one lock is recorded as self-placed. The wearer can only change a self-placed " +
                "lock during its first five-minute setup window; afterwards use an authorised keyholder."
            );
        }

        if (state.strictPermanent || state.permanentMark) {
            console.warn(
                "Permanent strict protection is active. The current mod provides a full-collar owner " +
                "control to lift permanent strict mode; use that supported control rather than editing the save."
            );
        } else if (state.strict) {
            console.warn(
                "Strict mode is active. Its permitted owner/keyholder controls are enforced by the wearer's client."
            );
        }

        if (rows.length === 0 && !state.strict && !state.strictPermanent && !state.permanentMark) {
            console.info("No Divine Padlock lock entries or strict-mode flags were found in the readable saved settings.");
        }
        console.groupEnd();

        LC.report(true);
        setDiagnosticStatus("diagnostic complete — see console");
    };

    // Retained for command compatibility. External log rewriting is disabled
    // because Divine Padlock 1.26+ protects the saved settings from edits.
    LC.clearDivineLog = function () {
        const message =
            "Log clearing is disabled: Divine Padlock 1.26+ protects its saved settings from external edits. No data was changed.";
        console.warn("[Lucy's Console] " + message);
        LC.report(false);
        setDiagnosticStatus("log editing disabled by save-integrity protection");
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
(function(LC){"use strict";LC.run=function(){try{const value=LC.inputElement.value.trim();if(value==="?help"){LC.showHelp();return}const p=value.split(/\s+/),c=p[0]?.toLowerCase(),a=p[1]?.toLowerCase(),s=p[2]?.toLowerCase();if(c==="/free"){if(p.length!==2||a!=="self")throw Error("Use /free self");LC.freeSelf();return}if(c==="/dogs"&&a==="free"){if(p.length===3&&s==="self"){LC.recoverDOGS();return}if(p.length===4&&s!=="self"&&p[3].toLowerCase()==="self"){LC.recoverDOGS(p[2]);return}throw Error("Use /dogs free self OR /dogs free {body_part} self")}if(c==="/heartlock"&&a==="free"){if(p.length===3&&s==="self"){LC.recoverHeartLock();return}if(p.length===4&&s!=="self"&&p[3].toLowerCase()==="self"){LC.recoverHeartLock(p[2]);return}throw Error("Use /heartlock free self OR /heartlock free {body_part} self")}if(c==="/divinepadlock"&&a==="log"){if(p.length!==3||s!=="clear")throw Error("Use /divinepadlock log clear");LC.clearDivineLog();return}if(c==="/divinepadlock"&&a==="free"){if(p.length===3&&s==="self"){LC.recoverDivinePadlock();return}if(p.length===4&&p[3].toLowerCase()==="self"){LC.recoverDivinePadlock(p[2]);return}throw Error("Use /divinepadlock free self OR /divinepadlock free {body_part} self")}if(p.length!==4||c!=="/heartlock")throw Error("Invalid command format");LC.applyHeartLock(p)}catch(e){console.error("[Lucy's Console]",e);LC.report(false)}};})(window.LucysConsole);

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
            '/divinepadlock free self<br><br>/divinepadlock free {body_part} self<br><br>',
            '/divinepadlock log clear<br><br>/dogs free self<br><br>',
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

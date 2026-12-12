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

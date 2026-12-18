const fs = require("node:fs");
const bundle = fs.readFileSync("dist/lucys-console.js", "utf8");
const bookmarklet = fs.readFileSync("dist/lucy-console.bookmarklet.txt", "utf8").trim();

for (const token of [
    "LC.recoverHeartLock", "LC.applyHeartLock", "LC.recoverDivinePadlock",
    "LC.clearDivineLog", "LC.recoverDOGS", "LC.freeSelf",
    "/heartlock free self", "/divinepadlock free self", "/divinepadlock log clear",
    "/dogs free self", "/free self", "UltimatePadlockStrict",
    "Lucy's Console loaded; menu mounted.", "__LUCY_CONSOLE_MENU_READY__",
    "2147483647", "document.body || document.documentElement"
]) {
    if (!bundle.includes(token)) throw Error("Missing bundle token: " + token);
}

if (!bundle.includes("global.LucysConsole=global.LucysConsole||{}")) {
    throw Error("Shared namespace bootstrap is missing.");
}
if (bundle.includes("window.LucyConsole")) {
    throw Error("Incorrect window.LucyConsole reference found; modules must use window.LucysConsole.");
}
const registrations = (bundle.match(/\}\)\(window\.LucysConsole\);/g) || []).length;
if (registrations !== 6) {
    throw Error("Expected six feature/UI registrations on window.LucysConsole; found " + registrations);
}

const startMarker = "/* ===== src/escapes/divine-padlock.js ===== */";
const endMarker = "/* ===== src/escapes/dogs.js ===== */";
const start = bundle.indexOf(startMarker);
const end = bundle.indexOf(endMarker, start);
if (start < 0 || end <= start) throw Error("Could not isolate Divine Padlock module.");

const divineModule = bundle.slice(start, end);
for (const token of [
    "window.bcModSdk", "getModsInfo", "Disable its separate userscript",
    "localStorage.setItem", "lucyDivineRecoveryBackup", "findOriginalRecoveryEvidence",
    "LZString.compressToBase64", "ServerPlayerExtensionSettingsSync",
    "Vq7Ld", "Vq7Lb", "UltimatePadlockBackup", "saveShift",
    "decompressDivineSave", "compressDivineSave", "prepareBackupWrites",
    "applyBackupWrites", "restoreBackupWrites", "Player.OnlineSettings",
    "OnlineSharedSettings", "InventoryUnlock", "ServerPlayerAppearanceSync",
    "ChatRoomCharacterUpdate", "location.reload",
    'kind: "released_invalid"', "appendRecoveryRemovalEvents",
    "Lucy's Console recovery", "EVENT_LOG_MAX = 60",
    "findPriorRecoveryGroups", "releasedByGroup",
    "lucyDivineRecoveryLogRepairBackup", "REMOVAL_EVENT_KINDS",
    "LEGACY_RECOVERY_DETAIL_SUFFIX", "normalizeLegacyRecoveryDetails",
    "detail: String(itemName).slice(0, 80)", "lucyDivineRecoveryLogFormatBackup",
    "parseLogClearDuration", "LOG_DURATION_UNITS", "lucyDivineLogClearBackup",
    "assertDivinePadlockDisabled", "ServerPlayerExtensionSettingsSync(state.storageKey)",
    "Number.isFinite(event?.t)", "Entries cleared:", "Entries retained:"
]) {
    if (!divineModule.includes(token)) {
        throw Error("Divine recovery is missing safety/recovery token: " + token);
    }
}
for (const token of ["callOriginal(", "ChatRoomCharacter[", "targetMemberNumber"]) {
    if (divineModule.includes(token)) {
        throw Error("Divine recovery contains a forbidden audit/remote-target path: " + token);
    }
}
const normalReleaseLogIndex = divineModule.indexOf("appendRecoveryRemovalEvents(state, recovered, originalEvidence)");
const normalReleaseEncodeIndex = divineModule.lastIndexOf("compressDivineSave(JSON.stringify(state.saved), state.memberNumber, state.obfuscated)");
if (normalReleaseLogIndex < 0 || normalReleaseLogIndex > normalReleaseEncodeIndex) {
    throw Error("Recovery removal event must be added before the recovered settings are encoded.");
}
if (!divineModule.includes("by: state.memberNumber") ||
    !divineModule.includes("detail: String(itemName).slice(0, 80)")) {
    throw Error("Recovery log must use the wearer's identity and plain item-name detail.");
}
if (divineModule.includes('detail: (String(itemName) + " (Lucy')) {
    throw Error("Recovery events must not append a Lucy-specific suffix to the item detail.");
}
if (divineModule.indexOf("findPriorRecoveryGroups(state, originalEvidence, wantedGroup)") >
    divineModule.indexOf("verified clean: no registered lock groups")) {
    throw Error("Prior-recovery log repair must run before the verified-clean early return.");
}

if (!divineModule.includes("Player.Appearance") || !divineModule.includes("Player.MemberNumber")) {
    throw Error("Divine recovery must be scoped to the logged-in player.");
}

for (const token of [
    "javascript:", "fetch(url,{cache:\"no-store\",mode:\"cors\"})",
    "URL.createObjectURL", "__LUCY_CONSOLE_MENU_ERROR__",
    "window.addEventListener(\"error\",onRuntimeError,true)",
    "raw.githubusercontent.com/AliciaxxBC/LucyCons/main/dist/lucys-console.js"
]) {
    if (!bookmarklet.includes(token)) throw Error("Bookmarklet missing diagnostic feature: " + token);
}
if (bookmarklet.length > 3000) throw Error("Bookmarklet is unexpectedly long: " + bookmarklet.length);

new Function(bundle);
new Function(bookmarklet.slice("javascript:".length));


function assertTest(condition, message) {
    if (!condition) throw Error("LucyCons mock test failed: " + message);
}

function makeLogClearHarness(log, now, options = {}) {
    const compressed = new Map();
    let nextCompressedId = 0;
    const LZString = {
        compressToBase64(value) {
            const key = "test-compressed-" + (++nextCompressedId);
            compressed.set(key, value);
            return key;
        },
        decompressFromBase64(value) {
            return compressed.get(value) ?? null;
        }
    };
    const storageEntries = new Map();
    const localStorage = {
        get length() { return storageEntries.size; },
        key(index) { return [...storageEntries.keys()][index] ?? null; },
        getItem(key) { return storageEntries.get(String(key)) ?? null; },
        setItem(key, value) { storageEntries.set(String(key), String(value)); }
    };
    const originalSaved = { padlock: { log, strict: false, locks: {} }, unrelated: { keep: true } };
    const originalRaw = LZString.compressToBase64(JSON.stringify(originalSaved));
    const Player = {
        MemberNumber: 12345,
        ExtensionSettings: { ULTIMATE_PADLOCK: originalRaw },
        OnlineSharedSettings: {}
    };
    const calls = { sync: [], timers: [], reports: [] };
    const LC = {
        report(value) { calls.reports.push(value); },
        statusElement: { textContent: "" }
    };
    const fakeConsole = {
        info() {}, warn(...args) { calls.warnings.push(args); }, error() {}, log() {}, group() {}, groupEnd() {}, table() {}
    };
    const window = {
        LucysConsole: LC,
        bcModSdk: {
            getModsInfo: () => options.loaded ? [{ name: "Divine Padlock" }] : []
        }
    };
    const sync = key => {
        calls.sync.push(key);
        if (options.syncThrows) throw Error("test sync failure");
    };
    const setTimeoutStub = (callback, delay) => calls.timers.push({ callback, delay });
    const location = { reload() {} };

    new Function(
        "window", "Player", "LZString", "localStorage",
        "ServerPlayerExtensionSettingsSync", "CurrentTime", "setTimeout", "location", "console",
        divineModule
    )(window, Player, LZString, localStorage, sync, now, setTimeoutStub, location, fakeConsole);

    return { LC, Player, LZString, localStorage, calls, originalRaw };
}

const dayMs = 24 * 60 * 60 * 1000;
const testNow = Date.now();
const timeWindowHarness = makeLogClearHarness([
    { t: testNow - 2 * dayMs, kind: "locked", detail: "older than one day" },
    { t: testNow - dayMs, kind: "locked", detail: "exact cutoff" },
    { t: testNow - 12 * 60 * 60 * 1000, kind: "locked", detail: "within one day" },
    { t: testNow + 1000, kind: "locked", detail: "future timestamp" },
    { kind: "locked", detail: "timestamp missing" }
], testNow);
timeWindowHarness.LC.clearDivineLog("1d");
const timeWindowSaved = JSON.parse(
    timeWindowHarness.LZString.decompressFromBase64(
        timeWindowHarness.Player.ExtensionSettings.ULTIMATE_PADLOCK
    )
);
assertTest(
    JSON.stringify(timeWindowSaved.padlock.log) === JSON.stringify([
        { t: testNow - 2 * dayMs, kind: "locked", detail: "older than one day" },
        { t: testNow + 1000, kind: "locked", detail: "future timestamp" },
        { kind: "locked", detail: "timestamp missing" }
    ]),
    "1d must remove the cutoff boundary and recent events while retaining older, future and un-timestamped events."
);
assertTest(timeWindowHarness.calls.sync.length === 1 &&
    timeWindowHarness.calls.sync[0] === "ULTIMATE_PADLOCK",
    "time-window clear must submit the Divine Padlock extension settings.");
assertTest(timeWindowHarness.calls.timers.length === 1 &&
    timeWindowHarness.calls.timers[0].delay === 1600,
    "successful clear must schedule the post-sync reload.");
let backupFound = false;
for (let index = 0; index < timeWindowHarness.localStorage.length; index++) {
    if (String(timeWindowHarness.localStorage.key(index)).startsWith("lucyDivineLogClearBackup.12345.")) {
        backupFound = true;
    }
}
assertTest(backupFound, "time-window clear must create a local backup.");

const fullClearHarness = makeLogClearHarness([
    { t: testNow - 2 * dayMs, kind: "locked" },
    { kind: "unrecognised-timestamp" }
], testNow);
fullClearHarness.LC.clearDivineLog();
const fullClearSaved = JSON.parse(
    fullClearHarness.LZString.decompressFromBase64(
        fullClearHarness.Player.ExtensionSettings.ULTIMATE_PADLOCK
    )
);
assertTest(fullClearSaved.padlock.log.length === 0,
    "omitting a duration must clear the complete log, including entries without timestamps.");

const invalidDurationHarness = makeLogClearHarness([
    { t: testNow, kind: "locked" }
], testNow);
let invalidDurationError = null;
try {
    invalidDurationHarness.LC.clearDivineLog("0d");
} catch (error) {
    invalidDurationError = error;
}
assertTest(!!invalidDurationError &&
    invalidDurationHarness.Player.ExtensionSettings.ULTIMATE_PADLOCK === invalidDurationHarness.originalRaw &&
    invalidDurationHarness.calls.sync.length === 0,
    "invalid or zero durations must fail without modifying or syncing the save.");

const activeAddonHarness = makeLogClearHarness([
    { t: testNow, kind: "locked" }
], testNow, { loaded: true });
let activeAddonError = null;
try {
    activeAddonHarness.LC.clearDivineLog("1d");
} catch (error) {
    activeAddonError = error;
}
assertTest(!!activeAddonError &&
    activeAddonHarness.Player.ExtensionSettings.ULTIMATE_PADLOCK === activeAddonHarness.originalRaw &&
    activeAddonHarness.calls.sync.length === 0,
    "the command must refuse to edit while Divine Padlock is loaded.");


// A real Base64 mock is used here so the 1.29 member-seeded save wrapper is
// exercised instead of the symbolic compressed values used in the log tests.
function testSaveShift(text, seed, sign) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
    const salt = 0x5f3c_a2d1;
    let state = (Math.imul(seed ^ salt, 0x9e37_79b1) ^ 0x85eb_ca6b) >>> 0;
    const next = () => {
        state = (state + 0x6d2b_79f5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) % alphabet.length;
    };
    let output = "";
    let previous = 0;
    for (const character of text) {
        const index = alphabet.indexOf(character);
        if (index < 0) throw Error("Invalid test Base64 character");
        const offset = (next() + previous) % alphabet.length;
        const shifted = (index + sign * offset + alphabet.length) % alphabet.length;
        output += alphabet[shifted];
        previous = sign === 1 ? shifted : index;
    }
    return output;
}
function testEncodeSave(value, memberNumber, obfuscated) {
    const base64 = Buffer.from(JSON.stringify(value), "utf8").toString("base64");
    return obfuscated ? "~" + testSaveShift(base64, memberNumber, 1) : base64;
}
function testDecodeSave(raw, memberNumber) {
    const base64 = raw.startsWith("~") ? testSaveShift(raw.slice(1), memberNumber, -1) : raw;
    return JSON.parse(Buffer.from(base64, "base64").toString("utf8"));
}
function makeRecoveryHarness(version, options = {}) {
    const memberNumber = 24680;
    const group = "ItemArms";
    const itemName = "TestRestraint";
    const lockEntry = { item: { name: itemName }, owner: 111 };
    const saved = {
        version: "1.29.0",
        padlock: {
            locks: { [group]: lockEntry },
            synced: [{ groupNames: [group, "ItemLegs"], note: "keep unrelated group" }],
            strict: true,
            strictSince: 123,
            strictBy: 111,
            strictByName: "Keyholder",
            strictPermanent: true,
            strictLockedBy: 111,
            strictLockedByName: "Keyholder",
            log: []
        },
        unrelated: { mustRemain: true }
    };
    const backup = {
        enabled: true,
        locks: { [group]: lockEntry },
        synced: [{ groupNames: [group, "ItemLegs"], note: "keep unrelated group" }],
        strict: true,
        strictSince: 123,
        strictBy: 111,
        strictByName: "Keyholder",
        strictPermanent: true,
        strictLockedBy: 111,
        strictLockedByName: "Keyholder",
        unrelatedBackupField: "preserve"
    };
    const lz = {
        compressToBase64(value) { return Buffer.from(value, "utf8").toString("base64"); },
        decompressFromBase64(value) {
            try { return Buffer.from(value, "base64").toString("utf8"); }
            catch { return null; }
        }
    };
    const item = {
        Asset: { Name: itemName, Group: { Name: group } },
        Property: {
            LockedBy: "ExclusivePadlock",
            LockMemberNumber: 111,
            UltimatePadlock: true
        }
    };
    const ext = version === "1.29"
        ? { Vq7Ld: testEncodeSave(saved, memberNumber, true), Vq7Lb: testEncodeSave(backup, memberNumber, true) }
        : { ULTIMATE_PADLOCK: testEncodeSave(saved, memberNumber, false) };
    const online = version === "1.29"
        ? { Vq7Lb: testEncodeSave(backup, memberNumber, true) }
        : {};
    const Player = {
        MemberNumber: memberNumber,
        AssetFamily: "Female3DCG",
        Appearance: [item],
        ExtensionSettings: ext,
        OnlineSettings: online,
        OnlineSharedSettings: version === "1.29" ? { UltimatePadlockStrict: "permanent" } : {}
    };
    const storageEntries = new Map();
    if (version === "1.29") {
        storageEntries.set("Vq7Lb" + memberNumber.toString(36), testEncodeSave(backup, memberNumber, true));
        storageEntries.set("Vq7Lb" + memberNumber, testEncodeSave(backup, memberNumber, true));
    }
    const localStorage = {
        get length() { return storageEntries.size; },
        key(index) { return [...storageEntries.keys()][index] ?? null; },
        getItem(key) { return storageEntries.get(String(key)) ?? null; },
        setItem(key, value) { storageEntries.set(String(key), String(value)); },
        removeItem(key) { storageEntries.delete(String(key)); }
    };
    const calls = { sync: [], queue: [], timers: [], warnings: [], appearanceSync: 0 };
    const LC = { report() {}, statusElement: { textContent: "" } };
    const window = {
        LucysConsole: LC,
        bcModSdk: { getModsInfo: () => [] }
    };
    const ServerPlayerExtensionSettingsSync = key => calls.sync.push(key);
    const ServerAccountUpdate = {
        QueueData(data, immediate) { calls.queue.push({ data, immediate }); }
    };
    const setTimeoutStub = (callback, delay) => calls.timers.push({ callback, delay });
    const location = { reload() {} };
    const fakeConsole = {
        info() {}, warn(...args) { calls.warnings.push(args); }, error() {}, log() {}, group() {}, groupEnd() {}, table() {}
    };
    const InventoryGet = (target, requested) =>
        target.Appearance.find(entry => entry.Asset.Group.Name === requested) || null;
    const InventoryUnlock = () => {};
    const ServerPlayerIsInChatRoom = () => false;
    const ServerPlayerAppearanceSync = () => { calls.appearanceSync++; };
    const ChatRoomCharacterUpdate = () => {};
    const CharacterRefresh = () => {};
    const AssetGet = (_family, _group, name) =>
        options.assetExists === false ? null : (name === itemName ? { Name: name } : null);
    new Function(
        "window", "Player", "LZString", "localStorage",
        "ServerPlayerExtensionSettingsSync", "ServerAccountUpdate", "CurrentTime",
        "setTimeout", "location", "console", "InventoryGet", "InventoryUnlock",
        "ServerPlayerIsInChatRoom", "ServerPlayerAppearanceSync",
        "ChatRoomCharacterUpdate", "CharacterRefresh", "AssetGet", divineModule
    )(
        window, Player, lz, localStorage, ServerPlayerExtensionSettingsSync,
        ServerAccountUpdate, Date.now(), setTimeoutStub, location, fakeConsole,
        InventoryGet, InventoryUnlock, ServerPlayerIsInChatRoom,
        ServerPlayerAppearanceSync, ChatRoomCharacterUpdate, CharacterRefresh, AssetGet
    );
    return { LC, Player, localStorage, calls, memberNumber, group, item, version };
}

const modernRecovery = makeRecoveryHarness("1.29");
modernRecovery.LC.recoverDivinePadlock();
const modernPrimary = testDecodeSave(
    modernRecovery.Player.ExtensionSettings.Vq7Ld, modernRecovery.memberNumber
);
assertTest(modernRecovery.Player.ExtensionSettings.Vq7Ld.startsWith("~"),
    "1.29 primary save must retain the member-seeded encoding");
assertTest(!Object.prototype.hasOwnProperty.call(modernPrimary.padlock.locks, modernRecovery.group),
    "1.29 primary lock registry must be cleared");
assertTest(modernPrimary.padlock.synced[0].groupNames.join(",") === "ItemLegs",
    "1.29 synced groups unrelated to the recovered group must remain");
assertTest(modernPrimary.padlock.strict !== true && modernPrimary.padlock.strictPermanent !== true,
    "1.29 primary strict state must be cleared after its only lock is recovered");
assertTest(!modernRecovery.item.Property.LockedBy &&
    modernRecovery.item.Property.UltimatePadlock !== true,
    "1.29 identified live item lock metadata must be cleared");
for (const [label, raw] of [
    ["extension backup", modernRecovery.Player.ExtensionSettings.Vq7Lb],
    ["online backup", modernRecovery.Player.OnlineSettings.Vq7Lb],
    ["base36 local backup", modernRecovery.localStorage.getItem("Vq7Lb" + modernRecovery.memberNumber.toString(36))],
    ["decimal local backup", modernRecovery.localStorage.getItem("Vq7Lb" + modernRecovery.memberNumber)]
]) {
    const copy = testDecodeSave(raw, modernRecovery.memberNumber);
    assertTest(!copy.locks || !Object.prototype.hasOwnProperty.call(copy.locks, modernRecovery.group),
        "1.29 " + label + " must not restore the recovered group");
    assertTest(!copy.strict && !copy.strictPermanent && !copy.strictLockedBy,
        "1.29 " + label + " must not restore permanent/strict lock state");
    assertTest(copy.unrelatedBackupField === "preserve",
        "1.29 " + label + " must preserve unrelated backup fields");
    assertTest(!copy.synced || copy.synced[0].groupNames.join(",") === "ItemLegs",
        "1.29 " + label + " must preserve unrelated synced group names");
}
assertTest(modernRecovery.Player.OnlineSharedSettings.UltimatePadlockStrict === undefined,
    "1.29 shared permanent-strict marker must be removed after the final lock");
assertTest(!modernPrimary.padlock.log.some(event =>
    event.kind === "released_invalid" && event.group === modernRecovery.group),
    "1.29 must not fabricate a released_invalid event while the item's asset still exists");
assertTest(modernRecovery.calls.warnings.some(args =>
    args.join(" ").includes("keyholder") && args.join(" ").includes("re-lock")),
    "1.29 local recovery must warn that a keyholder client may re-lock an item whose asset exists");
assertTest(modernRecovery.calls.sync.includes("Vq7Ld") &&
    modernRecovery.calls.sync.includes("Vq7Lb"),
    "1.29 primary and ExtensionSettings backup copies must both be synced");
assertTest(modernRecovery.calls.queue.some(call =>
    call.data.OnlineSettings && call.immediate === true) &&
    modernRecovery.calls.queue.some(call => call.data.OnlineSharedSettings),
    "1.29 OnlineSettings backup and permanent-strict marker must be submitted");

const missingAssetRecovery = makeRecoveryHarness("1.29", { assetExists: false });
missingAssetRecovery.LC.recoverDivinePadlock();
const missingAssetPrimary = testDecodeSave(
    missingAssetRecovery.Player.ExtensionSettings.Vq7Ld, missingAssetRecovery.memberNumber
);
assertTest(missingAssetPrimary.padlock.log.some(event =>
    event.kind === "released_invalid" && event.group === missingAssetRecovery.group &&
    event.by === missingAssetRecovery.memberNumber && event.detail === "TestRestraint"),
    "1.29 may record released_invalid only when the item asset is absent");

const legacyRecovery = makeRecoveryHarness("1.28");
legacyRecovery.LC.recoverDivinePadlock();
const legacyPrimary = testDecodeSave(
    legacyRecovery.Player.ExtensionSettings.ULTIMATE_PADLOCK,
    legacyRecovery.memberNumber
);
assertTest(!legacyRecovery.Player.ExtensionSettings.ULTIMATE_PADLOCK.startsWith("~"),
    "1.28 legacy saves must remain in the original direct Base64 format");
assertTest(!Object.prototype.hasOwnProperty.call(legacyPrimary.padlock.locks, legacyRecovery.group),
    "1.28 legacy lock registry must still be cleared");
assertTest(legacyRecovery.calls.sync.includes("ULTIMATE_PADLOCK"),
    "1.28 legacy recovery must sync the legacy primary key");
const legacyLog = testDecodeSave(
    legacyRecovery.Player.ExtensionSettings.ULTIMATE_PADLOCK, legacyRecovery.memberNumber
).padlock.log;
assertTest(legacyLog.some(event => event.kind === "released_invalid" &&
    event.group === legacyRecovery.group),
    "1.28 recovery must retain its legacy removal-event behavior");
assertTest(legacyRecovery.Player.ExtensionSettings.Vq7Ld === undefined,
    "1.28 compatibility must not fabricate a new 1.29 primary key");

const commandMarker = "/* ===== src/core/commands.js ===== */";
const menuMarker = "/* ===== src/ui/menu.js ===== */";
const commandStart = bundle.indexOf(commandMarker);
const commandEnd = bundle.indexOf(menuMarker, commandStart);
assertTest(commandStart >= 0 && commandEnd > commandStart,
    "the command router must be present in the generated bundle.");
const commandSource = bundle.slice(commandStart + commandMarker.length, commandEnd);
const routerLC = {
    inputElement: { value: "/divinepadlock log clear 1d" },
    clearDivineLog(value) { this.receivedDuration = value; },
    report() {}
};
new Function("window", commandSource)({ LucysConsole: routerLC });
routerLC.run();
assertTest(routerLC.receivedDuration === "1d",
    "the command router must pass the optional duration to the clear handler.");

console.log("Static checks passed (1.29/1.28 mock recovery, redundant backup cleanup, strict-state cleanup, event-log clearing, sync guards, bundle and bookmarklet).");

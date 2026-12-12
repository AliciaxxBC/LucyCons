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
    "OnlineSharedSettings", "InventoryUnlock", "ServerPlayerAppearanceSync",
    "ChatRoomCharacterUpdate", "location.reload",
    'kind: "released_invalid"', "appendRecoveryRemovalEvents",
    "Lucy's Console recovery", "EVENT_LOG_MAX = 60",
    "findPriorRecoveryGroups", "releasedByGroup",
    "lucyDivineRecoveryLogRepairBackup", "REMOVAL_EVENT_KINDS",
    "LEGACY_RECOVERY_DETAIL_SUFFIX", "normalizeLegacyRecoveryDetails",
    "detail: String(itemName).slice(0, 80)", "lucyDivineRecoveryLogFormatBackup",
    "parseLogClearDuration", "LOG_DURATION_UNITS", "lucyDivineLogClearBackup",
    "assertDivinePadlockDisabled", "ServerPlayerExtensionSettingsSync(STORAGE_KEY)",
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
const normalReleaseEncodeIndex = divineModule.lastIndexOf("LZString.compressToBase64(JSON.stringify(state.saved))");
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
    if (!condition) throw Error("Divine log-clear test failed: " + message);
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
        info() {}, warn() {}, error() {}, log() {}, group() {}, groupEnd() {}, table() {}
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

console.log("Static checks passed (self-only Divine recovery, normal-format removal log, legacy migration, all/time-window log clearing, backup/sync guards, bundle and bookmarklet).");

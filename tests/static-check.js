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
    "detail: String(itemName).slice(0, 80)", "lucyDivineRecoveryLogFormatBackup"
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

console.log("Static checks passed (self-only Divine recovery, normal-format removal log, legacy log migration, keyholder alert handling, bundle and bookmarklet).");

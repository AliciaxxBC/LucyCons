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

// Every feature and UI module must register on the same global object.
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
for (const token of ["LZString.compressToBase64", "ServerPlayerExtensionSettingsSync", "released_invalid", "location.reload"]) {
    if (divineModule.includes(token)) throw Error("Divine module must not mutate protected saved state: " + token);
}

for (const token of [
    "javascript:", "fetch(url,{cache:\\"no-store\\",mode:\\"cors\\"})",
    "URL.createObjectURL", "__LUCY_CONSOLE_MENU_ERROR__",
    "window.addEventListener(\\"error\\",onRuntimeError,true)",
    "raw.githubusercontent.com/AliciaxxBC/LucyCons/main/dist/lucys-console.js"
]) {
    if (!bookmarklet.includes(token)) throw Error("Bookmarklet missing diagnostic feature: " + token);
}
if (bookmarklet.length > 3000) throw Error("Bookmarklet is unexpectedly long: " + bookmarklet.length);

new Function(bundle);
new Function(bookmarklet.slice("javascript:".length));

console.log("Static checks passed (shared namespace, six module registrations, bundle, Divine read-only guard, bookmarklet).");

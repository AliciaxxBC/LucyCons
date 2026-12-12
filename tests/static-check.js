const fs = require("node:fs");
const bundle = fs.readFileSync("dist/lucys-console.js", "utf8");
const bookmarklet = fs.readFileSync("dist/lucy-console.bookmarklet.txt", "utf8").trim();

const required = [
    "LC.recoverHeartLock",
    "LC.applyHeartLock",
    "LC.recoverDivinePadlock",
    "LC.clearDivineLog",
    "LC.recoverDOGS",
    "LC.freeSelf",
    "/heartlock free self",
    "/divinepadlock free self",
    "/divinepadlock log clear",
    "/dogs free self",
    "/free self",
    "UltimatePadlockStrict",
    "diagnostic complete — see console"
];

for (const token of required) {
    if (!bundle.includes(token)) throw Error("Missing bundle token: " + token);
}

const startMarker = "/* ===== src/escapes/divine-padlock.js ===== */";
const endMarker = "/* ===== src/escapes/dogs.js ===== */";
const start = bundle.indexOf(startMarker);
const end = bundle.indexOf(endMarker, start);

if (start < 0 || end <= start) {
    throw Error("Could not isolate the Divine Padlock module in the bundle.");
}

const divineModule = bundle.slice(start, end);
for (const token of [
    "LZString.compressToBase64",
    "ServerPlayerExtensionSettingsSync",
    "released_invalid",
    "location.reload"
]) {
    if (divineModule.includes(token)) {
        throw Error("Divine Padlock module must not contain save-mutation code: " + token);
    }
}

for (const token of [
    "javascript:",
    "fetch(url,{cache:\"no-store\",mode:\"cors\"})",
    "URL.createObjectURL",
    "script.onerror",
    "raw.githubusercontent.com/AliciaxxBC/LucyCons/main/dist/lucys-console.js"
]) {
    if (!bookmarklet.includes(token)) {
        throw Error("Bookmarklet missing loader feature: " + token);
    }
}

if (bookmarklet.length > 2000) {
    throw Error("Bookmarklet is unexpectedly long: " + bookmarklet.length);
}

console.log("Static checks passed (" + required.length + " bundle tokens; Divine module read-only; bookmarklet loader validated).");

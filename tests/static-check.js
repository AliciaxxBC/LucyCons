const fs = require("node:fs");
const bundle = fs.readFileSync("dist/lucys-console.js", "utf8");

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
    if (!bundle.includes(token)) throw Error("Missing: " + token);
}

const startMarker = "/* ===== src/escapes/divine-padlock.js ===== */";
const endMarker = "/* ===== src/escapes/dogs.js ===== */";
const start = bundle.indexOf(startMarker);
const end = bundle.indexOf(endMarker, start);

if (start < 0 || end <= start) {
    throw Error("Could not isolate the Divine Padlock module in the bundle.");
}

const divineModule = bundle.slice(start, end);
const forbidden = [
    "LZString.compressToBase64",
    "ServerPlayerExtensionSettingsSync",
    "released_invalid",
    "location.reload"
];

for (const token of forbidden) {
    if (divineModule.includes(token)) {
        throw Error("Divine Padlock module must not contain save-mutation code: " + token);
    }
}

console.log("Static checks passed (" + required.length + " required tokens; Divine module is read-only).");

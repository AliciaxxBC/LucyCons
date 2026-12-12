const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const newline = String.fromCharCode(10);

const files = [
    "src/core/namespace.js",
    "src/escapes/heartlock.js",
    "src/escapes/divine-padlock.js",
    "src/escapes/dogs.js",
    "src/commands/free-self.js",
    "src/core/commands.js",
    "src/ui/menu.js",
    "src/main.js"
];

const output = files
    .map(file => "/* ===== " + file + " ===== */" + newline +
        fs.readFileSync(path.join(root, file), "utf8").trimEnd())
    .join(newline + newline) + newline;

fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/lucys-console.js"), output, "utf8");

const bookmarklet = "javascript:(()=>{const id=\"lucys-console\",key=\"__LUCY_CONSOLE_LOADING__\";if(document.getElementById(id)){alert(\"Lucy's Console is already open.\");return}if(window[key]){alert(\"Lucy's Console is already loading.\");return}window[key]=true;let blobUrl=null,finished=false,runtimeError=\"\";const onRuntimeError=e=>{const filename=String(e.filename||\"\");if(blobUrl&&filename.startsWith(\"blob:\"))runtimeError=e.message||\"A runtime error occurred in the downloaded script.\"};window.addEventListener(\"error\",onRuntimeError,true);const cleanup=()=>{if(finished)return;finished=true;delete window[key];window.removeEventListener(\"error\",onRuntimeError,true);if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null}};const fail=message=>{cleanup();console.error(\"[Lucy Console loader]\",message);let box=document.getElementById(\"lucys-console-load-error\");if(!box){box=document.createElement(\"div\");box.id=\"lucys-console-load-error\";box.style.cssText=\"position:fixed!important;z-index:2147483647!important;top:12px!important;left:12px!important;max-width:560px!important;padding:12px!important;background:#401d24!important;color:#fff!important;border:2px solid #ff6b81!important;border-radius:8px!important;font:14px Arial,sans-serif!important;white-space:pre-wrap!important\";(document.body||document.documentElement).appendChild(box)}box.textContent=\"Lucy's Console could not start: \"+message;alert(\"Lucy's Console could not start: \"+message)};(async()=>{try{const url=\"https://raw.githubusercontent.com/AliciaxxBC/LucyCons/main/dist/lucys-console.js?cb=\"+Date.now();const response=await fetch(url,{cache:\"no-store\",mode:\"cors\"});if(!response.ok)throw Error(\"HTTP \"+response.status);const source=await response.text();if(!source.includes(\"/* ===== src/core/namespace.js ===== */\")||!source.includes(\"Lucy's Console loaded; menu mounted.\"))throw Error(\"Downloaded file is not the expected updated Lucy Console bundle.\");window.__LUCY_CONSOLE_MENU_READY__=false;window.__LUCY_CONSOLE_MENU_ERROR__=null;const blob=new Blob([source],{type:\"text/javascript\"});blobUrl=URL.createObjectURL(blob);const script=document.createElement(\"script\");script.src=blobUrl;script.onload=()=>setTimeout(()=>{if(!window.__LUCY_CONSOLE_MENU_READY__||!document.getElementById(id)){fail(window.__LUCY_CONSOLE_MENU_ERROR__||runtimeError||\"Script downloaded, but its menu module did not create the panel. Check F12 Console for the first error.\")}else{cleanup();document.getElementById(\"lucys-console-load-error\")?.remove();console.info(\"[Lucy Console loader] Menu successfully mounted.\")}},0);script.onerror=()=>fail(\"The browser or game blocked the injected Blob script. Check the page Content Security Policy, or use the manual paste method.\");(document.head||document.documentElement).appendChild(script)}catch(error){fail(error&&error.message?error.message:String(error))}})()})();void 0;";
fs.writeFileSync(
    path.join(root, "dist/lucy-console.bookmarklet.txt"),
    bookmarklet + newline,
    "utf8"
);

console.log("Built dist/lucys-console.js and dist/lucy-console.bookmarklet.txt");

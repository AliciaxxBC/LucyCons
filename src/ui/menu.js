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
            '/divinepadlock free self (disable Divine Padlock and reload first)<br><br>',
            '/divinepadlock free {body_part} self<br><br>',
            '/divinepadlock log clear (clear the entire log; disable Divine Padlock and reload first)<br><br>',
            '/divinepadlock log clear 1d (last 24 hours; s/m/h/d/w)<br><br>',
            '/dogs free self<br><br>',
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

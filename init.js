"use strict";

// Run script: a green Run button at the end of the session header with a
// dropdown arrow. The arrow lists the files in the workspace's scripts/
// folder; pressing Run types the chosen script into the session's terminal.

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const viewsModule = require("./lib/views");

module.exports = plugin.defineWindow((ctx) => {
    const Sessions = ctx.GetService("Sessions");
    const Workspace = ctx.GetService("Workspace");
    const Terminal = ctx.GetService("Terminal");
    const Menu = ctx.GetService("Menu");
    const Toast = ctx.GetService("Toast");
    const Store = ctx.GetService("Store");
    const I18n = ctx.GetService("I18n");
    const Theme = ctx.GetService("Theme");
    const App = ctx.GetService("App");

    const views = viewsModule.createViews({ ui: ui, i18n: I18n });

    const changed = ctx.CreateSignal();
    const selected = Store.Value("selected-script", "");
    let disposed = false;

    function bump() {
        if (disposed) return;
        try {
            changed.Fire();
        } catch (_err) {
            // A redraw request must never break the run flow.
        }
    }

    function t(key, args) {
        return I18n.T(key, args);
    }

    function platform() {
        try {
            return String(App.Platform || "");
        } catch (_err) {
            return "";
        }
    }

    function sessionIdFor(props) {
        if (props && typeof props.sessionId === "string" && props.sessionId.length > 0) {
            return props.sessionId;
        }
        const routed = Sessions.Routed();
        return routed && typeof routed.id === "string" ? routed.id : "";
    }

    // ---------------------------------------------------------------------
    // Script discovery
    // ---------------------------------------------------------------------

    function isRunnable(name) {
        const lower = String(name).toLowerCase();
        const dot = lower.lastIndexOf(".");
        if (dot <= 0) return true; // no extension: treat as an executable script
        const ext = lower.slice(dot);
        return [
            ".ps1",
            ".sh",
            ".bash",
            ".bat",
            ".cmd",
            ".py",
            ".js",
            ".mjs",
            ".cjs",
            ".ts",
            ".rb",
            ".pl",
        ].indexOf(ext) !== -1;
    }

    async function scriptNames() {
        try {
            const entries = (await Workspace.ListDirAsync("scripts")) || [];
            const names = [];
            for (let i = 0; i < entries.length; i++) {
                const e = entries[i];
                if (!e || e.isDir) continue;
                if (!isRunnable(e.name)) continue;
                names.push(e.name);
            }
            names.sort();
            return names;
        } catch (_err) {
            // No scripts folder in this workspace.
            return [];
        }
    }

    // The command typed into the terminal, for the script's kind.
    function commandFor(name) {
        const path = "scripts/" + name;
        const lower = name.toLowerCase();
        const win = platform() === "windows";
        if (lower.endsWith(".ps1")) return win ? ".\\" + path.replace(/\//g, "\\") : "pwsh -File " + path;
        if (lower.endsWith(".sh")) return "bash " + path;
        if (lower.endsWith(".bat") || lower.endsWith(".cmd")) return win ? ".\\" + path.replace(/\//g, "\\") : path;
        if (lower.endsWith(".py")) return "python " + path;
        if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".cjs")) return "node " + path;
        if (lower.endsWith(".ts")) return "bun " + path;
        return path;
    }

    // ---------------------------------------------------------------------
    // Actions
    // ---------------------------------------------------------------------

    async function openPicker(anchorKey) {
        const names = await scriptNames();
        const current = selected.Get();
        const items = [];
        if (names.length === 0) {
            items.push({ kind: "group", title: t("run.noScripts") });
        } else {
            for (let i = 0; i < names.length; i++) {
                items.push({
                    id: names[i],
                    title: names[i],
                    checked: names[i] === current,
                });
            }
        }
        let picked = null;
        try {
            picked = await Menu.OpenAsync({
                anchorKey: anchorKey,
                items: items,
                label: t("run.pick"),
                minWidth: 180,
            });
        } catch (_err) {
            picked = null;
        }
        if (typeof picked === "string" && picked.length > 0) {
            selected.Set(picked);
            bump();
        }
    }

    function delay(seconds) {
        return new Promise((resolve) => {
            task.delay(seconds, resolve);
        });
    }

    function listedTerminalId(sessionId) {
        try {
            const list = Terminal.List(sessionId) || [];
            for (let i = 0; i < list.length; i++) {
                if (list[i] && typeof list[i].id === "string" && list[i].id.length > 0) {
                    return list[i].id;
                }
            }
        } catch (_err) {
            // No terminals listed.
        }
        return "";
    }

    async function runScript(sessionId, name) {
        if (!sessionId || !name) return;
        let opened = null;
        try {
            // Reuse the session's existing terminal (wherever the user keeps it)
            // instead of forcing a new one into the host's default placement.
            opened = await Terminal.OpenAsync(sessionId);
        } catch (_err) {
            opened = null;
        }
        // The id can arrive late (the terminal starts asynchronously), so
        // retry both the id lookup and the attach before giving up.
        let id = opened && typeof opened.id === "string" ? opened.id : "";
        let pty = null;
        for (let i = 0; i < 16 && !pty; i++) {
            if (!id) id = listedTerminalId(sessionId);
            if (id) {
                try {
                    pty = Terminal.Attach(id);
                } catch (_err) {
                    pty = null;
                }
            }
            if (!pty) await delay(0.25);
        }
        if (!pty) {
            Toast.Error(t("run.failed"), t("run.noTerminal"));
            return;
        }
        pty.Write(commandFor(name) + "\r");
        Toast.Info(t("run.running", { script: name }));
    }

    // ---------------------------------------------------------------------
    // Contribution: Run button in the session header
    // ---------------------------------------------------------------------

    ctx.AddSlot({
        id: "run",
        at: "session.header",
        order: 10,
        render: (view, props) => {
            if (disposed) return null;
            const sessionId = sessionIdFor(props);
            const version = [
                String(changed.Version()),
                String(selected.Version()),
                safeThemeId(),
                safeLocale(),
                sessionId,
            ].join(":");
            return view.Memo("run-script", version, () =>
                views.renderRunButton(
                    view,
                    { script: selected.Get() },
                    {
                        run: () => {
                            const name = selected.Get();
                            if (!name) {
                                task.spawn(() => openPicker("run-script-menu"));
                                return;
                            }
                            task.spawn(() => runScript(sessionId, name));
                        },
                        pick: () => {
                            task.spawn(() => openPicker("run-script-menu"));
                        },
                    }
                )
            );
        },
    });

    // ---------------------------------------------------------------------
    // Command
    // ---------------------------------------------------------------------

    ctx.AddCommand({
        id: "run",
        title: t("commands.runTitle"),
        description: t("commands.runDescription"),
        keywords: "run script terminal scripts",
        run: () => {
            const routed = Sessions.Routed();
            const sessionId = routed && routed.id ? routed.id : "";
            const name = selected.Get();
            if (!name) {
                task.spawn(() => openPicker("run-script-menu"));
                return;
            }
            task.spawn(() => runScript(sessionId, name));
        },
    });

    // ---------------------------------------------------------------------
    // Lifecycle
    // ---------------------------------------------------------------------

    function safeThemeId() {
        try {
            const theme = Theme.Current();
            return theme && theme.id ? String(theme.id) : "";
        } catch (_err) {
            return "";
        }
    }

    function safeLocale() {
        try {
            const loc = I18n.Locale();
            return loc && loc.id ? String(loc.id) : "";
        } catch (_err) {
            return "";
        }
    }

    Theme.Changed.Connect(() => bump());
    I18n.Changed.Connect(() => bump());
    selected.Changed.Connect(() => bump());

    ctx.Disposing.Connect(() => {
        disposed = true;
    });
});

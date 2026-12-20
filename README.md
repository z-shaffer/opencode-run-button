# Run script (OpenCode Desktop plugin)

A green **Run** button at the end of the session header, beside the context indicator, with a small dropdown arrow:

- The arrow lists the files in your workspace's `scripts/` folder and remembers your pick.
- **Run** opens the session's terminal and types the selected script into it, so you see the live output.

The command is chosen from the file extension: `.ps1` runs as `.\scripts\name.ps1` on Windows (`pwsh -File` elsewhere), `.sh` as `bash scripts/name.sh`, `.bat`/`.cmd` directly, `.py` with `python`, `.js` with `node`, `.ts` with `bun`.

## OpenCode Desktop support

- Plugin contract: **1.22** (OpenCode Desktop V2 GUI plugin API)
- Uses the `session.header` slot
- Verified against OpenCode Desktop **v2.6.5**

## Install (local plugin folder)

1. Copy this folder to your OpenCode desktop plugins directory:

   - Windows: `%APPDATA%\rune-opencode.stable\plugins\run-button\`

2. Restart OpenCode Desktop, then enable it in Settings > Extensions > Plugins if needed.

### Dev / temporary load

```powershell
& "$env:LOCALAPPDATA\Programs\ai.opencode.desktop\opencode-desktop.exe" --plugin-dir "C:\path\to\opencode-run-button"
```

## Behavior

- **Placement:** `session.header`, at the end of the header before the usage numbers.
- **Picker:** the arrow opens the app menu with one row per file in `scripts/` (a check mark on the current one). The choice is saved in the plugin store.
- **Run:** shows the session's terminal (reusing the one you already have open, wherever you keep it) via `Terminal.OpenAsync` and writes the command into it. If no script is selected yet, Run opens the picker first.
- **Command:** `Run script: Run` does the same from the command palette.

## Data sources

- `Workspace.ListDirAsync("scripts")` lists the scripts (read-only, confined to the workspace).
- `Terminal.OpenAsync` / `Terminal.Attach` open and drive the terminal (capability `terminal`).

## Privacy

- Nothing leaves your machine: the plugin only lists a local folder and types a command into your own terminal.

## Development notes

- Plain CommonJS JavaScript (`init.js` + `lib/views.js`), no build step.
- The green gradient with white ink matches the commit action's style in both light and dark themes.

## License

MIT (see `LICENSE`).

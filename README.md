# Welcome Dashboard

A compact, high-contrast dashboard for VS Code. Tiles for your projects, a slim row of recently opened folders, and per-repo git signal (branch, commits in the last 12 weeks, uncommitted files) rendered as a tile-coloured sparkline background.

Fork of [`kruemelkatze/vscode-dashboard`](https://github.com/Kruemelkatze/vscode-dashboard) — repackaged, redesigned, and extended.

## What's different from upstream

- **Compact tiles.** 220px wide, 124px tall, 4-5 across at a typical window width. Tile shape is consistent across all projects (no auto-fit growth).
- **High-contrast styling** tuned for low-vision use — pure black background, JetBrains Mono path text, heavier name weight, kill ligatures and italics.
- **Colour as a 4px left edge** instead of a full-width top stripe.
- **Optional descriptions** per project (prompted in Add/Edit, or set via `Welcome Dashboard: Edit Projects`).
- **Tildified paths** — `~/Projects/Wyrd` instead of `/Users/<you>/Projects/Wyrd`. Full path stays in the hover title.
- **Commit sparkline as tile background** — 12 weekly bins of commit counts, tinted by the tile's accent colour, baseline for weeks with zero commits.
- **Per-repo stats row** — current branch · commits in window · amber dot + count of uncommitted files (hidden when clean).
- **Recents row above groups** — slim chip-style cards drawn from VS Code's recently-opened list. Click to open.

All extension/command/setting IDs are renamed to `welcomeDashboard.*` so this can coexist with the upstream extension if both are installed (though you'd want only one).

## Install

This isn't published to the VS Code Marketplace. Build a `.vsix` and install locally:

```bash
npm install
npx webpack --mode production
npx gulp --production
npx @vscode/vsce package --no-dependencies --skip-license --allow-missing-repository
code --install-extension vscode-welcome-dashboard-*.vsix --force
```

Reload VS Code; the dashboard opens on launch (when no folder is loaded) or via `cmd-shift-P → Welcome Dashboard: Open`.

## Settings

| Setting | Default | Notes |
|---|---|---|
| `welcomeDashboard.openOnStartup` | `"empty workspace"` | `"always"`, `"empty workspace"`, or `"never"`. |
| `welcomeDashboard.displayProjectPath` | `true` | Show the path under each project name. |
| `welcomeDashboard.storeProjectsInSettings` | `false` | If `true`, tile data syncs via Settings Sync; if `false`, lives in the extension's globalState. |
| `welcomeDashboard.customCss` | `""` | Extra CSS injected into the dashboard webview. Unsanitised. |

All upstream settings are preserved under the `welcomeDashboard.*` namespace.

## Commands

| Command | Default keybinding |
|---|---|
| `Welcome Dashboard: Open` | `cmd-F1` |
| `Welcome Dashboard: Add Project` | — |
| `Welcome Dashboard: Edit Projects` (raw JSON) | — |
| `Welcome Dashboard: Add Group` / `Remove Group` / `Edit Project` / etc. | — |

## License

MIT, inheriting the upstream license. See `LICENSE.md`. The upstream project is © `kruemelkatze`; modifications in this fork are © `jonjoe`.

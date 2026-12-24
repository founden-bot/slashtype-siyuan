# Slashtype for SiYuan

Expand `/keyword` text snippets right from SiYuan's `/` slash menu or quick snippet picker — with `{date}`, `{time}`, `{datetime}`, and `{clipboard}` placeholders, and optional cloud sync across Mac, Windows, browsers, email, and code editors.

## Features

- **Native `/` slash commands:** Every snippet appears directly in SiYuan's Protyle `/` menu. Type `/meeting`, `/daily`, `/standup`, or any custom `/keyword` and press Enter to expand inline.
- **Works offline without an account:** Ships with 8 starter snippets and supports up to 20 local snippets stored inside your SiYuan workspace with zero network requests.
- **Dynamic placeholders:** Supports `{date}`, `{time}`, `{datetime}`, and `{clipboard}` (clipboard is read locally only when a snippet contains `{clipboard}`).
- **Quick picker & add dialog (`⌥⇧S` / top bar button):** Search snippets by keyword, name, or body, insert into the active block, or save a new `/keyword` snippet.
- **Optional cloud library sync:** Paste a scoped read-and-add app key from [slashtype.co/app/keys?app=siyuan](https://slashtype.co/app/keys?app=siyuan) in Plugin Settings to sync one library across SiYuan, Obsidian, Logseq, macOS, Windows, Chrome, Firefox, Edge, Gmail, Outlook, VS Code, JetBrains, Sublime Text, Neovim, and Emacs.

## Privacy

- Never scans your notebooks or reads unopened documents.
- Makes zero network requests until you explicitly configure a Slashtype app key in Settings.
- When connected, communicates only with `https://slashtype.co/api/v1/snippets` using your revocable scoped app key.

## Links

- Documentation & direct download: https://slashtype.co/siyuan
- Source code (MIT): https://github.com/founden-bot/slashtype-siyuan
- Support: https://slashtype.co/security

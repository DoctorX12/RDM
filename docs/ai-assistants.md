# AI assistants (MCP)

[← Back to docs index](README.md)

RDM comes with an [MCP](https://modelcontextprotocol.io) server, `rezdownloadmanager-mcp`, so an AI assistant that supports MCP (Claude Desktop, Claude Code, Cursor, VS Code and others) can work with the downloads in your running RDM. You ask in your own words:

- "What is RDM downloading right now, and how long is left?"
- "Download https://example.com/big.iso to D:\ISOs tonight, don't start it yet."
- "Pause everything that's downloading."
- "Remove the finished downloads from the list but keep the files."

The assistant starts the server itself; you only tell the assistant where it is, once. The server passes each request to the app through its [automation API](command-line.md#the-automation-api), on this computer only.

## What the assistant can do

| Tool | What it does |
|---|---|
| `list_downloads` | Lists your downloads, newest first: file, address, folder, status, size, how much is done, speed. It can list only one id, only one status (Queued, Downloading, Stopped, Complete, Error), only names and addresses that contain some text, or only one category or queue; reports available disk space too. |
| `add_download` | Adds an http, https, ftp or ftps address and starts it, or only queues it (into the main queue by default, or a designated queue). It can say which folder, file name and category to use, the checksum the finished file must have, in the same form as the command line's `--checksum` (hex MD5, SHA-1, SHA-256, SHA-512 or CRC32, optionally named, e.g. `sha256:…`), and a custom Referer, User-Agent, or Cookie header. A magnet link opens **Add torrent** in RDM, for you to choose the files. |
| `pause_downloads` | Pauses running downloads. |
| `resume_downloads` | Starts or resumes stopped, queued or failed downloads. |
| `remove_downloads` | Removes downloads from the list and keeps their files, or deletes the files too when asked. A running download must be paused first. |
| `start_queue` | Starts a download queue (the main queue by default, or by name). |
| `stop_queue` | Stops a download queue (the main queue by default, or by name). |

The assistant can't change RDM's options, see your browser, or turn the automation API on by itself.

## Set it up

### 1. Turn on the automation API

Listing and acting on downloads needs RDM's automation API, which is off until you turn it on. With RDM running, run this once (it stays on):

```
rezdownloadmanager-cli api on
```

`rezdownloadmanager-cli api off` turns it off again. Without the API, the assistant can still add downloads, the same as RDM's [command line](command-line.md#the-apps-command-line).

### 2. Find the server

`rezdownloadmanager-mcp` is next to the app:

| You installed | The server |
|---|---|
| Windows, for you only (the installer's default) | `%LOCALAPPDATA%\Programs\Rez Download Manager\rezdownloadmanager-mcp.exe` |
| Windows, for everyone | `C:\Program Files\Rez Download Manager\rezdownloadmanager-mcp.exe` |
| Windows, a zip or [portable copy](portable.md) | `rezdownloadmanager-mcp.exe` in its folder |
| macOS | `/Applications/Rez Download Manager.app/Contents/MacOS/rezdownloadmanager-mcp` |
| Linux, the .deb or .rpm | `/usr/bin/rezdownloadmanager-mcp` |
| Linux, the .tar.gz | `rezdownloadmanager-mcp` in its folder (the AppImage doesn't expose it: use the .tar.gz) |

A portable copy's server finds the portable copy's RDM by itself, from its own folder.

### 3. Tell your assistant

**Claude Desktop**: **Settings → Developer → Edit Config** opens `claude_desktop_config.json`. Add the server, then restart Claude Desktop:

```json
{
  "mcpServers": {
    "rezdownloadmanager": {
      "command": "C:\\Users\\you\\AppData\\Local\\Programs\\Rez Download Manager\\rezdownloadmanager-mcp.exe"
    }
  }
}
```

**Claude Code**:

```
claude mcp add rezdownloadmanager -- "C:\Users\you\AppData\Local\Programs\Rez Download Manager\rezdownloadmanager-mcp.exe"
```

**Cursor**: the same `mcpServers` entry as Claude Desktop's, in `~/.cursor/mcp.json` (or add it in Cursor's MCP settings).

**VS Code**: in `.vscode/mcp.json`, or **MCP: Add Server** in the command palette:

```json
{
  "servers": {
    "rezdownloadmanager": {
      "type": "stdio",
      "command": "C:\\Users\\you\\AppData\\Local\\Programs\\Rez Download Manager\\rezdownloadmanager-mcp.exe"
    }
  }
}
```

Use the path from step 2 (in JSON, every `\` is written `\\`). Other assistants take the same thing: a command to start, no arguments.

## For AI tools that read the website

Separately from the server in the app, the website describes it for AI tools in an MCP server card, [/.well-known/mcp/server-card.json](https://misterdownloadmanager.com/.well-known/mcp/server-card.json), and has every page in Markdown (`/download.md` beside `/download.html`), so an assistant can read how to set RDM up: see [For AI tools and agents](https://misterdownloadmanager.com/agents.html). There is no MCP server on the website: the server always runs on your computer, next to the app.

## Privacy

RDM itself still sends nothing anywhere: the server talks only to the RDM on this computer, over the token-protected local channel. But what the assistant reads, it passes to its own AI service: when it lists your downloads, their file names, addresses and folders go to that service, under that service's privacy terms. Turn the automation API off, or remove the server from the assistant, when you don't want that.

## When it doesn't work

| The assistant says | What to do |
|---|---|
| Rez Download Manager isn't running | Start RDM. The server can't start it for you. |
| The automation API is off | Run `rezdownloadmanager-cli api on` with RDM running. |
| RDM didn't answer in time | A window in RDM may be waiting for you (a question, **Add torrent**); answer it and ask again. |
| RDM refused the request | RDM's channel file is from an earlier start; restart RDM. |
| The tools don't show up at all | Check the path in the assistant's settings, and restart the assistant. Started by hand, `rezdownloadmanager-mcp --help` says what it is. |

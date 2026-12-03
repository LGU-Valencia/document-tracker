# VALENCIA DMS – MCP Server

Gi-connect ang Document Tracker + Ticketing sa AI agents (Claude, OpenCode, Gemini CLI, Cursor, ChatGPT, etc.) pinaagi sa MCP.

## Setup
1. Pagmugna og dedicated DMS user (e.g. `mcp.agent`, role Supervisor/Technician). Ayaw gamita ang main admin.
2. `cd mcp-server` -> `npm install`
3. Copy `.env.example` -> `.env` ug usba, o i-set sa client config (ubos).
4. Siguroha nga nag-run ang backend (`DMS_API_URL`).

## Tools
Read: ticketing_stats, ticketing_list_service_requests, ticketing_list_borrow_slips, ticketing_list_technicians, ticketing_track, documents_list, documents_get, documents_timeline, documents_inbox, documents_outbox, offices_list.
Write (kung `DMS_ALLOW_WRITE=true` ra): ticketing_service_request_action, ticketing_borrow_slip_action.

## Stdio clients (local)
Claude Desktop `claude_desktop_config.json`:
```json
{ "mcpServers": { "valencia-dms": {
  "command": "node",
  "args": ["C:\\Users\\Joseph\\Downloads\\VALENCIA\\VALENCIA\\mcp-server\\src\\index.js"],
  "env": { "DMS_API_URL": "http://localhost:3000", "DMS_USERNAME": "mcp.agent", "DMS_PASSWORD": "***", "DMS_ALLOW_WRITE": "false" }
}}}
```
Claude Code:
```
claude mcp add valencia-dms -e DMS_API_URL=http://localhost:3000 -e DMS_USERNAME=mcp.agent -e DMS_PASSWORD=*** -- node C:\path\mcp-server\src\index.js
```
OpenCode `opencode.json`:
```json
{ "mcp": { "valencia-dms": { "type": "local", "command": ["node","C:\\path\\mcp-server\\src\\index.js"],
  "environment": { "DMS_API_URL": "http://localhost:3000", "DMS_USERNAME": "mcp.agent", "DMS_PASSWORD": "***" } } } }
```
Gemini CLI `~/.gemini/settings.json`:
```json
{ "mcpServers": { "valencia-dms": { "command": "node", "args": ["C:\\path\\mcp-server\\src\\index.js"],
  "env": { "DMS_API_URL": "http://localhost:3000", "DMS_USERNAME": "mcp.agent", "DMS_PASSWORD": "***" } } } }
```

## HTTP mode (ChatGPT, remote agents, agent routers)
```
$env:MCP_AUTH_TOKEN="taas-nga-random-token-16+"; npm run start:http
```
URL: `http://127.0.0.1:3333/mcp` (header `Authorization: Bearer <token>`). Para sa ChatGPT/online agents kinahanglan og HTTPS tunnel (Cloudflare Tunnel / ngrok) paingon sa port 3333. Ayaw i-expose nga walay token.

## Notes
- Grok, DeepSeek ug Agent Router kay modelo/router, dili MCP client; mugamit sila pinaagi sa MCP-capable app (e.g. OpenCode) nga naka-configure sa server.
- Ayaw i-commit ang `.env`. Ayaw i-paste ang password sa chat.

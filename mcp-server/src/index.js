#!/usr/bin/env node
// stdio transport: for Claude Desktop, Claude Code, OpenCode, Gemini CLI, Cursor, etc.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { buildServer } from './config.js';

const server = buildServer();
await server.connect(new StdioServerTransport());
console.error('[valencia-dms-mcp] stdio server ready');

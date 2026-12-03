#!/usr/bin/env node
// Streamable HTTP transport: for clients that connect by URL (ChatGPT, remote agents, agent routers).
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { buildServer } from './config.js';

const PORT = Number(process.env.MCP_PORT || 3333);
const HOST = process.env.MCP_HOST || '127.0.0.1';
const TOKEN = process.env.MCP_AUTH_TOKEN || '';
if (!TOKEN || TOKEN.length < 16) {
  console.error('Set MCP_AUTH_TOKEN (at least 16 characters). Clients must send it as "Authorization: Bearer <token>".');
  process.exit(1);
}

const authorized = (req) => {
  const given = Buffer.from((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  const want = Buffer.from(TOKEN);
  return given.length === want.length && timingSafeEqual(given, want);
};

const readBody = (req) => new Promise((resolve, reject) => {
  const chunks = [];
  let size = 0;
  req.on('data', (c) => { size += c.length; if (size > 1_000_000) { reject(new Error('Body too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : undefined); } catch (e) { reject(e); } });
  req.on('error', reject);
});

const httpServer = http.createServer(async (req, res) => {
  if (req.url === '/health') { res.writeHead(200).end('ok'); return; }
  if (!req.url?.startsWith('/mcp')) { res.writeHead(404).end(); return; }
  if (!authorized(req)) { res.writeHead(401, { 'www-authenticate': 'Bearer' }).end('Unauthorized'); return; }
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' }).end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null }));
    return;
  }
  try {
    const body = await readBody(req);
    // Stateless: a fresh server + transport per request.
    const server = buildServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => { transport.close(); server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  } catch (e) {
    if (!res.headersSent) res.writeHead(500).end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null }));
  }
});

httpServer.listen(PORT, HOST, () => console.error(`[valencia-dms-mcp] http://${HOST}:${PORT}/mcp`));

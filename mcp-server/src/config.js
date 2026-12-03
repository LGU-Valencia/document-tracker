import { DmsClient } from './dmsClient.js';
import { registerTools } from './tools.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

export function buildServer() {
  const dms = new DmsClient({
    baseUrl: process.env.DMS_API_URL || 'http://localhost:3000',
    username: process.env.DMS_USERNAME,
    password: process.env.DMS_PASSWORD,
  });
  const allowWrite = String(process.env.DMS_ALLOW_WRITE || '').toLowerCase() === 'true';
  const server = new McpServer({ name: 'valencia-dms', version: '1.0.0' }, {
    instructions: 'Tools for the VALENCIA Document Tracker and Ticketing system. ' +
      'Read tools are always available. Write tools (service request / borrow slip actions) exist only when the server runs with DMS_ALLOW_WRITE=true. ' +
      'Always confirm with the user before changing a request.',
  });
  registerTools(server, dms, { allowWrite });
  return server;
}

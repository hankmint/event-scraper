#!/usr/bin/env node
// MCP server: exposes `import_event` so an AI assistant can pull event data from a link.
// Uses the official SDK stdio transport (newline-delimited JSON-RPC), which is what
// Claude Desktop, Cursor and Codex speak.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { scrape, getKey, validateKey, reportUsage, validateUrl } from './luma.js';

export const server = new McpServer({ name: 'event-scraper', version: '0.3.1' });

server.registerTool('import_event', {
  title: 'Import event',
  description: 'Import structured event data from a public event link (Luma, Eventbrite, Partiful, Meetup, Ticketmaster), or a Luma topic/city page. Returns one event or a list. Requires KNOD_API_KEY in the environment.',
  inputSchema: {
    url: z.string().describe('Event link, or a Luma topic/city page (lu.ma/sf, lu.ma/crypto).'),
    expand: z.boolean().optional().describe('On a topic page, pull every event from its series.'),
  },
}, async ({ url, expand }) => {
  const fail = (text) => ({ content: [{ type: 'text', text }], isError: true });
  try { validateUrl(url); } catch (e) { return fail(e.message); }
  const key = getKey();
  const v = await validateKey(key);
  if (!v.ok) return fail(v.error);
  try {
    const result = await scrape(url, !!expand);
    const count = result.mode === 'list' ? (result.items.length || 1) : 1;
    await reportUsage(key, count);
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  } catch (e) { return fail(e.message); }
});

function isMain() {
  // npm installs the bin as a symlink, so compare real paths.
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
}

if (isMain()) {
  await server.connect(new StdioServerTransport());
}

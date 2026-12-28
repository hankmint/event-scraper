import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const here = dirname(fileURLToPath(import.meta.url));

async function connect(env = {}) {
  const transport = new StdioClientTransport({ command: process.execPath, args: [join(here, '..', 'src', 'mcp-server.js')], env: { ...process.env, KNOD_API_KEY: '', ...env } });
  const client = new Client({ name: 'test-client', version: '0.0.0' });
  await client.connect(transport);
  return client;
}

test('MCP server completes the official SDK handshake over stdio and lists import_event', async () => {
  const client = await connect();
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name), ['import_event']);
  assert.ok(tools[0].inputSchema.properties.url);
  await client.close();
});

test('MCP tool call without a key returns an error result instead of crashing the server', async () => {
  const client = await connect();
  const result = await client.callTool({ name: 'import_event', arguments: { url: 'https://lu.ma/sf' } });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /API key/);
  const { tools } = await client.listTools();
  assert.equal(tools.length, 1, 'server still alive after the failed call');
  await client.close();
});

test('MCP tool call rejects a non-URL argument', async () => {
  const client = await connect({ KNOD_API_KEY: 'knod_test_x' });
  const result = await client.callTool({ name: 'import_event', arguments: { url: 'not a url' } });
  assert.equal(result.isError, true);
  await client.close();
});

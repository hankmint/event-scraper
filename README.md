# event-scraper

Import structured event data (**name, date, location, cover image**) from **Luma, Eventbrite, Partiful, Meetup, and Ticketmaster**. CLI + MCP server.

**It runs on your machine, not in the cloud.** That is the whole trick: Meetup and Ticketmaster block datacentre IPs, so hosted scrapers get nothing back. A request from your laptop looks like a person, and works.

Requires Node 18+ and a Knod API key.

## Setup

Sign up at **https://import.knod.ai/signup**, copy the API key from your dashboard (it is shown once), then:

```bash
export KNOD_API_KEY=knod_live_...
```

## CLI

```bash
# run without installing
npx event-scraper https://luma.com/breakpoint2026

# or install globally
npm i -g event-scraper
event-scraper https://lu.ma/sf --csv
event-scraper https://lu.ma/crypto --expand   # pull every event from a topic's series
```

Output is JSON by default (`--csv` for CSV). A single event link returns one object; a Luma topic/city page returns a list.

```jsonc
// single event
{
  "name": "Solana Breakpoint 2026",
  "description": "...",
  "startDate": "2026-11-15", "startTime": "16:00",
  "endDate": "2026-11-17",  "endTime": "19:00",
  "location": "Olympia, Hammersmith Rd, London W14 8UX, UK",
  "imageUrl": "https://images.lumacdn.com/…",
  "sourceUrl": "https://luma.com/breakpoint2026"
}
```

## MCP server (for AI assistants: Claude, Cursor, Codex)

Exposes one tool, `import_event(url, expand?)`. Point your MCP client's command at:

```json
{
  "mcpServers": {
    "event-scraper": { "command": "npx", "args": ["-y", "-p", "event-scraper", "event-scraper-mcp"], "env": { "KNOD_API_KEY": "knod_live_..." } }
  }
}
```

The key goes in the `env` block; the server reads `KNOD_API_KEY` and sends it only in the `x-api-key` header.

## Upgrading from knod-events

This package replaces `knod-events`. Version 0.3.1 sends your key in a header; older versions put it in the URL, which the service now rejects. The old executable names `knod-events` and `knod-events-mcp` still work after `npm i -g event-scraper`.

## Hosted version

No-code / web + REST API: **https://import.knod.ai** (`POST /api/scrape` with your key in the `x-api-key` header, see https://import.knod.ai/docs).
Note: the hosted API can't reach sites that block cloud IPs (Meetup, Ticketmaster) ,  use this CLI locally for those.

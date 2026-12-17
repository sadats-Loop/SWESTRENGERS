# SWESTRANGERS — realtime starter

This starter contains:
- A Cloudflare Worker WebSocket gateway
- A Durable Object matchmaking/chat coordinator
- A Next.js client component for anonymous random chat

No accounts, database, or chat-history storage are used in this first milestone.

## Architecture

Browser --WSS--> Cloudflare Worker --internal fetch--> Matchmaker Durable Object

The first version uses one named Matchmaker Durable Object as a single matchmaking coordinator.
That is intentionally simple for an MVP. It is not yet a horizontally sharded production
matching system.

## 1. Deploy the Worker

Requirements:
- Node.js 20+
- npm
- A Cloudflare account

```bash
cd worker
npm install
npx wrangler login
npx wrangler dev
```

The local Worker will print a URL, usually `http://localhost:8787`.
The WebSocket endpoint is `/ws`.

To deploy:

```bash
npx wrangler deploy
```

After deployment, copy the Worker URL, for example:
`https://swestrangers-realtime.<your-subdomain>.workers.dev`

## 2. Connect the Next.js frontend

Copy `frontend/components/ChatClient.jsx` into your Next.js project.
Use it in `app/page.js`:

```jsx
import ChatClient from "../components/ChatClient";

export default function Home() {
  return <ChatClient />;
}
```

Create `frontend/.env.local` (or add this variable to your existing frontend):

```env
NEXT_PUBLIC_WS_URL=wss://swestrangers-realtime.<your-subdomain>.workers.dev/ws
```

For local development, use:

```env
NEXT_PUBLIC_WS_URL=ws://localhost:8787/ws
```

Restart the Next.js dev server after changing environment variables.

## Protocol

Client -> server:
- `chat:message` `{ "text": "hello" }`
- `match:next` `{}`
- `user:report` `{ "reason": "harassment" }`

Server -> client:
- `session:ready`
- `queue:waiting`
- `match:found` `{ "peer": "Stranger 1234" }`
- `chat:message` `{ "text": "...", "from": "Stranger 1234", "at": 123 }`
- `match:ended` `{ "reason": "stranger_skipped" }`
- `error` `{ "message": "..." }`

A visitor is automatically placed in the queue when the WebSocket connects.
When two visitors are waiting, the server pairs them.

## Current limitations — intentionally not production complete

- One global matchmaking Durable Object is a simple initial coordinator; it needs sharding
  and load testing before a large public launch.
- Reports are acknowledged but not persisted. Add a privacy-conscious moderation pipeline
  before public launch.
- Block is not implemented yet. It needs a safe temporary identity/rate-limit design even
  though the product has no accounts.
- Reconnect recovery is not implemented yet. A disconnected socket is removed and its peer
  is returned to the queue.
- Chat messages are relayed only; they are not written to storage.
- Games are not included in this first milestone. Add them as server-authoritative state
  machines after matching/chat tests pass.
- This is not end-to-end encryption.

## Basic test

1. Start the Worker with `npx wrangler dev`.
2. Open the frontend in two separate browser windows.
3. Click **Start chatting** in both.
4. Both should show a match.
5. Send messages from either window.
6. Click **Next stranger** to end the match and re-enter matching.

Do not deploy a public anonymous chat service until rate limits, reporting, abuse handling,
age/safety policy, and operational monitoring are implemented.

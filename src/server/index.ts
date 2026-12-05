import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { NAME_MAX, ROOM_CODE_LEN } from '../shared/constants';
import type { ClientMsg, ServerMsg } from '../shared/protocol';
import { Room, type Player } from './room';

const PORT = Number(process.env.PORT ?? 8787);
const STATIC_DIR = join(import.meta.dirname, '../../dist/client');
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]!)).replace(/^(\.\.[/\\])+/, '');
  let file = join(STATIC_DIR, path);
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(STATIC_DIR, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404).end('not found');
    return;
  }
  // 古い画面が残らないよう、HTML は保存させない。assets/ は中身でファイル名が変わるので、ずっと使い回してよい
  const cache = file.endsWith('index.html') ? 'no-store' : path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': cache });
  createReadStream(file).pipe(res);
});

const rooms = new Map<string, Room>();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function newRoom(): Room {
  let code: string;
  do {
    code = Array.from({ length: ROOM_CODE_LEN }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  const room = new Room(code, () => rooms.delete(code));
  rooms.set(code, room);
  return room;
}

/** クライアントからの入力は、ここで一度だけ検証する。 */
function parse(raw: string): ClientMsg | null {
  let m: any;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  const name = typeof m?.name === 'string' ? m.name.trim().slice(0, NAME_MAX) || 'ゲスト' : 'ゲスト';
  switch (m?.t) {
    case 'create':
      return { t: 'create', name };
    case 'join':
      return typeof m.code === 'string' ? { t: 'join', code: m.code.trim().toUpperCase(), name } : null;
    case 'ready':
      return { t: 'ready', ready: m.ready === true };
    case 'start':
    case 'leave':
      return { t: m.t };
    case 'submit':
      return typeof m.text === 'string' && typeof m.elapsedMs === 'number' && Number.isFinite(m.elapsedMs)
        ? { t: 'submit', text: m.text.slice(0, 200), elapsedMs: m.elapsedMs }
        : null;
    default:
      return null;
  }
}

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws: WebSocket & { alive?: boolean }) => {
  const send = (msg: ServerMsg) => ws.send(JSON.stringify(msg));
  const player: Player = { id: randomUUID(), name: '', send, ready: false, missed: false, done: false, ms: 0, totalPoints: 0, totalCorrect: 0 };
  let room: Room | undefined;

  const leave = () => {
    room?.leave(player.id);
    room = undefined;
  };
  const enter = (target: Room | undefined, name: string) => {
    if (!target) return send({ t: 'error', message: 'ルームが見つかりません' });
    player.name = name;
    const err = target.join(player);
    if (err) return send({ t: 'error', message: err });
    room = target;
  };

  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('close', leave);
  ws.on('message', (data) => {
    const msg = parse(data.toString());
    if (!msg) return;
    switch (msg.t) {
      case 'create':
        if (!room) enter(newRoom(), msg.name);
        break;
      case 'join':
        if (!room) enter(rooms.get(msg.code), msg.name);
        break;
      case 'ready':
        room?.setReady(player.id, msg.ready);
        break;
      case 'start': {
        const err = room?.start(player.id);
        if (err) send({ t: 'error', message: err });
        break;
      }
      case 'submit':
        room?.submit(player.id, msg.text, msg.elapsedMs);
        break;
      case 'leave':
        leave();
        break;
    }
  });
});

// 無反応の接続を落とす（モバイル回線は黙って切れることがある）
setInterval(() => {
  for (const ws of wss.clients as Set<WebSocket & { alive?: boolean }>) {
    if (!ws.alive) ws.terminate();
    else {
      ws.alive = false;
      ws.ping();
    }
  }
}, 30_000).unref();

server.listen(PORT, () => console.log(`QuickFlick server: http://localhost:${PORT}`));

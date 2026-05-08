// CosoCraft Multiplayer Server
// Usage: node CosoCraft-Server.js
// Requires: Node.js (https://nodejs.org) + run: npm install ws

const WebSocket = require('ws');
const http = require('http');
const PORT = process.env.PORT || 8080;

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/plain',
    'Access-Control-Allow-Origin': '*'
  });
  res.end('CosoCraft Server is running! Connect via WebSocket on port ' + PORT);
});

const wss = new WebSocket.Server({ server });
const players = {};
let worldSeed = Math.floor(Math.random() * 999999);

console.log('=================================');
console.log('  CosoCraft Multiplayer Server');
console.log('=================================');
console.log('Starting on port ' + PORT + '...');

wss.on('connection', (ws) => {
  const id = 'p' + Date.now() + Math.floor(Math.random() * 1000);
  players[id] = { ws, nick: 'Unknown', x: 50, y: 12, z: 50, yaw: 0 };
  console.log('[+] Player connected: ' + id + ' (total: ' + Object.keys(players).length + ')');

  // Send welcome + current player list
  ws.send(JSON.stringify({
    type: 'welcome',
    id,
    worldSeed,
    players: getPlayerList(id)
  }));

  broadcast({ type: 'playerJoin', id, nick: 'Unknown' }, id);

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data);

      if (msg.type === 'join') {
        players[id].nick = (msg.nick || 'Player').slice(0, 16);
        ws.send(JSON.stringify({ type: 'world', seed: worldSeed }));
        broadcast({ type: 'playerJoin', id, nick: players[id].nick }, id);
        console.log('[~] ' + players[id].nick + ' joined the game');
      }

      else if (msg.type === 'move') {
        players[id].x = msg.x;
        players[id].y = msg.y;
        players[id].z = msg.z;
        players[id].yaw = msg.yaw;
        broadcast({
          type: 'playerMove',
          id,
          nick: players[id].nick,
          x: msg.x, y: msg.y, z: msg.z, yaw: msg.yaw
        }, id);
      }

      else if (msg.type === 'chat') {
        const text = (msg.text || '').slice(0, 120);
        broadcast({ type: 'chat', nick: players[id].nick, text }, null);
        console.log('[Chat] ' + players[id].nick + ': ' + text);
      }

      else if (msg.type === 'blockBreak') {
        broadcast({ type: 'blockBreak', x: msg.x, y: msg.y, z: msg.z }, id);
      }

      else if (msg.type === 'blockPlace') {
        broadcast({ type: 'blockPlace', x: msg.x, y: msg.y, z: msg.z, bt: msg.bt }, id);
      }

    } catch (e) {
      console.error('Parse error:', e.message);
    }
  });

  ws.on('close', () => {
    console.log('[-] ' + players[id].nick + ' disconnected');
    broadcast({ type: 'playerLeave', id }, null);
    delete players[id];
  });

  ws.on('error', () => {});
});

function getPlayerList(excludeId) {
  return Object.entries(players)
    .filter(([pid]) => pid !== excludeId)
    .map(([pid, p]) => ({ id: pid, nick: p.nick, x: p.x, y: p.y, z: p.z }));
}

function broadcast(msg, excludeId) {
  const str = JSON.stringify(msg);
  Object.entries(players).forEach(([pid, p]) => {
    if (pid !== excludeId && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(str);
    }
  });
}

server.listen(PORT, () => {
  console.log('Server ready at ws://localhost:' + PORT);
  console.log('Share your IP address with friends to connect!');
  console.log('=================================');
});

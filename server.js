const WebSocket = require('ws');
const http = require('http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Game server is running!');
});

const wss = new WebSocket.Server({ server });
const players = {};
let nextId = 1;

const trains = [
  { id: 1, z: -10, speed: 0.35, cars: 3 },
  { id: 2, z: 10, speed: -0.25, cars: 4 }
];
const trainPos = { 1: -60, 2: 60 };

const coins = [];
for (let i = 0; i < 12; i++) {
  coins.push({ id: i, x: -25 + i * 4.5, y: 0.6, z: (Math.random() - 0.5) * 14, taken: false });
}

setInterval(() => {
  for (const t of trains) {
    trainPos[t.id] += t.speed;
    if (trainPos[t.id] > 80) trainPos[t.id] = -80;
    if (trainPos[t.id] < -80) trainPos[t.id] = 80;
  }
  broadcast({ type: 'trains', pos: trainPos });
}, 50);

wss.on('connection', ws => {
  const id = nextId++;
  const color = 'hsl(' + ((id * 67) % 360) + ', 80%, 60%)';
  players[id] = { x: 0, y: 1, z: 0, score: 0, color };

  ws.send(JSON.stringify({ type: 'init', id, players, coins, trains }));
  broadcast({ type: 'join', id, player: players[id] });

  ws.on('message', msg => {
    try {
      const d = JSON.parse(msg);
      if (d.type === 'move' && players[id]) {
        players[id].x = d.x;
        players[id].y = d.y;
        players[id].z = d.z;

        for (const c of coins) {
          if (c.taken) continue;
          const dist = Math.hypot(c.x - d.x, c.z - d.z);
          if (dist < 1.2 && Math.abs(d.y - c.y) < 2) {
            c.taken = true;
            players[id].score++;
            broadcast({ type: 'coin', id: c.id });
          }
        }

        broadcast({ type: 'update', id, x: d.x, y: d.y, z: d.z, score: players[id].score });
      }
    } catch (e) {}
  });

  ws.on('close', () => {
    delete players[id];
    broadcast({ type: 'leave', id });
  });
});

function broadcast(obj) {
  const str = JSON.stringify(obj);
  wss.clients.forEach(c => {
    if (c.readyState === WebSocket.OPEN) c.send(str);
  });
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Server on port ' + PORT));
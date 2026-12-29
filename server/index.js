const os = require('node:os');
const { createPrintMateServer } = require('./app');

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || '0.0.0.0';
const DB_PATH = process.env.DB_PATH || undefined;

function getLocalLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

const { httpServer, store } = createPrintMateServer({ dbPath: DB_PATH });

httpServer.listen(PORT, HOST, () => {
  const lanIp = getLocalLanIp();
  console.log(`PrintMate Order Hub server listening on:`);
  console.log(`  - Local Web:   http://localhost:${PORT}`);
  console.log(`  - Mobile LAN:  http://${lanIp}:${PORT}`);
});

function shutdown() {
  httpServer.close(() => {
    store.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

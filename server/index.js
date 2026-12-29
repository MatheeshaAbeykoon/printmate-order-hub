const { createPrintMateServer } = require('./app');

const PORT = Number(process.env.PORT) || 4000;
const DB_PATH = process.env.DB_PATH || undefined;

const { httpServer, store } = createPrintMateServer({ dbPath: DB_PATH });

httpServer.listen(PORT, () => {
  console.log(`PrintMate Order Hub server listening on http://localhost:${PORT}`);
});

function shutdown() {
  httpServer.close(() => {
    store.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

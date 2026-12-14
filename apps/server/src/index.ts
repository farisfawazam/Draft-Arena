import 'dotenv/config';
import { createServerApp } from './app';

const PORT = Number(process.env.PORT ?? 4000);

const serverApp = createServerApp({
  autoSyncMeta: process.env.AUTO_SYNC_META !== 'false',
});

serverApp.httpServer.listen(PORT, () => {
  console.log(
    `[DraftArena Server] listening on http://localhost:${PORT} (storage: ${serverApp.repository.mode})`,
  );
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[DraftArena Server] received ${signal}, shutting down...`);
  await serverApp.close();
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

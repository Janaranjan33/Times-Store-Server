import './config/loadEnv.js';
import mongoose from 'mongoose';

const [{ default: app }, { connectDatabase }] = await Promise.all([
  import('./app.js'),
  import('./config/database.js'),
]);

const port = Number(process.env.PORT) || 5000;

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`API listening on port ${port}`);
});

async function connectDatabaseWithRetry() {
  let retry = 0;
  while (true) {
    try {
      await connectDatabase();
      return;
    } catch (error) {
      retry += 1;
      const delay = Math.min(5_000 * (2 ** Math.min(retry - 1, 3)), 30_000);
      console.error(`MongoDB connection failed (attempt ${retry}): ${error.message}`);
      console.error(`Retrying MongoDB connection in ${delay / 1000} seconds.`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

void connectDatabaseWithRetry();

server.on('error', async (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`API port ${port} is already in use. Stop the other server or set a different PORT in server/.env.`);
  } else {
    console.error(`API failed to listen: ${error.message}`);
  }
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});

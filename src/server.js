import './config/loadEnv.js';
import mongoose from 'mongoose';

const [{ default: app }, { connectDatabase }] = await Promise.all([
  import('./app.js'),
  import('./config/database.js'),
]);

const port = Number(process.env.PORT) || 5000;

try {
  await connectDatabase();
} catch (error) {
  console.error(`MongoDB connection failed: ${error.message}`);
}

const server = app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});

server.on('error', async (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`API port ${port} is already in use. Stop the other server or set a different PORT in server/.env.`);
  } else {
    console.error(`API failed to listen: ${error.message}`);
  }
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});

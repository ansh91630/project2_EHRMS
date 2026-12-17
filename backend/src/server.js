require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const app = require('./app');
const { connectDB } = require('./config/db');
const { seedDatabaseIfEmpty } = require('./seed/seedData');

const PORT = process.env.PORT || 5000;

async function startServer() {
  await connectDB();

  // Auto-seed sample data when running with embedded in-memory DB for instant demo readiness
  if (process.env.USE_IN_MEMORY_DB === 'true') {
    await seedDatabaseIfEmpty();
  }

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next();
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret_key_change_in_prod');
      socket.userId = decoded.id;
      return next();
    } catch {
      return next();
    }
  });

  io.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(socket.userId.toString());
    }
  });

  app.set('io', io);

  server.listen(PORT, () => {
    console.log(`HRMS API server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

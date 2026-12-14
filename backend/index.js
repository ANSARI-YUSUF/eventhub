const mongoose = require("mongoose");
const { loadEnvFile } = require("./src/utils/env");

loadEnvFile();

const { createApp } = require("./src/app");
const { resolveJwtSecret } = require("./src/auth");
const { connectDb, disconnectDb, seedDatabase } = require("./src/db");

const hostname = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT) || 3000;

const startServer = async () => {
  const jwtSecret = resolveJwtSecret();
  await connectDb();
  await seedDatabase();

  const { server } = createApp({ jwtSecret });
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  server.keepAliveTimeout = 65_000;

  const conn = mongoose.connection;
  const dbLabel =
    conn.host && !["127.0.0.1", "localhost"].includes(conn.host)
      ? `MongoDB Atlas (${conn.name})`
      : `MongoDB (${conn.host}:${conn.port}/${conn.name})`;

  server.listen(port, hostname, () => {
    console.log(`Server running at http://${hostname}:${port}/ (${dbLabel})`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
};

startServer().catch((err) => {
  console.error("Failed to start server:", err.message || err);
  process.exit(1);
});

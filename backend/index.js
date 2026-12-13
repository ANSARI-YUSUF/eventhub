const { createApp } = require("./src/app");
const { connectDb, seedDatabase } = require("./src/db");

const hostname = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT) || 3000;

const startServer = async () => {
  await connectDb();
  await seedDatabase();

  const { server } = createApp();
  server.listen(port, hostname, () => {
    console.log(`Server running at http://${hostname}:${port}/ (MongoDB connected)`);
  });
};

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

const { loadEnvFile } = require("../backend/src/utils/env");

loadEnvFile();

const { createApp } = require("../backend/src/app");
const { resolveJwtSecret } = require("../backend/src/auth");
const { connectDb, seedDatabase } = require("../backend/src/db");
const { sendJson } = require("../backend/src/utils/http");

let readyPromise = null;
let cachedHandler = null;

async function getHandler() {
  if (!readyPromise) {
    readyPromise = (async () => {
      const jwtSecret = resolveJwtSecret();
      await connectDb();
      await seedDatabase();
      const { handler } = createApp({ jwtSecret });
      cachedHandler = handler;
      return handler;
    })().catch((err) => {
      readyPromise = null;
      cachedHandler = null;
      throw err;
    });
  }
  return cachedHandler || readyPromise;
}

module.exports = async function vercelHandler(req, res) {
  try {
    const handler = await getHandler();
    return await handler(req, res);
  } catch (err) {
    console.error("Vercel serverless startup error:", err);
    sendJson(res, 500, { message: "Service initialization failed." });
  }
};

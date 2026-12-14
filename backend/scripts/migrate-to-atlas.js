const mongoose = require("mongoose");
const { loadEnvFile } = require("../src/utils/env");

loadEnvFile();

const LOCAL_URI =
  process.env.SOURCE_MONGODB_URI || "mongodb://127.0.0.1:27017/eventhub";
const TARGET_URI = process.env.TARGET_MONGODB_URI || process.env.MONGODB_URI;

const COLLECTIONS = ["users", "events", "bookings"];

async function migrateCollection(sourceConn, targetConn, name) {
  const docs = await sourceConn.db.collection(name).find({}).toArray();
  if (docs.length === 0) {
    console.log(`${name}: 0 documents in source, skipping.`);
    return;
  }

  const ops = docs.map((doc) => ({
    updateOne: {
      filter: { _id: doc._id },
      update: { $setOnInsert: doc },
      upsert: true,
    },
  }));

  const result = await targetConn.db
    .collection(name)
    .bulkWrite(ops, { ordered: false });
  console.log(
    `${name}: source=${docs.length}, inserted=${result.upsertedCount}, already_present=${docs.length - result.upsertedCount}`
  );
}

async function main() {
  if (!TARGET_URI || !/^mongodb(\+srv)?:\/\//i.test(TARGET_URI)) {
    throw new Error(
      "Set MONGODB_URI (or TARGET_MONGODB_URI) in backend/.env to your MongoDB Atlas URI before migrating."
    );
  }
  if (LOCAL_URI === TARGET_URI) {
    throw new Error("Source and target MongoDB URIs must be different.");
  }

  const sourceConn = await mongoose
    .createConnection(LOCAL_URI, { serverSelectionTimeoutMS: 10_000 })
    .asPromise();
  const targetConn = await mongoose
    .createConnection(TARGET_URI, { serverSelectionTimeoutMS: 10_000 })
    .asPromise();

  try {
    console.log("Connected to local MongoDB and target MongoDB Atlas.");
    for (const col of COLLECTIONS) {
      await migrateCollection(sourceConn, targetConn, col);
    }
    console.log("Migration complete.");
  } finally {
    await Promise.all([sourceConn.close(), targetConn.close()]);
  }
}

main().catch((err) => {
  console.error("Migration failed:", err.message || err);
  process.exit(1);
});

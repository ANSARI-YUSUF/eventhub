const mongoose = require("mongoose");
const { hashPassword } = require("./auth");
const { User } = require("./models/User");
const { Event } = require("./models/Event");
const { Booking } = require("./models/Booking");

const LOCAL_FALLBACK_URI = "mongodb://127.0.0.1:27017/eventhub";
const DEFAULT_MONGODB_URI = process.env.MONGODB_URI || LOCAL_FALLBACK_URI;
let pendingConnectPromise = null;

function resolveMongoUri(overrideUri) {
  if (overrideUri) return overrideUri;
  const envUri = process.env.MONGODB_URI;
  if (process.env.NODE_ENV === "production") {
    if (!envUri || !/^mongodb(\+srv)?:\/\//i.test(envUri)) {
      throw new Error(
        "FATAL: In production, MONGODB_URI must be set to your MongoDB Atlas connection string."
      );
    }
    return envUri;
  }
  return envUri || LOCAL_FALLBACK_URI;
}

const daysFromNow = (days, hour = 18) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
};

const hoursFromNow = (hours) => new Date(Date.now() + hours * 60 * 60 * 1000);

const connectDb = async (uri) => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (pendingConnectPromise) {
    return pendingConnectPromise;
  }
  const targetUri = resolveMongoUri(uri);
  pendingConnectPromise = (async () => {
    try {
      await mongoose.connect(targetUri, {
        serverSelectionTimeoutMS: 10_000,
      });
      await Promise.all([User.init(), Event.init(), Booking.init()]);
      return mongoose.connection;
    } catch (err) {
      pendingConnectPromise = null;
      throw err;
    }
  })();
  return pendingConnectPromise;
};

const disconnectDb = async () => {
  pendingConnectPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

const ensureSeedUser = async ({ name, username, email, password, role }) => {
  const existing = await User.findOne({ email });
  if (existing) return existing;
  return User.create({
    name,
    ...(username ? { username } : {}),
    email,
    passwordHash: hashPassword(password),
    role,
  });
};

const seedDatabase = async () => {
  const isProd = process.env.NODE_ENV === "production";

  // Normalize any legacy "user" role documents to "customer"
  await User.updateMany({ role: "user" }, { $set: { role: "customer" } });

  // Provision initial admin without overwriting an already-configured password
  const existingAdmin = await User.findOne({
    $or: [{ username: "admin" }, { email: "admin@eventhub.com" }],
  });
  if (existingAdmin) {
    if (
      existingAdmin.username !== "admin" ||
      existingAdmin.role !== "admin"
    ) {
      await User.updateOne(
        { _id: existingAdmin._id },
        { $set: { username: "admin", role: "admin" } }
      );
    }
  } else {
    const initialAdminPassword = isProd
      ? process.env.ADMIN_INITIAL_PASSWORD
      : process.env.ADMIN_INITIAL_PASSWORD || "admin";

    if (isProd) {
      if (!initialAdminPassword || initialAdminPassword.length < 12) {
        console.warn(
          "No admin account exists yet. Set ADMIN_INITIAL_PASSWORD (>= 12 chars) to provision one."
        );
      } else {
        await User.create({
          name: "System Admin",
          username: "admin",
          email: "admin@eventhub.com",
          passwordHash: hashPassword(initialAdminPassword),
          role: "admin",
        });
      }
    } else {
      await User.create({
        name: "System Admin",
        username: "admin",
        email: "admin@eventhub.com",
        passwordHash: hashPassword(initialAdminPassword),
        role: "admin",
      });
    }
  }

  // Never seed demo user accounts or sample events in production unless explicitly requested
  if (isProd && process.env.SEED_DEMO_DATA !== "true") {
    return;
  }

  await ensureSeedUser({
    name: "Alex Rivera",
    email: "customer@eventhub.com",
    password: "password123",
    role: "customer",
  });

  const organizer = await ensureSeedUser({
    name: "Jordan Brooks",
    email: "organizer@eventhub.com",
    password: "organizer123",
    role: "organizer",
  });

  const eventCount = await Event.countDocuments();
  if (eventCount === 0) {
    await Event.insertMany([
      {
        eventCode: "CONF-2026-01",
        name: "AI & Cloud Engineering Summit",
        venue: "Moscone West, San Francisco",
        category: "conference",
        dateTime: daysFromNow(3, 9),
        ticketPrice: 79,
        seatsAvailable: 42,
        totalSeats: 120,
        organizerId: organizer._id,
        organizerName: organizer.name,
        description:
          "Deep-dive sessions on distributed systems, LLM production pipelines, and modern cloud architecture.",
        accent: "from-indigo-600 to-violet-600",
      },
      {
        eventCode: "CONC-2026-02",
        name: "Midnight Synthwave Live",
        venue: "The Fox Theater, Oakland",
        category: "concert",
        dateTime: daysFromNow(5, 20),
        ticketPrice: 45,
        seatsAvailable: 18,
        totalSeats: 200,
        organizerId: organizer._id,
        organizerName: organizer.name,
        description:
          "Immersive audiovisual concert featuring analog synth ensembles and special guest DJs.",
        accent: "from-fuchsia-600 to-rose-600",
      },
      {
        eventCode: "THEA-2026-03",
        name: "Modern Stagecraft: Glass Horizon",
        venue: "Civic Theatre, Seattle",
        category: "theatre",
        dateTime: daysFromNow(7, 19),
        ticketPrice: 55,
        seatsAvailable: 0,
        totalSeats: 80,
        organizerId: organizer._id,
        organizerName: organizer.name,
        description:
          "Award-winning contemporary drama exploring technology, memory, and human connection.",
        accent: "from-amber-500 to-orange-600",
      },
      {
        eventCode: "CONF-2026-04",
        name: "Frontend Craft & React Conf",
        venue: "Convention Center, Austin",
        category: "conference",
        dateTime: daysFromNow(12, 9),
        ticketPrice: 120,
        seatsAvailable: 185,
        totalSeats: 300,
        organizerId: organizer._id,
        organizerName: organizer.name,
        description:
          "Two tracks covering React 19 concurrent patterns, edge rendering, and performance profiling.",
        accent: "from-sky-500 to-indigo-600",
      },
      {
        eventCode: "SPRT-2026-05",
        name: "City Night 10K Championship",
        venue: "Waterfront Park, Portland",
        category: "sports",
        dateTime: daysFromNow(9, 19),
        ticketPrice: 25,
        seatsAvailable: 64,
        totalSeats: 150,
        organizerId: organizer._id,
        organizerName: organizer.name,
        description:
          "Illuminated riverside 10K run with pacers, hydration stations, and recovery lounge.",
        accent: "from-emerald-500 to-teal-600",
      },
      {
        eventCode: "CONF-2026-06",
        name: "Full-Stack API Bootcamp",
        venue: "Innovation Hub, Chicago",
        category: "conference",
        dateTime: hoursFromNow(-2),
        ticketPrice: 35,
        seatsAvailable: 12,
        totalSeats: 60,
        organizerId: organizer._id,
        organizerName: organizer.name,
        description:
          "Hands-on session focused on REST APIs, authentication, and zero-downtime deployments.",
        accent: "from-slate-600 to-slate-800",
      },
    ]);
  } else {
    await Event.updateMany(
      { organizerId: null },
      { $set: { organizerId: organizer._id, organizerName: organizer.name } }
    );
    const missingNameEvents = await Event.find({
      $or: [{ organizerName: "" }, { organizerName: { $exists: false } }],
      organizerId: { $ne: null },
    });
    if (missingNameEvents.length > 0) {
      const userIds = [...new Set(missingNameEvents.map((e) => e.organizerId.toString()))];
      const owners = await User.find({ _id: { $in: userIds } }, "name");
      const ownerMap = new Map(owners.map((u) => [u._id.toString(), u.name]));
      await Promise.all(
        missingNameEvents.map((evt) => {
          const ownerName = ownerMap.get(evt.organizerId.toString());
          if (!ownerName) return Promise.resolve();
          return Event.updateOne(
            { _id: evt._id },
            { $set: { organizerName: ownerName } }
          );
        })
      );
    }
  }
};

module.exports = {
  DEFAULT_MONGODB_URI,
  resolveMongoUri,
  connectDb,
  disconnectDb,
  seedDatabase,
};

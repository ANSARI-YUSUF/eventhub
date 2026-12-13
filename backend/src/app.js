const { createServer } = require("node:http");
const mongoose = require("mongoose");
const { DEFAULT_SECRET, verifyJwt } = require("./auth");
const { User } = require("./models/User");
const { Booking } = require("./models/Booking");
const { sendJson } = require("./utils/http");
const { handleAuthRoute } = require("./routes/auth");
const { handleEventRoute } = require("./routes/events");
const { handleBookingRoute } = require("./routes/bookings");

function createApp({ jwtSecret = DEFAULT_SECRET } = {}) {
  async function authenticate(req, res) {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      sendJson(res, 401, {
        message: "Authentication required. Missing Bearer token.",
      });
      return null;
    }

    const token = authHeader.slice(7).trim();
    try {
      const payload = verifyJwt(token, jwtSecret);
      if (!mongoose.Types.ObjectId.isValid(payload.sub)) {
        sendJson(res, 401, { message: "Invalid authentication token." });
        return null;
      }
      const user = await User.findById(payload.sub);
      if (!user) {
        sendJson(res, 401, { message: "Invalid authentication token." });
        return null;
      }
      return user;
    } catch (err) {
      sendJson(res, 401, { message: err.message || "Invalid or expired token." });
      return null;
    }
  }

  function requireRole(user, res, allowedRoles) {
    if (!user || !allowedRoles.includes(user.role)) {
      sendJson(res, 403, {
        message: `Access denied. Required role: ${allowedRoles.join(" or ")}.`,
      });
      return false;
    }
    return true;
  }

  async function handler(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, DELETE, OPTIONS"
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization"
    );

    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";

    try {
      if (req.method === "GET" && pathname === "/") {
        sendJson(res, 200, {
          service: "EventHub Booking API",
          database:
            mongoose.connection.readyState === 1 ? "connected" : "disconnected",
          status: "ok",
        });
        return;
      }

      if (pathname.startsWith("/api/auth")) {
        const handled = await handleAuthRoute(req, res, pathname, {
          authenticate,
          jwtSecret,
        });
        if (handled) return;
      }

      if (
        pathname.startsWith("/api/events") ||
        pathname.startsWith("/api/bookings") ||
        pathname.startsWith("/api/admin")
      ) {
        const currentUser = await authenticate(req, res);
        if (!currentUser) return;

        if (
          await handleBookingRoute(req, res, pathname, currentUser)
        ) {
          return;
        }

        if (
          await handleEventRoute(
            req,
            res,
            url,
            pathname,
            currentUser,
            requireRole
          )
        ) {
          return;
        }

        if (req.method === "GET" && pathname === "/api/admin/users") {
          if (!requireRole(currentUser, res, ["admin"])) return;
          const users = await User.find().sort({ createdAt: -1 });
          sendJson(res, 200, { users: users.map((u) => u.toJSON()) });
          return;
        }

        if (req.method === "GET" && pathname === "/api/admin/bookings") {
          if (!requireRole(currentUser, res, ["admin"])) return;
          const bookings = await Booking.find()
            .populate("eventId")
            .populate("userId")
            .sort({ bookedAt: -1 });
          sendJson(res, 200, { bookings: bookings.map((b) => b.toJSON()) });
          return;
        }
      }

      sendJson(res, 404, {
        message: `Route not found: ${req.method} ${pathname}`,
      });
    } catch (err) {
      if (err?.code === 11000) {
        sendJson(res, 409, {
          message: "Duplicate record violates unique constraint.",
        });
        return;
      }
      const status =
        err.message === "Invalid JSON request body." ||
        err.name === "ValidationError"
          ? 400
          : 500;
      sendJson(res, status, { message: err.message || "Internal server error." });
    }
  }

  const server = createServer(handler);
  return { server, handler };
}

module.exports = { createApp };

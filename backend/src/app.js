const { createServer } = require("node:http");
const mongoose = require("mongoose");
const { resolveJwtSecret, verifyJwt } = require("./auth");
const { User } = require("./models/User");
const { Booking } = require("./models/Booking");
const { sendJson } = require("./utils/http");
const { createRateLimiter } = require("./utils/rateLimit");
const { handleAuthRoute } = require("./routes/auth");
const { handleEventRoute } = require("./routes/events");
const { handleBookingRoute } = require("./routes/bookings");

const DEFAULT_DEV_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

function parseAllowedOrigins(corsOrigins) {
  const vercelOrigins = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .filter(Boolean)
    .map((host) => `https://${host.trim()}`);

  if (Array.isArray(corsOrigins)) {
    return [...new Set([...corsOrigins.map((o) => o.trim()).filter(Boolean), ...vercelOrigins])];
  }
  const raw = corsOrigins ?? process.env.CORS_ORIGINS;
  if (typeof raw === "string") {
    return [
      ...new Set([
        ...raw
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean),
        ...vercelOrigins,
      ]),
    ];
  }
  return process.env.NODE_ENV === "production"
    ? vercelOrigins
    : [...DEFAULT_DEV_ORIGINS, ...vercelOrigins];
}

function applySecurityHeaders(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "geolocation=(), microphone=(), camera=()"
  );
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");

  const isHttps =
    req.socket?.encrypted ||
    req.headers["x-forwarded-proto"] === "https" ||
    process.env.NODE_ENV === "production";
  if (isHttps) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }
}

function createApp({
  jwtSecret,
  corsOrigins,
  authRateLimit = { windowMs: 15 * 60 * 1000, maxRequests: 30 },
  apiRateLimit = { windowMs: 60 * 1000, maxRequests: 240 },
} = {}) {
  const signingSecret = resolveJwtSecret(jwtSecret);
  const allowedOrigins = parseAllowedOrigins(corsOrigins);
  const checkAuthLimit = createRateLimiter(authRateLimit);
  const checkApiLimit = createRateLimiter(apiRateLimit);

  async function authenticate(req, res) {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      sendJson(res, 401, {
        message: "Authentication required. Missing Bearer token.",
      });
      return null;
    }

    const token = authHeader.slice(7).trim();
    if (!token || token.length > 4096) {
      sendJson(res, 401, { message: "Invalid authentication token." });
      return null;
    }

    try {
      const payload = verifyJwt(token, signingSecret);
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
    } catch {
      sendJson(res, 401, { message: "Invalid or expired token." });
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
    applySecurityHeaders(req, res);

    const requestOrigin = req.headers.origin;
    if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
      res.setHeader("Access-Control-Allow-Origin", requestOrigin);
      res.setHeader("Vary", "Origin");
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, DELETE, OPTIONS"
      );
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization"
      );
    }

    if (req.method === "OPTIONS") {
      if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
        res.statusCode = 403;
        res.end();
        return;
      }
      res.statusCode = 204;
      res.end();
      return;
    }

    let url;
    try {
      url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    } catch {
      sendJson(res, 400, { message: "Malformed request URL." });
      return;
    }
    const pathname = url.pathname.replace(/\/+$/, "") || "/";

    const generalCheck = checkApiLimit(req, "api");
    if (!generalCheck.allowed) {
      res.setHeader("Retry-After", String(generalCheck.retryAfterSec));
      sendJson(res, 429, {
        message: "Too many requests. Please slow down and try again shortly.",
      });
      return;
    }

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
        if (
          req.method === "POST" &&
          (pathname === "/api/auth/login" || pathname === "/api/auth/register")
        ) {
          const authCheck = checkAuthLimit(req, pathname);
          if (!authCheck.allowed) {
            res.setHeader("Retry-After", String(authCheck.retryAfterSec));
            sendJson(res, 429, {
              message:
                "Too many authentication attempts. Please try again later.",
            });
            return;
          }
        }

        const handled = await handleAuthRoute(req, res, pathname, {
          authenticate,
          jwtSecret: signingSecret,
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

        if (await handleBookingRoute(req, res, pathname, currentUser)) {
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
      const isClientError =
        err.message === "Invalid JSON request body." ||
        err.message === "Request body must be a JSON object." ||
        err.message === "Request payload too large." ||
        err.name === "ValidationError";
      const status =
        err.message === "Request payload too large."
          ? 413
          : isClientError
          ? 400
          : 500;
      if (status === 500) {
        console.error("Unhandled request error:", err);
      }
      sendJson(res, status, {
        message:
          status === 500
            ? "Internal server error."
            : err.message || "Bad request.",
      });
    }
  }

  const server = createServer(handler);
  return { server, handler };
}

module.exports = { createApp };

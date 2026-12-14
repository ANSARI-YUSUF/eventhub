const { hashPassword, verifyPassword, signJwt } = require("../auth");
const { User, REGISTERABLE_ROLES } = require("../models/User");
const { sendJson, readJsonBody } = require("../utils/http");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function issueToken(user, jwtSecret) {
  return signJwt(
    { sub: user.id, email: user.email, role: user.role, name: user.name },
    jwtSecret
  );
}

async function handleAuthRoute(req, res, pathname, { authenticate, jwtSecret }) {
  if (req.method === "POST" && pathname === "/api/auth/register") {
    const body = await readJsonBody(req);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role =
      body.role === undefined
        ? "customer"
        : typeof body.role === "string"
        ? body.role.trim().toLowerCase()
        : "";

    if (name.length < 2 || name.length > 100) {
      sendJson(res, 400, {
        message: "Name must be between 2 and 100 characters.",
      });
      return true;
    }
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      sendJson(res, 400, { message: "Valid email address is required." });
      return true;
    }
    if (password.length < 8 || password.length > 128) {
      sendJson(res, 400, {
        message: "Password must be between 8 and 128 characters.",
      });
      return true;
    }
    if (!REGISTERABLE_ROLES.includes(role)) {
      sendJson(res, 403, {
        message: `Public registration only supports: ${REGISTERABLE_ROLES.join(", ")}.`,
      });
      return true;
    }

    const existing = await User.findOne({ email });
    if (existing) {
      sendJson(res, 409, { message: "An account with this email already exists." });
      return true;
    }

    const created = await User.create({
      name,
      email,
      passwordHash: hashPassword(password),
      role,
    });

    const user = created.toJSON();
    sendJson(res, 201, { user, token: issueToken(user, jwtSecret) });
    return true;
  }

  if (req.method === "POST" && pathname === "/api/auth/login") {
    const body = await readJsonBody(req);
    const rawId = body.identifier ?? body.username ?? body.email;
    const identifier =
      typeof rawId === "string" ? rawId.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (
      !identifier ||
      !password ||
      identifier.length > 254 ||
      password.length > 128
    ) {
      sendJson(res, 400, { message: "Username/email and password are required." });
      return true;
    }

    const found = await User.findOne({
      $or: [{ email: identifier }, { username: identifier }],
    });
    if (!found || !verifyPassword(password, found.passwordHash)) {
      sendJson(res, 401, { message: "Invalid credentials." });
      return true;
    }

    const user = found.toJSON();
    sendJson(res, 200, { user, token: issueToken(user, jwtSecret) });
    return true;
  }

  if (req.method === "GET" && pathname === "/api/auth/me") {
    const currentUser = await authenticate(req, res);
    if (currentUser) {
      sendJson(res, 200, { user: currentUser.toJSON() });
    }
    return true;
  }

  return false;
}

module.exports = { handleAuthRoute };

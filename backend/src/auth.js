const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");

const DEFAULT_SECRET =
  process.env.JWT_SECRET || "eventhub-dev-jwt-secret-change-in-prod";

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signJwt(payload, secret = DEFAULT_SECRET) {
  return jwt.sign(payload, secret, { expiresIn: "24h" });
}

function verifyJwt(token, secret = DEFAULT_SECRET) {
  if (!token || typeof token !== "string") {
    throw new Error("Missing token");
  }
  return jwt.verify(token, secret);
}

module.exports = {
  DEFAULT_SECRET,
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
};

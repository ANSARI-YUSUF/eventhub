const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");

const DEV_FALLBACK_SECRET = "eventhub-dev-jwt-secret-change-in-prod";
const isProduction = () => process.env.NODE_ENV === "production";

function resolveJwtSecret(overrideSecret) {
  if (overrideSecret) return overrideSecret;
  const envSecret = process.env.JWT_SECRET;
  if (isProduction()) {
    if (
      !envSecret ||
      envSecret.length < 32 ||
      envSecret === DEV_FALLBACK_SECRET
    ) {
      throw new Error(
        "FATAL: In production, JWT_SECRET must be set to a unique secret of at least 32 characters."
      );
    }
    return envSecret;
  }
  return envSecret || DEV_FALLBACK_SECRET;
}

const DEFAULT_SECRET = isProduction()
  ? process.env.JWT_SECRET || ""
  : process.env.JWT_SECRET || DEV_FALLBACK_SECRET;

const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 };

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto
    .scryptSync(password, salt, 64, SCRYPT_OPTIONS)
    .toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > 128 ||
    typeof storedHash !== "string" ||
    !storedHash.includes(":")
  ) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(":");
  if (
    !salt ||
    !keyHex ||
    !/^[0-9a-f]+$/i.test(salt) ||
    !/^[0-9a-f]+$/i.test(keyHex) ||
    keyHex.length % 2 !== 0
  ) {
    return false;
  }
  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = crypto.scryptSync(password, salt, 64, SCRYPT_OPTIONS);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function signJwt(payload, secret) {
  const signingKey = resolveJwtSecret(secret);
  return jwt.sign(payload, signingKey, {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "24h",
  });
}

function verifyJwt(token, secret) {
  if (!token || typeof token !== "string") {
    throw new Error("Missing token");
  }
  const verifyKey = resolveJwtSecret(secret);
  return jwt.verify(token, verifyKey, { algorithms: ["HS256"] });
}

module.exports = {
  DEFAULT_SECRET,
  resolveJwtSecret,
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
};

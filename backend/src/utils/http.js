const mongoose = require("mongoose");

const MAX_JSON_BODY_BYTES = 64 * 1024;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeParsedValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeParsedValue);
  }
  if (value && typeof value === "object") {
    const clean = {};
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      clean[key] = sanitizeParsedValue(value[key]);
    }
    return clean;
  }
  return value;
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;

    req.on("data", (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > MAX_JSON_BODY_BYTES) {
        settled = true;
        reject(new Error("Request payload too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (settled) return;
      settled = true;
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(new Error("Request body must be a JSON object."));
          return;
        }
        resolve(sanitizeParsedValue(parsed));
      } catch {
        reject(new Error("Invalid JSON request body."));
      }
    });

    req.on("error", () => {
      if (!settled) {
        settled = true;
        reject(new Error("Failed to read request body."));
      }
    });
  });
}

function validateObjectId(id, label, res) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    sendJson(res, 404, { message: `${label} not found.` });
    return false;
  }
  return true;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = {
  sendJson,
  readJsonBody,
  validateObjectId,
  escapeRegex,
};

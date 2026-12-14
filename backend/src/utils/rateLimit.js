function getClientIp(req) {
  if (process.env.TRUST_PROXY === "true") {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
      return forwarded.split(",")[0].trim();
    }
  }
  return req.socket?.remoteAddress || "unknown";
}

function createRateLimiter({ windowMs, maxRequests }) {
  const hits = new Map();
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const recent = timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) {
        hits.delete(key);
      } else {
        hits.set(key, recent);
      }
    }
  }, Math.max(windowMs, 60_000));
  if (typeof timer.unref === "function") {
    timer.unref();
  }

  return function checkLimit(req, scope = "global") {
    const now = Date.now();
    const cutoff = now - windowMs;
    const key = `${scope}:${getClientIp(req)}`;
    const recent = (hits.get(key) || []).filter((t) => t > cutoff);

    if (recent.length >= maxRequests) {
      hits.set(key, recent);
      const retryAfterSec = Math.max(
        1,
        Math.ceil((recent[0] + windowMs - now) / 1000)
      );
      return { allowed: false, retryAfterSec };
    }

    recent.push(now);
    hits.set(key, recent);
    return { allowed: true, retryAfterSec: 0 };
  };
}

module.exports = { createRateLimiter, getClientIp };

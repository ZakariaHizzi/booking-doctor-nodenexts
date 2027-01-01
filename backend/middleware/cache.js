import cacheService, {
  DEFAULT_TTL_SECONDS,
} from "../src/services/cache.service.js";

// Requests waiting on the same cache key share one downstream response.
const inFlightResponses = new Map();

function buildCacheKey(prefix, req) {
  const url = new URL(req.originalUrl, "http://localhost");
  const query = [...url.searchParams.entries()].sort((a, b) => {
    if (a[0] !== b[0]) return a[0].localeCompare(b[0]);
    return a[1].localeCompare(b[1]);
  });
  const search = new URLSearchParams(query).toString();
  return `${prefix}${url.pathname}${search ? `?${search}` : ""}`;
}

export function cacheMiddleware(prefix = "cache:", ttlSeconds = DEFAULT_TTL_SECONDS) {
  return (req, res, next) => {
    // Only public GET routes are mounted with this middleware.
    if (req.method !== "GET") return next();

    const key = buildCacheKey(prefix, req);

    const cached = cacheService.get(key);
    if (cached !== undefined) {
      res.set("X-Cache", "HIT");
      return res.json(cached);
    }

    const pending = inFlightResponses.get(key);
    if (pending) {
      res.set("X-Cache", "MISS");
      pending
        .then((entry) => {
          if (entry.error) return next(entry.error);
          if (entry.body === undefined) return res.status(entry.status).end();
          return res.status(entry.status).json(entry.body);
        })
        .catch(next);
      return;
    }

    let resolveFlight;
    const flight = new Promise((resolve) => {
      resolveFlight = resolve;
    });
    inFlightResponses.set(key, flight);

    const originalJson = res.json.bind(res);
    let settled = false;

    const finish = (entry) => {
      if (settled) return;
      settled = true;
      inFlightResponses.delete(key);
      resolveFlight(entry);
    };

    res.json = (body) => {
      // Serialize before caching so Mongoose documents keep the exact JSON
      // shape returned by the first response (e.g. hidden `_id` fields).
      let cacheableBody = body;
      if (body !== undefined) {
        try {
          cacheableBody = JSON.parse(JSON.stringify(body));
        } catch {
          cacheableBody = undefined;
        }
      }
      if (cacheableBody !== undefined && res.statusCode >= 200 && res.statusCode < 300) {
        cacheService.set(key, cacheableBody, ttlSeconds);
      }
      finish({ status: res.statusCode, body: cacheableBody });
      res.set("X-Cache", "MISS");
      return originalJson(body);
    };

    const settleWithoutJson = () => {
      if (!settled) {
        finish({ status: res.statusCode, body: undefined });
      }
    };
    res.once("finish", settleWithoutJson);
    res.once("close", settleWithoutJson);

    next();
  };
}

export default cacheMiddleware;

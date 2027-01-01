import NodeCache from "node-cache";

const DEFAULT_TTL_SECONDS = 60;
const DEFAULT_CHECK_PERIOD_SECONDS = 120;

class CacheService {
  constructor({
    ttl = DEFAULT_TTL_SECONDS,
    checkperiod = DEFAULT_CHECK_PERIOD_SECONDS,
  } = {}) {
    this.store = new NodeCache({
      stdTTL: ttl,
      checkperiod,
      useClones: true,
    });
    this.inFlight = new Map();
  }

  get(key) {
    return this.store.get(key);
  }

  set(key, value, ttlSeconds = DEFAULT_TTL_SECONDS) {
    return this.store.set(key, value, ttlSeconds);
  }

  del(keys) {
    return this.store.del(keys);
  }

  delByPrefix(prefix) {
    if (!prefix) return 0;
    const keys = this.store.keys().filter((key) => key.startsWith(prefix));
    if (keys.length === 0) return 0;
    return this.store.del(keys);
  }

  flushAll() {
    this.inFlight.clear();
    this.store.flushAll();
  }

  async getOrSet(key, loader, ttlSeconds = DEFAULT_TTL_SECONDS) {
    const cached = this.store.get(key);
    if (cached !== undefined) return cached;

    if (this.inFlight.has(key)) {
      return this.inFlight.get(key);
    }

    const promise = Promise.resolve()
      .then(loader)
      .then((value) => {
        if (value !== undefined) {
          this.store.set(key, value, ttlSeconds);
        }
        return value;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    return promise;
  }
}

const cacheService = new CacheService();

export {
  CacheService,
  DEFAULT_TTL_SECONDS,
  DEFAULT_CHECK_PERIOD_SECONDS,
};
export default cacheService;

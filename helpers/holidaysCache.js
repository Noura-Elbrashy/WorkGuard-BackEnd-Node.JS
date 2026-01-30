// helpers/holidaysCache.js

const cache = new Map();

/**
 * TTL:
 * holidays rarely change
 * 30–60 minutes is perfect
 */
const DEFAULT_TTL = 60 * 60 * 1000; // 1 hour

function normalizeId(id) {
  return id ? String(id) : 'ALL';
}

function normalizeDate(d) {
  return new Date(d).toISOString().slice(0, 10); // YYYY-MM-DD
}

/**
 * 🔑 Stable cache key
 */
function makeKey({ startDate, endDate, branchId, userId }) {
  return [
    normalizeDate(startDate),
    normalizeDate(endDate),
    normalizeId(branchId),
    normalizeId(userId)
  ].join('|');
}

function get(key) {
  const entry = cache.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }

  return entry.data;
}

function set(key, data, ttl = DEFAULT_TTL) {
  cache.set(key, {
    data,
    expiresAt: Date.now() + ttl
  });
}

/**
 * 🔥 Optional – for admin changes
 */
function clear() {
  cache.clear();
}

module.exports = {
  makeKey,
  get,
  set,
  clear
};

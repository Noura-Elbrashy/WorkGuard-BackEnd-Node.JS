// // helpers/holidaysCache.js
// const { normalizeDay } = require('./normalizeDay');


// const cache = new Map();



// /**
//  * TTL:
//  * holidays rarely change
//  * 30–60 minutes is perfect
//  */
// const DEFAULT_TTL = 60 * 60 * 1000; // 1 hour

// function normalizeId(id) {
//   return id ? String(id) : 'ALL';
// }

// // ✅ toISOString بترجع UTC دايماً — آمن

// // function normalizeDate(d) {
// //   return new Date(d).toISOString().slice(0, 10); // YYYY-MM-DD
// // }

// function normalizeDate(d, timezone = 'UTC') {
//   return normalizeDay(d, timezone).toISOString().slice(0, 10);
// }

// /**
//  * 🔑 Stable cache key
//  */
// function makeKey({ startDate, endDate, branchId, userId, timezone = 'UTC' }) {
//   return [
//     normalizeDate(startDate, timezone),
//     normalizeDate(endDate, timezone),
//     normalizeId(branchId),
//     normalizeId(userId)
//   ].join('|');
// }

// function get(key) {
//   const entry = cache.get(key);
//   if (!entry) return null;

//   if (Date.now() > entry.expiresAt) {
//     cache.delete(key);
//     return null;
//   }

//   return entry.data;
// }

// function set(key, data, ttl = DEFAULT_TTL) {
//   cache.set(key, {
//     data,
//     expiresAt: Date.now() + ttl
//   });
// }

// /**
//  * 🔥 Optional – for admin changes
//  */
// function clear() {
//   cache.clear();
// }

// module.exports = {
//   makeKey,
//   get,
//   set,
//   clear
// };


//-----------------------tz
const { normalizeDay,isValidTimezone } = require('./normalizeDay');


const cache = new Map();

const DEFAULT_TTL = 60 * 60 * 1000; // 1 hour

function normalizeId(id) {
  return id ? String(id) : 'ALL';
}

// ✅ fallback ذكي
function normalizeDate(d, timezone) {
  if (!d) return 'NULL';

  // لو فيه timezone → استخدم normalizeDay
  // if (timezone)
    
    if (isValidTimezone(timezone)){
    
    const normalized = normalizeDay(d, timezone);
if (!normalized) return 'INVALID';

return normalized.toISOString().slice(0, 10);

   // return normalizeDay(d, timezone).toISOString().slice(0, 10);
  }

  // fallback (مش مثالي بس آمن)
  // return new Date(d).toISOString().slice(0, 10);

const parsed = new Date(d);
if (isNaN(parsed.getTime())) return 'INVALID_DATE';

return parsed.toISOString().slice(0, 10);

}

/**
 * 🔑 Stable cache key (timezone-safe)
 */
function makeKey({ startDate, endDate, branchId, userId, timezone }) {
  return [
    normalizeDate(startDate, timezone),
    normalizeDate(endDate, timezone),
    normalizeId(branchId),
    normalizeId(userId),
    timezone || 'UTC' // 🔥 مهم جدًا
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

const MAX_SIZE = 1000;

function set(key, data, ttl = DEFAULT_TTL) {
  if (cache.size >= MAX_SIZE) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }

  cache.set(key, {
    data,
    expiresAt: Date.now() + ttl
  });
}

function clear() {
  cache.clear();
}

module.exports = {
  makeKey,
  get,
  set,
  clear
};
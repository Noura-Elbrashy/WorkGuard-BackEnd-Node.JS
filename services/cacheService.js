// // services/cacheService.js
// // ════════════════════════════════════════════════════════════════
// //  Redis Cache Service
// //  - connect / disconnect
// //  - get / set / del / delByPattern
// //  - graceful fallback: لو Redis وقع → السيستم يكمل بدونه
// //  - ✅ Upstash TLS support (rediss://)
// // ════════════════════════════════════════════════════════════════



// const { createClient } = require('redis');

// let client  = null;
// let isReady = false;

// // ── Connect ───────────────────────────────────────────────────────
// async function connect () {
//   if (client) return;

//   // ✅ Upstash يحتاج rediss:// (مع s) عشان TLS
//   const rawUrl    = process.env.REDIS_URL || 'redis://localhost:6379';
//   const isUpstash = rawUrl.includes('upstash.io');
//   const redisUrl  = isUpstash
//     ? rawUrl.replace(/^redis:\/\//, 'rediss://')
//     : rawUrl;

//   client = createClient({
//     url: redisUrl,
//     socket: {
//       tls: isUpstash,
//       rejectUnauthorized: false,
//       reconnectStrategy: (retries) => {
//         if (retries > 5) {
//           console.warn('[Cache] Redis reconnect failed after 5 retries — running without cache');
//           return false;
//         }
//         return Math.min(retries * 200, 2000);
//       }
//     }
//   });

//   client.on('ready', () => {
//     isReady = true;
//     console.log('[Cache] Redis connected ✅');
//   });
//   client.on('error', (err) => {
//     isReady = false;
//     console.warn('[Cache] Redis error:', err.message);
//   });
//   client.on('end', () => {
//     isReady = false;
//     console.warn('[Cache] Redis disconnected');
//   });

//   try {
//     await client.connect();
//   } catch (err) {
//     console.warn('[Cache] Redis initial connect failed — running without cache:', err.message);
//     isReady = false;
//   }
// }

// // ── Disconnect (graceful shutdown) ────────────────────────────────
// async function disconnect () {
//   if (client && isReady) {
//     await client.quit();
//     console.log('[Cache] Redis disconnected gracefully');
//   }
// }

// // ── GET ───────────────────────────────────────────────────────────
// async function get (key) {
//   if (!isReady) return null;
//   try {
//     const raw = await client.get(key);
//     return raw ? JSON.parse(raw) : null;
//   } catch (err) {
//     console.warn('[Cache] get error:', err.message);
//     return null;
//   }
// }

// // ── SET (ttl = seconds, default 60s) ─────────────────────────────
// async function set (key, value, ttl = 60) {
//   if (!isReady) return;
//   try {
//     await client.setEx(key, ttl, JSON.stringify(value));
//   } catch (err) {
//     console.warn('[Cache] set error:', err.message);
//   }
// }

// // ── DEL single key ────────────────────────────────────────────────
// async function del (key) {
//   if (!isReady) return;
//   try {
//     await client.del(key);
//   } catch (err) {
//     console.warn('[Cache] del error:', err.message);
//   }
// }

// // ── DEL by pattern ────────────────────────────────────────────────
// // SCAN بدل KEYS عشان مش يبلوك الـ Redis في production
// async function delByPattern (pattern) {
//   if (!isReady) return;
//   try {
//     let cursor = 0;
//     let deleted = 0;
//     do {
//       const reply = await client.scan(cursor, { MATCH: pattern, COUNT: 100 });
//       cursor = reply.cursor;
//       if (reply.keys.length) {
//         await client.del(reply.keys);
//         deleted += reply.keys.length;
//       }
//     } while (cursor !== 0);

//     if (deleted > 0)
//       console.log(`[Cache] deleted ${deleted} keys matching "${pattern}"`);
//   } catch (err) {
//     console.warn('[Cache] delByPattern error:', err.message);
//   }
// }

// // ── isConnected ───────────────────────────────────────────────────
// function isConnected () { return isReady; }

// module.exports = { connect, disconnect, get, set, del, delByPattern, isConnected };

// services/cacheService.js
// ════════════════════════════════════════════════════════════════
//  Redis Cache Service
//  - connect / disconnect
//  - get / set / del / delByPattern
//  - graceful fallback: لو Redis وقع → السيستم يكمل بدونه
//  - ✅ Upstash TLS support (rediss://)
// ════════════════════════════════════════════════════════════════

'use strict';

const { createClient } = require('redis');

let client  = null;
let isReady = false;

// ── Connect ───────────────────────────────────────────────────────
async function connect () {
  if (client) return;

  // ✅ Upstash يحتاج rediss:// (مع s) عشان TLS
  const rawUrl    = process.env.REDIS_URL || 'redis://localhost:6379';
  const isUpstash = rawUrl.includes('upstash.io');
  const redisUrl  = isUpstash
    ? rawUrl.replace(/^redis:\/\//, 'rediss://')
    : rawUrl;

  client = createClient({
    url: redisUrl,
    socket: {
      tls: isUpstash,
      rejectUnauthorized: false,
      reconnectStrategy: (retries) => {
        if (retries > 5) {
          console.warn('[Cache] Redis reconnect failed after 5 retries — running without cache');
          return false;
        }
        return Math.min(retries * 200, 2000);
      }
    }
  });

  client.on('ready', () => {
    isReady = true;
    console.log('[Cache] Redis connected ✅');
  });
  client.on('error', (err) => {
    isReady = false;
    console.warn('[Cache] Redis error:', err.message);
  });
  client.on('end', () => {
    isReady = false;
    console.warn('[Cache] Redis disconnected');
  });

  try {
    await client.connect();
  } catch (err) {
    console.warn('[Cache] Redis initial connect failed — running without cache:', err.message);
    isReady = false;
  }
}

// ── Disconnect (graceful shutdown) ────────────────────────────────
async function disconnect () {
  if (client && isReady) {
    await client.quit();
    console.log('[Cache] Redis disconnected gracefully');
  }
}

// ── GET ───────────────────────────────────────────────────────────
async function get (key) {
  if (!isReady) return null;
  try {
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn('[Cache] get error:', err.message);
    return null;
  }
}

// ── SET (ttl = seconds, default 60s) ─────────────────────────────
async function set (key, value, ttl = 60) {
  if (!isReady) return;
  try {
    await client.setEx(key, ttl, JSON.stringify(value));
  } catch (err) {
    console.warn('[Cache] set error:', err.message);
  }
}

// ── DEL single key ────────────────────────────────────────────────
async function del (key) {
  if (!isReady) return;
  try {
    await client.del(key);
  } catch (err) {
    console.warn('[Cache] del error:', err.message);
  }
}

// ── DEL by pattern ────────────────────────────────────────────────
// SCAN بدل KEYS عشان مش يبلوك الـ Redis في production
async function delByPattern (pattern) {
  if (!isReady) return;
  try {
    let cursor = "0";
    let deleted = 0;
    do {
      const reply = await client.scan(cursor, { MATCH: pattern, COUNT: 100 });
      cursor = reply.cursor;
      if (reply.keys.length) {
        await client.del(reply.keys);
        deleted += reply.keys.length;
      }
    } while (cursor !== "0");

    if (deleted > 0)
      console.log(`[Cache] deleted ${deleted} keys matching "${pattern}"`);
  } catch (err) {
    console.warn('[Cache] delByPattern error:', err.message);
  }
}

// ── isConnected ───────────────────────────────────────────────────
function isConnected () { return isReady; }

module.exports = { connect, disconnect, get, set, del, delByPattern, isConnected };
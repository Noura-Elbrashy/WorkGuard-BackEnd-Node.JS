// // middleware/cache.middleware.js
// // ════════════════════════════════════════════════════════════════
// //  Cache Middleware — بتحطيه على أي GET route في الـ router
// //  بدون ما تلمسي الكنترولر خالص
// //
// //  الاستخدام في adminRoutes.js:
// //    const { cacheMiddleware, invalidateCache } = require('../middleware/cache.middleware');
// //
// //    // GET — بيكش تلقائي
// //    router.get('/attendance-summary', cacheMiddleware(60), getAttendanceSummary);
// //
// //    // POST/PUT/DELETE — بيمسح الكاش تلقائي
// //    router.post('/attendance/manual', invalidateCache(['att:summary', 'att:byuser']), createManualAttendance);
// //    router.put('/attendance/:id',     invalidateCache(['att:summary', 'att:byuser', 'att:day']), adminUpdateAttendance);
// // ════════════════════════════════════════════════════════════════



// const cache = require('../services/cacheService');

// // ── Cache Key Builder ─────────────────────────────────────────────
// // key = prefix + userId (admin) + query params مرتبة أبجدياً
// function buildKey (req) {
//   const adminId = String(req.user?._id || 'anon');
//   const path    = req.path.replace(/\//g, '_');

//   // نرتب الـ params أبجدياً عشان ?page=1&limit=10 = ?limit=10&page=1
//   const params = Object.keys(req.query)
//     .sort()
//     .map(k => `${k}=${req.query[k]}`)
//     .join('&');

//   return `mw:${path}:${adminId}:${params}`;
// }

// // ── cacheMiddleware(ttl) ──────────────────────────────────────────
// // بتحطيه قبل الكنترولر على أي GET route
// // ttl = seconds (default 60)
// function cacheMiddleware (ttl = 60) {
//   return async (req, res, next) => {
//     // GET فقط
//     if (req.method !== 'GET') return next();

//     const key = buildKey(req);

//     try {
//       const cached = await cache.get(key);
//       if (cached) {
//         console.log('[Cache MW] HIT:', key);
//         return res.json(cached);
//       }
//     } catch (err) {
//       // لو Redis وقع نكمل بدونه
//       console.warn('[Cache MW] get error:', err.message);
//     }

//     // intercept res.json عشان نحفظ الـ response
//     const originalJson = res.json.bind(res);
//     res.json = async (data) => {
//       // احفظ في الكاش فقط لو الـ status ناجح
//       if (res.statusCode >= 200 && res.statusCode < 300) {
//         try {
//           await cache.set(key, data, ttl);
//           console.log('[Cache MW] SET:', key);
//         } catch (err) {
//           console.warn('[Cache MW] set error:', err.message);
//         }
//       }
//       return originalJson(data);
//     };

//     next();
//   };
// }

// // ── invalidateCache(patterns) ─────────────────────────────────────
// // بتحطيه قبل الكنترولر على أي POST/PUT/DELETE route
// // patterns = مصفوفة من prefixes عايزة تمسحيها
// // مثال: invalidateCache(['att:summary', 'att:byuser', 'att:day'])
// function invalidateCache (patterns = []) {
//   return async (req, res, next) => {
//     // intercept res.json عشان نمسح الكاش بعد نجاح العملية
//     const originalJson = res.json.bind(res);
//     res.json = async (data) => {
//       if (res.statusCode >= 200 && res.statusCode < 300) {
//         try {
//           // امسح كل الـ patterns بالتوازي
//           await Promise.all(
//             patterns.map(p => cache.delByPattern(`${p}:*`))
//           );
//           // امسح الـ middleware keys كمان
//           await Promise.all(
//             patterns.map(p => cache.delByPattern(`mw:*${p.split(':').pop()}*`))
//           );
//           console.log('[Cache MW] INVALIDATED patterns:', patterns);
//         } catch (err) {
//           console.warn('[Cache MW] invalidate error:', err.message);
//         }
//       }
//       return originalJson(data);
//     };

//     next();
//   };
// }

// module.exports = { cacheMiddleware, invalidateCache, buildKey };

//--------------------------------------------------------------------








// middleware/cache.middleware.js
// ════════════════════════════════════════════════════════════════
//  Cache Middleware — بتحطيه على أي GET route في الـ router
//  بدون ما تلمسي الكنترولر خالص
//
//  الاستخدام في adminRoutes.js:
//    const { cacheMiddleware, invalidateCache } = require('../middleware/cache.middleware');
//
//    // GET — بيكش تلقائي
//    router.get('/attendance-summary', cacheMiddleware(60), getAttendanceSummary);
//
//    // POST/PUT/DELETE — بيمسح الكاش تلقائي
//    router.post('/attendance/manual', invalidateCache(['att:summary', 'att:byuser']), createManualAttendance);
//    router.put('/attendance/:id',     invalidateCache(['att:summary', 'att:byuser', 'att:day']), adminUpdateAttendance);
// ════════════════════════════════════════════════════════════════

// middleware/cache.middleware.js
// ✅ tenantId جزء من الـ cache key — شركتين مختلفتين مش بيشتركوش في نفس الـ cache

const cache = require('../services/cacheService');

// ── Cache Key Builder ─────────────────────────────────────────────
// key = prefix + tenantId + userId (admin) + query params مرتبة أبجدياً
function buildKey(req) {
  const tenantId = String(req.tenantId || 'no_tenant'); // ✅ tenantId في الـ key
  const adminId  = String(req.user?._id || 'anon');
  const path     = req.path.replace(/\//g, '_');

  const params = Object.keys(req.query)
    .sort()
    .map(k => `${k}=${req.query[k]}`)
    .join('&');

  return `mw:${tenantId}:${path}:${adminId}:${params}`;
}

// ── cacheMiddleware(ttl) ──────────────────────────────────────────
function cacheMiddleware(ttl = 60) {
  return async (req, res, next) => {
    if (req.method !== 'GET') return next();

    const key = buildKey(req);

    try {
      const cached = await cache.get(key);
      if (cached) { 
        
        // console.log('[Cache MW] HIT:', key);
        
        return res.json(cached); }
    } catch (err) {
      console.warn('[Cache MW] get error:', err.message);
    }

    const originalJson = res.json.bind(res);
    res.json = async (data) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        try {
          await cache.set(key, data, ttl);

          // console.log('[Cache MW] SET:', key);

        } catch (err) {
          console.warn('[Cache MW] set error:', err.message);
        }
      }
      return originalJson(data);
    };

    next();
  };
}

// ── invalidateCache(patterns) ─────────────────────────────────────
function invalidateCache(patterns = []) {
  return async (req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = async (data) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        try {
          // ✅ بنمسح الـ patterns الخاصة بالشركة دي بس
          const tenantId = String(req.tenantId || 'no_tenant');
          await Promise.all(
            patterns.map(p => cache.delByPattern(`${p}:*`))
          );
          await Promise.all(
            patterns.map(p => cache.delByPattern(`mw:${tenantId}:*${p.split(':').pop()}*`))
          );

          // console.log('[Cache MW] INVALIDATED patterns:', patterns);

        } catch (err) {
          console.warn('[Cache MW] invalidate error:', err.message);
        }
      }
      return originalJson(data);
    };
    next();
  };
}

module.exports = { cacheMiddleware, invalidateCache, buildKey };
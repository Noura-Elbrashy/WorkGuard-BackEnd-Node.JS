
// const express = require("express");
// const mongoose = require("mongoose");
// const cors = require("cors");
// require("dotenv").config();

// const { startAgenda, stopAgenda } = require('./jobs/agenda');
// // const closeOpenAttendancesAgenda = require('./jobs/closeOpenAttendances'); // الـ Job الجديد

// const userRoutes = require("./routes/userRoutes");
// const attendanceRoutes = require("./routes/attendanceRoutes");
// const authRoutes = require("./routes/authRoutes");
// const adminRoutes = require("./routes/adminRoutes");
// const branchRoutes = require("./routes/branchRoutes");
// const reportRoutes = require("./routes/reportRoutes");
// const leaveRoutes = require('./routes/leave.routes');
// const testAgendaRoutes = require('./routes/testAgenda');
// const holidayRoutes = require('./routes/holiday');
// const app = express();

// // CORS
// app.use(cors({
//   origin: [
//     "http://localhost:5173",
//     "https://deluxe-crumble-cab6eb.netlify.app"
//   ],
//   methods: ["GET", "POST", "PUT", "DELETE"],
//   allowedHeaders: ["Content-Type", "Authorization"],
//   credentials: true
// }));

// app.use(express.json());

// // Routes
// app.use('/api/users', userRoutes);
// app.use("/api/attendance", attendanceRoutes);
// app.use("/api/auth", authRoutes);
// app.use("/api/admin", adminRoutes);
// app.use("/api/branches", branchRoutes);
// app.use("/api/report", reportRoutes);
// app.use('/api/leaves', leaveRoutes);
// app.use('/api/test', testAgendaRoutes);
// app.use('/api/holidays', holidayRoutes);

// const PORT = process.env.PORT || 5000;
// app.get("/", (req, res) => {
//   res.send("Backend is running");
// });

// let server = null;

// // دالة الإغلاق الآمن (Graceful Shutdown)
// async function gracefulShutdown(signal) {
//   console.log(`\nReceived ${signal}. Shutting down gracefully...`);
//   try {
//     if (server) {
//       console.log('Closing HTTP server...');
//       await new Promise((resolve) => server.close(resolve));
//     }

//     console.log('Stopping main Agenda...');
//     await stopAgenda();

//     console.log('Stopping closeOpenAttendances Agenda...');
//     await closeOpenAttendancesAgenda.stop();

//     console.log('Closing MongoDB connection...');
//     await mongoose.connection.close(false);

//     console.log('Shutdown complete. Goodbye!');
//     process.exit(0);
//   } catch (err) {
//     console.error('Error during graceful shutdown:', err);
//     process.exit(1);
//   }
// }

// // بدء التشغيل
// mongoose.connect(process.env.MONGO_URI, {
//   useNewUrlParser: true,
//   useUnifiedTopology: true
// })
// .then(async () => {
//   console.log("MongoDB connected");

//   // تشغيل الـ Agenda الأساسي (للـ reminders)
//   try {
//     await startAgenda();
//     console.log('Main Agenda started (checkout reminders)');
//   } catch (e) {
//     console.error('Failed to start main Agenda:', e.message);
//   }

//   // تشغيل الـ Job الجديد: إبطال السجلات المفتوحة تلقائيًا
//   // try {
//   //   await closeOpenAttendancesAgenda.start();
//   //   console.log('closeOpenAttendances Agenda started (auto-invalidate open records)');
//   // } catch (e) {
//   //   console.error('Failed to start closeOpenAttendances Agenda:', e.message);
//   // }

//   // تشغيل السيرفر بعد تشغيل كل الـ Jobs
//   server = app.listen(PORT, () => {
//     console.log(`🚀Server running on port ${PORT}`);
//   });
// })
// .catch((err) => {
//   console.error("❌MongoDB connection error:", err);
//   process.exit(1);
// });

// // إشارات الإغلاق
// process.on('SIGINT', () => gracefulShutdown('SIGINT'));
// process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
// process.on('unhandledRejection', (reason) => {
//   console.error('Unhandled Rejection:', reason);
//   gracefulShutdown('unhandledRejection');
// });
// process.on('uncaughtException', (err) => {
//   console.error('Uncaught Exception:', err);
//   gracefulShutdown('uncaughtException');
// });

//server.js
const express = require("express");
const mongoose = require("mongoose");
// مؤقت 
// const defaultTenantResolver = require('./middleware/defaultTenantResolver');


const tenantGuard = require('./middleware/tenantGuard');
const { protect } = require('./middleware/auth');
const tenantResolver = require('./middleware/tenantResolver');
const checkTenantActive =require('./middleware/Platform/checkTenantActive')
const tenantContext = require('./middleware/tenantContext')

const cors = require("cors");
require("dotenv").config();
// const mongoSanitize = require('express-mongo-sanitize');
// const mongoSanitize = require('@exortek/express-mongo-sanitize');


// ✅ Redis
const cache = require('./services/cacheService');


const helmet = require("helmet");
const { apiLimiter } = require('./middleware/ratelimiter');



const http = require("http");
const createSocket = require("./config/socket");

const { initSockets } = require("./sockets");

const notificationRoutes = require("./routes/notification.routes");

// const { startAgenda, stopAgenda } = require('./jobs/agenda');
const { startCron, stopCron } = require('./jobs/cronJobs');

const subscriptionStatusRoutes = require('./routes/subscriptionStatus.routes');


const userRoutes = require("./routes/userRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const branchRoutes = require("./routes/branchRoutes");
const leaveRoutes = require('./routes/leave.routes');
const testAgendaRoutes = require('./routes/testAgenda');
const holidayRoutes = require('./routes/holiday');

const feedbackRoutes = require('./routes/feedback.routes');
const deviceRoutes = require('./routes/deviceRoutes');
const biometricRoutes = require('./routes/biometricRoutes')
const leavePolicyRoutes = require('./routes/leavePolicy.routes');
const payrollRoutes = require('./routes/payroll.routes');
const attendancePolicyRoutes = require('./routes/attendancePolicy.routes')
const remotePermissionRouter = require('./routes/remotePermission.routes')
const departmentRoutes = require('./routes/departmentRoutes');
const overtimePolicy = require('./routes/overtimeBonus/overtimePolicy.routes');
const overtimeEntryRoutes = require('./routes/overtimeBonus/overtimeEntry.routes');
const bonusPolicyRoutes = require('./routes/overtimeBonus/bonusPolicy.routes');
const companyReportRoutes = require('./routes/companyReportRoutes');
const bulkImportRoutes = require('./routes/bulkImport.routes');

const tenantEmailRoutes = require('./routes/tenantEmail.routes')

const docs =require('./routes/docs')

// Platform routes
const platformAuthRoutes = require('./routes/Platform/platformAuth.routes');
const platformTenant = require ('./routes/Platform/platformTenant.routes')
const subscriptionPlan =require ('./routes/Platform/subscriptionPlan.routes')

const subscriptionRenewalRoutes = require('./routes/Platform/subscriptionRenewal');
const pushRoutes = require('./routes/push.routes');

const { corsOriginValidator } = require("./config/cors");

//------------------------------------
const app = express();
// ✅ مهم مع Railway / Render / Nginx
app.set('trust proxy', 1);

const httpServer = http.createServer(app);
// app.use(helmet());
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", "data:"],
    }}
  })
);
/* =====================
   CORS
===================== */


// const allowedOrigins = [
//   "http://localhost:5173",
//   "http://localhost:5174",

//   "https://work-guard-frontend.vercel.app",

//   "https://workguard-docs.vercel.app",
//   "https://deluxe-crumble-cab6eb.netlify.app"
// ];




const io = createSocket(httpServer);

initSockets(io);

// app.use(cors({

// origin: function (origin, callback) {
//   if (!origin) return callback(null, true);

//   if (
//     origin.includes("localhost") ||
//     origin.endsWith(".vercel.app") ||
//     allowedOrigins.includes(origin)
//   ) {
//     return callback(null, true);
//   }

//   return callback(new Error("Not allowed by CORS"));
// },

//   methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
//   allowedHeaders: ["Content-Type", "Authorization"],
//   credentials: true
// }))

app.use(cors({
    origin:corsOriginValidator,
    methods:["GET","POST","PUT","DELETE","PATCH","OPTIONS"],
    allowedHeaders:["Content-Type","Authorization","X-Tenant-Host"],
    exposedHeaders:["Content-Disposition"],
    credentials:true
}))
;


//
app.use(express.json({ limit: "10kb" }));
// app.use(mongoSanitize());
// app.use(
//   mongoSanitize({
//     replaceWith: '~' 
//   })
// );
// app.use(mongoSanitize());


//sanitization middleware to prevent NoSQL
app.use((req, res, next) => {
  const sanitize = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    for (const key of Object.keys(obj)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete obj[key];
      } else if (typeof obj[key] === 'object') {
        sanitize(obj[key]);
      }
    }
  };
  sanitize(req.body);
  sanitize(req.params);
  next();
});

// Rate Limiting
app.use('/api', apiLimiter);


/* =====================
   Routes
===================== */
app.use(tenantResolver);
// مؤقت لللدومين 
// app.use(defaultTenantResolver);

// app.use('/api', protect, checkTenantActive);


// ✅ Platform routes — مستقلة عن الـ tenant system

app.use('/platform/auth',    platformAuthRoutes);


app.use('/platform/tenants', platformTenant);
app.use('/platform/plans',   subscriptionPlan);
app.use('/platform', subscriptionRenewalRoutes);
// Public routes
app.use("/api/auth", authRoutes);

app.use(
  '/api/docs',docs
);

// Protected routes

app.use('/api', protect,checkTenantActive,tenantGuard,tenantContext);

app.use('/api/notifications', notificationRoutes);
app.use('/api/push', pushRoutes); 

app.use('/api/subscription-status', subscriptionStatusRoutes);
app.use('/api/users', userRoutes);
app.use('/api/users', bulkImportRoutes);

app.use('/api/feedbacks', feedbackRoutes);

app.use("/api/attendance", attendanceRoutes);

app.use("/api/admin", adminRoutes);
app.use("/api/branches", branchRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/test', testAgendaRoutes);
app.use('/api/holidays', holidayRoutes);


app.use('/api/devices', deviceRoutes);
app.use('/api/biometrics', biometricRoutes);
app.use('/api/admin/leave-policies',
leavePolicyRoutes
);
app.use('/api/payroll', payrollRoutes);
app.use('/api/attendance-policies', attendancePolicyRoutes);
app.use('/api/permission',remotePermissionRouter)
app.use('/api/departments', departmentRoutes);
app.use('/api/overtime-policies', overtimePolicy);
app.use('/api/overtime-entries', overtimeEntryRoutes);
app.use('/api/bonus-policies', bonusPolicyRoutes);
app.use('/api/reports', companyReportRoutes);

// app.use('/api/settings-email', tenantEmailRoutes);
app.use('/api/tenant-email', tenantEmailRoutes);







app.get("/", (req, res) => {
  res.send("Backend is running");
});

const PORT = process.env.PORT || 5000;
let server = null;

/* =====================
   Graceful Shutdown
===================== */
async function gracefulShutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  try {
    if (server) {
      console.log('Closing HTTP server...');
      await new Promise((resolve) => server.close(resolve));
    }

    console.log('Stopping Agenda...');
    //await stopAgenda();
   stopCron();

    // ✅ Redis disconnect 
    await cache.disconnect();


    console.log('Closing MongoDB connection...');
    await mongoose.connection.close(false);

    console.log('Shutdown complete.');
    process.exit(0);
  } catch (err) {
    console.error('Graceful shutdown failed:', err);
    process.exit(1);
  }
}

/* =====================
   Start App
===================== */
mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("MongoDB connected");

       // ✅ Redis connect 
    await cache.connect();
    // await startAgenda();
    await startCron();

    console.log("Cron started");

    server =  httpServer.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

/* =====================
   Process Signals
===================== */
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
  gracefulShutdown('unhandledRejection');
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  gracefulShutdown('uncaughtException');
});

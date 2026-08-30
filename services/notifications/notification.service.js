//services/notifications/notification.service.js
const Notification = require('../../models/Notification');
const User = require('../../models/User');
const { renderNotification, DEFAULT_LOCALE } = require('./locales');
const { emitToUser } = require('../../sockets/socketManager');
const { sendPushToUser } = require('./webPush.service');

/* ────────────────────────────────────────────────────────────────
   Helpers
──────────────────────────────────────────────────────────────── */

function toRecipientList({ userId, userIds, recipients }) {
  if (Array.isArray(recipients) && recipients.length) return recipients;
  if (Array.isArray(userIds) && userIds.length) return userIds.map((id) => ({ userId: id }));
  if (userId) return [{ userId }];
  return [];
}

// Batches locale lookups into a single query instead of one query per recipient.
async function resolveLocales( tenantId,recipients, tenantDefaultLocale) {
  const missingIds = recipients.filter((r) => !r.locale).map((r) => r.userId);

  let localeMap = new Map();
  if (missingIds.length) {
    const users = await User.find({tenantId, _id: { $in: missingIds } })
      .select('language locale')
      .lean();
    localeMap = new Map(
      users.map((u) => [String(u._id), u.language || u.locale || tenantDefaultLocale || DEFAULT_LOCALE])
    );
  }

  return recipients.map((r) => ({
    userId: r.userId,
    locale: r.locale || localeMap.get(String(r.userId)) || tenantDefaultLocale || DEFAULT_LOCALE,
  }));
}

// Only the fields the client actually needs — keep the socket payload lean.
function formatForSocket(doc) {
  return {
    _id: doc._id,
    title: doc.title,
    message: doc.message,
    type: doc.type,
    entityType: doc.entityType,
    entityId: doc.entityId,
    link: doc.link,
    isRead: doc.isRead,
    createdAt: doc.createdAt,
  };
}

// Re-render a stored notification in a different locale on demand (pure, no DB write).
// Falls back to the stored snapshot if the type is unrecognized.
function localize(doc, locale) {
  if (!locale || locale === doc.locale) {
    return { title: doc.title, message: doc.message };
  }
  try {
    return renderNotification(doc.type, doc.params, locale);
  } catch {
    return { title: doc.title, message: doc.message };
  }
}

function encodeCursor(doc) {
  return Buffer.from(`${new Date(doc.createdAt).toISOString()}_${doc._id}`).toString('base64');
}

function decodeCursor(cursor) {
  const [createdAt, id] = Buffer.from(cursor, 'base64').toString('utf8').split('_');
  return { createdAt: new Date(createdAt), id };
}

/* ────────────────────────────────────────────────────────────────
   Public API
──────────────────────────────────────────────────────────────── */

/**
 * The ONLY entry point any controller/service in the app should use to
 * create a notification. Callers never build display text themselves —
 * they pass a `type` + `params` and this service resolves the correctly
 * localized title/message, persists it, and pushes it over the socket
 * if the recipient is connected.
 *
 * Usage:
 *   await NotificationService.send({
 *     tenantId, userId, type: 'LEAVE_APPROVED',
 *     params: { leaveTypeLabel, startDate, endDate },
 *     entityType: 'Leave', entityId: leave._id, link: `/leaves/${leave._id}`,
 *   });
 *
 * `userId` (single) or `userIds` (array) or `recipients` ([{userId, locale}])
 * are all accepted — locale is auto-resolved per user when not provided.
 */
async function send({
  tenantId,
  userId,
  userIds,
  recipients,
  type,
  params = {},
  entityType = null,
  entityId = null,
  link = null,
  tenantDefaultLocale,
}) {
  if (!tenantId) throw new Error('NotificationService.send: tenantId is required');
  if (!type) throw new Error('NotificationService.send: type is required');

  const rawRecipients = toRecipientList({ userId, userIds, recipients });
  if (!rawRecipients.length) return [];

  const resolvedRecipients = await resolveLocales( tenantId,rawRecipients, tenantDefaultLocale);

  const docs = resolvedRecipients.map(({ userId: uid, locale }) => {
    const { title, message } = renderNotification(type, params, locale);
    return {
      tenantId,
      userId: uid,
      type,
      params,
      title,
      message,
      locale,
      entityType,
      entityId,
      link,
      isRead: false,
    };
  });

  const created = await Notification.insertMany(docs);

//   console.log(
//   created.map(n => ({
//     notificationId: n._id.toString(),
//     userId: n.userId.toString(),
//     type: n.type,
//   }))
// );

  for (const doc of created) {
    emitToUser(String(doc.userId), 'notification:new', formatForSocket(doc));

  // Push مش بلوكينج أبدًا — لو فشل معندوش يوقف باقي الفلو
  getUnreadCount({ tenantId: doc.tenantId, userId: doc.userId })
    .then((count) =>
      sendPushToUser({
        tenantId: doc.tenantId,
        userId: doc.userId,
        title: doc.title,
        body: doc.message,
        url: doc.link || '/notifications',
        badgeCount: count,
      })
    )
    .catch((err) => console.error('sendPushToUser failed:', err));
  }

  return created;
}



/**
 * Batch entry point for many notifications that each have their OWN
 * type/params/entity (e.g. a bulk remote-permission grant, where every
 * employee gets a different date/branch in their message).
 *
 * Unlike calling send() once per item, this:
 *   - resolves locales for ALL recipients in ONE query,
 *   - inserts ALL notifications in ONE insertMany (ordered: false, so
 *     one bad document never blocks the rest of the batch),
 *   - still emits one socket event per recipient (cheap — no DB cost).
 *
 * Never throws for partial failures — if some documents fail to insert,
 * `failedCount` reports how many, mirroring the same insertedDocs /
 * writeErrors pattern already used for RemotePermission bulk inserts
 * elsewhere in this codebase.
 *
 * @param {Array<{ tenantId, userId, type, params, entityType, entityId, link, locale }>} items
 * @returns {Promise<{ created: Array, failedCount: number }>}
 */
async function sendBatch(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return { created: [], failedCount: 0 };
  }
 
  const recipients = items.map((it) => ({ userId: it.userId, locale: it.locale }));
 const resolved =
  await resolveLocales(
    items[0].tenantId,
    recipients,
    items[0]?.tenantDefaultLocale
  );
 
  const docs = items.map((it, i) => {
    const { title, message } = renderNotification(it.type, it.params, resolved[i].locale);
    return {
      tenantId: it.tenantId,
      userId: it.userId,
      type: it.type,
      params: it.params,
      title,
      message,
      locale: resolved[i].locale,
      entityType: it.entityType ?? null,
      entityId: it.entityId ?? null,
      link: it.link ?? null,
      isRead: false,
    };
  });
 
  let created = [];
  let failedCount = 0;
 
  try {
    created = await Notification.insertMany(docs, { ordered: false });
  } catch (err) {
    // Mongoose exposes the documents that DID succeed on the error object
    // when ordered: false — same shape the codebase already relies on for
    // RemotePermission bulk inserts (err.result?.nInserted / writeErrors).
    created = err.insertedDocs || [];
    failedCount = docs.length - created.length;
  }
 
  if (process.env.NODE_ENV === 'development') {
    console.log(
      created.map(n => ({
        notificationId: n._id.toString(),
        userId: n.userId.toString(),
        type: n.type,
      }))
    );
  }
 
  for (const doc of created) {
    emitToUser(String(doc.userId), 'notification:new', formatForSocket(doc));

  getUnreadCount({ tenantId: doc.tenantId, userId: doc.userId })
    .then((count) =>
      sendPushToUser({
        tenantId: doc.tenantId,
        userId: doc.userId,
        title: doc.title,
        body: doc.message,
        url: doc.link || '/notifications',
        badgeCount: count,
      })
    )
    .catch((err) => console.error('sendPushToUser failed:', err));
    
  }
 
  return { created, failedCount };
}
 
/**
 * Cursor-paginated, newest-first feed for a single user.
 * `locale` (optional) re-renders each item on the fly if it differs
 * from the locale the item was originally stored in.
 */
async function list({ tenantId, userId, cursor, limit = 20, locale }) {
  const query = { tenantId, userId };

  if (cursor) {
    const { createdAt, id } = decodeCursor(cursor);
    query.$or = [
      { createdAt: { $lt: createdAt } },
      { createdAt, _id: { $lt: id } },
    ];
  }

  const items = await Notification.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .select('type params title message locale entityType entityId link isRead createdAt')
    .lean();

  const hasMore = items.length > limit;
  const page = hasMore ? items.slice(0, limit) : items;

  const data = page.map((n) => {
    const { title, message } = localize(n, locale);
    return {
      _id: n._id,
      title,
      message,
      type: n.type,
      entityType: n.entityType,
      entityId: n.entityId,
      link: n.link,
      isRead: n.isRead,
      createdAt: n.createdAt,
    };
  });

  return {
    data,
    nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
  };
}

async function getUnreadCount({ tenantId, userId }) {
  return Notification.countDocuments({ tenantId, userId, isRead: false });
}

async function markAsRead({ tenantId, userId, notificationId }) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, tenantId, userId },
    {
   $set:{
      isRead:true,
      readAt:new Date()
   }
},
    { new: true }
  )
    .select('_id isRead')
    .lean();

  if (notification) {
    emitToUser(String(userId), 'notification:updated', {
      _id: notification._id,
      isRead: true,
    });
  }

  return notification;
}

async function markAllAsRead({ tenantId, userId }) {
  const result = await Notification.updateMany(
    { tenantId, userId, isRead: false },
    { $set: {
   isRead: true,
   readAt: new Date(),
}}
  );

  emitToUser(String(userId), 'notification:updated', { all: true, isRead: true });

  return result;
}

module.exports = {
  send,
  sendBatch,
  list,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};

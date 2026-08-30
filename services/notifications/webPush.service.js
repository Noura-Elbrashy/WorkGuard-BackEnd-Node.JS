const webpush = require('web-push');
const PushSubscription = require('../../models/PushSubscription');

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT,
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

/**
 * بيبعت push لكل الـ subscriptions بتاعة اليوزر ده.
 * بيمسح أي subscription بقى expired (410/404) تلقائيًا.
 * payload لازم يفضل صغير (< 4KB) — إحنا بنبعت بس اللي محتاجينه لعرض الإشعار + الـ badge count.
 */
async function sendPushToUser({ tenantId, userId, title, body, url, badgeCount }) {
  const subs = await PushSubscription.find({ tenantId, userId }).lean();
  if (!subs.length) return;

  const payload = JSON.stringify({ title, body, url, badgeCount });

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          payload
        );
      } catch (err) {
        // 410 Gone / 404 = الاشتراك مبقاش موجود (اليوزر مسح البيانات / سحب الإذن)
        if (err.statusCode === 410 || err.statusCode === 404) {
          await PushSubscription.deleteOne({ endpoint: sub.endpoint });
        } else {
          console.error('web-push error:', err.statusCode, err.body);
        }
      }
    })
  );
}

module.exports = { sendPushToUser };
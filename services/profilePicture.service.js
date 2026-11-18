const User = require('../models/User');
const storage = require('./storage/cloudinary.storage');

class AvatarUserNotFoundError extends Error {
  constructor() {
    super('User not found');
    this.name = 'AvatarUserNotFoundError';
    this.status = 404;
  }
}

const quietly = (promise, label) =>
  promise.catch((err) => console.error(`[avatar] ${label}:`, err.message));

/* ───────────────────────── Read helpers ───────────────────────── */

/**
 * يبني روابط الصورة بالمقاسات المطلوبة، أو null لو مفيش صورة.
 * @param {{publicId?: string}|null} picture
 * @param {Array<'sm'|'lg'>} sizes
 */
function buildAvatar(picture, sizes = ['sm']) {
  if (!picture?.publicId) return null;
  const avatar = {};
  for (const size of sizes) avatar[size] = storage.getAvatarUrl(picture.publicId, size);
  return avatar;
}

/** يشيل profilePicture (الـ publicId الداخلي) ويحط avatar بدله — للـ lean objects */
function withAvatar(user, sizes = ['sm']) {
  if (!user) return user;
  const { profilePicture, ...rest } = user;
  return { ...rest, avatar: buildAvatar(profilePicture, sizes) };
}

const withAvatars = (users, sizes = ['sm']) => users.map((u) => withAvatar(u, sizes));

/* ───────────────────────── Write operations ───────────────────────── */

/**
 * ترتيب العمليات (عشان مفيش حالة نفقد فيها صورة الموظف):
 * 1) رفع الجديدة  2) حفظها في DB  3) مسح القديمة (best-effort)
 * لو الخطوة 1 فشلت → القديمة لسه سليمة. لو 2 فشلت → نمسح الجديدة (rollback).
 */
async function setProfilePicture({ tenantId, userId, buffer }) {
  const { publicId, bytes } = await storage.uploadAvatar({ buffer, tenantId, userId });

  let previous;
  try {
    previous = await User.findOneAndUpdate(
      { _id: userId, tenantId },
      { $set: { profilePicture: { publicId, bytes, updatedAt: new Date() } } },
      { new: false }
    ).select('profilePicture').lean();
  } catch (err) {
    await quietly(storage.deleteAvatar(publicId), 'rollback after DB failure');
    throw err;
  }

  if (!previous) {
    await quietly(storage.deleteAvatar(publicId), 'rollback, user not found');
    throw new AvatarUserNotFoundError();
  }

  if (previous.profilePicture?.publicId) {
    quietly(storage.deleteAvatar(previous.profilePicture.publicId), 'old avatar cleanup');
  }

  return buildAvatar({ publicId }, ['sm', 'lg']);
}

async function removeProfilePicture({ tenantId, userId }) {
  const previous = await User.findOneAndUpdate(
    { _id: userId, tenantId },
    { $set: { profilePicture: { publicId: null, bytes: null, updatedAt: null } } },
    { new: false }
  ).select('profilePicture').lean();

  if (!previous) throw new AvatarUserNotFoundError();

  if (previous.profilePicture?.publicId) {
    quietly(storage.deleteAvatar(previous.profilePicture.publicId), 'avatar delete');
  }
}

/** للاستخدام عند حذف الموظف نهائياً */
const deleteStoredAvatar = (publicId) => quietly(storage.deleteAvatar(publicId), 'avatar cleanup on user delete');



/**
 * يضيف avatar لكل صف عنده حقل user (object فيه _id).
 * استعلام واحد فقط مهما كان عدد الصفوف.
 * لازم يتنادى بعد قراءة الكاش وقبل res.json، عشان الكاش ما يحملش روابط.
 */
async function attachUserAvatars(rows, { tenantId, field = 'user', sizes = ['sm'] } = {}) {
  if (!Array.isArray(rows) || !rows.length) return rows;

  const ids = [...new Set(
    rows.map((r) => r?.[field]?._id).filter(Boolean).map(String)
  )];
  if (!ids.length) return rows;

  const users = await User.find({ _id: { $in: ids }, tenantId })
    .select('_id profilePicture')
    .lean();

  const avatarById = new Map(
    users.map((u) => [String(u._id), buildAvatar(u.profilePicture, sizes)])
  );

  return rows.map((r) => {
    const u = r?.[field];
    if (!u?._id) return r;                       // موظف محذوف: بيعدّي زي ما هو
    return { ...r, [field]: { ...u, avatar: avatarById.get(String(u._id)) ?? null } };
  });
}

module.exports = {
  AvatarUserNotFoundError,
  buildAvatar,
  withAvatar,
  withAvatars,
  setProfilePicture,
  removeProfilePicture,
  deleteStoredAvatar,
  attachUserAvatars,
};
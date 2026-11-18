//services/storage/cloudinary.storage.js


//مقاسات ثابتة بـ eager، وتعريف واحد للـ transformation بيُستخدم في الرفع وفي الرابط، وتخزين الأصل بـ WebP 512×512، وفحص magic bytes.

const crypto = require('crypto');
const { cloudinary, isCloudinaryConfigured } = require('../../config/cloudinary');
const { StorageUnavailableError, InvalidImageError } = require('./storage.errors');
const { detectImageType } = require('../../helpers/imageSignature');

const ENV_PREFIX = process.env.NODE_ENV === 'production' ? 'prod' : 'dev';

/** المقاسات المسموحة فقط — أي مقاس تاني مرفوض (تحكم في التكلفة والسطح الأمني) */
const AVATAR_SIZES = Object.freeze({ sm: 80, lg: 256 });
const STORED_SIZE = 512;
const DELIVERY_FORMAT = 'webp';

// مصدر الحقيقة الوحيد: نفس الـ transformation للـ eager وللرابط،
// لأن أي اختلاف بسيط يخلي Cloudinary يعتبرهم نسختين مختلفتين
const sizeTransformation = (px) => ({
  width: px, height: px, crop: 'scale', quality: 'auto',
});

const assertReady = () => {
  if (!isCloudinaryConfigured()) throw new StorageUnavailableError();
};

const SAFE_SEGMENT = /^[a-zA-Z0-9_-]+$/;

const buildPublicId = (tenantId, userId) => {
  const t = String(tenantId), u = String(userId);
  if (!SAFE_SEGMENT.test(t) || !SAFE_SEGMENT.test(u)) {
    throw new TypeError('Invalid tenantId/userId for storage path');
  }
  return `workguard/${ENV_PREFIX}/avatars/${t}/${u}/${crypto.randomUUID()}`;
};

/**
 * رفع صورة من Buffer.
 * الأصل بيتخزن WebP مربع 512، والنسختين sm/lg بتتولد فوراً (eager).
 * @returns {Promise<{ publicId: string, bytes: number }>}
 */
async function uploadAvatar({ buffer, tenantId, userId }) {
  assertReady();
  if (!detectImageType(buffer)) throw new InvalidImageError();

  const publicId = buildPublicId(tenantId, userId);

  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: 'image',
          type: 'authenticated',
          allowed_formats: ['jpg', 'png', 'webp'],   // تحقق ثانٍ عند Cloudinary
          format: DELIVERY_FORMAT,                   // الأصل يتخزن WebP (أصغر)
          transformation: [
            { width: STORED_SIZE, height: STORED_SIZE, crop: 'fill', gravity: 'face', quality: 'auto' },
          ],
          eager: Object.values(AVATAR_SIZES).map((px) => ({
            ...sizeTransformation(px),
            format: DELIVERY_FORMAT,
          })),
          overwrite: false,
          unique_filename: false,
          timeout: 20000,
        },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      stream.end(buffer);
    });

    return { publicId: result.public_id, bytes: result.bytes };
  } catch (err) {
    if (err?.http_code === 400) throw new InvalidImageError();
    throw err;
  }
}

/** مسح الأصل (والنسخ المشتقة) + purge للـ CDN */
async function deleteAvatar(publicId) {
  if (!publicId || !isCloudinaryConfigured()) return;
  await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
    type: 'authenticated',
    invalidate: true,
  });
}

/**
 * رابط موقّع محسوب محلياً (بدون network call)، ثابت لنفس (publicId, size).
 * @param {'sm'|'lg'} size
 */
function getAvatarUrl(publicId, size = 'sm') {
  const px = AVATAR_SIZES[size];
  if (!px) throw new RangeError(`Unknown avatar size: ${size}`);
  if (!publicId || !isCloudinaryConfigured()) return null;

  return cloudinary.url(publicId, {
    resource_type: 'image',
    type: 'authenticated',
    sign_url: true,
    secure: true,
    format: DELIVERY_FORMAT,
    transformation: [sizeTransformation(px)],
  });
}

module.exports = { uploadAvatar, deleteAvatar, getAvatarUrl, AVATAR_SIZES };
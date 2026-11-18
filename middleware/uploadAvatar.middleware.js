const multer = require('multer');

const MAX_BYTES = 2 * 1024 * 1024; // 2MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 0 },
  // بوابة أولى سريعة فقط — التحقق الحقيقي من المحتوى في storage adapter
  fileFilter: (req, file, cb) =>
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error('INVALID_TYPE')),
}).single('avatar');

module.exports = function uploadAvatar(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next();

    if (err.code === 'LIMIT_FILE_SIZE')
      return res.status(413).json({ message: 'Image must be 2MB or smaller' });
    if (err.message === 'INVALID_TYPE')
      return res.status(400).json({ message: 'Only JPEG, PNG or WebP images are allowed' });

    return res.status(400).json({ message: 'Invalid upload' });
  });
};
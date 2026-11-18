const { v2: cloudinary } = require('cloudinary');

const REQUIRED = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
const isCloudinaryConfigured = () => REQUIRED.every((k) => !!process.env[k]);

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure:     true,
  });
} else {
  console.warn('[cloudinary] Missing env vars — profile pictures disabled');
}

module.exports = { cloudinary, isCloudinaryConfigured };
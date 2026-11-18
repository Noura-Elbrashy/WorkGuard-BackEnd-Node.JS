//services/storage/storage.errors.js
class StorageUnavailableError extends Error {
  constructor() {
    super('Image storage is not configured');
    this.name = 'StorageUnavailableError';
    this.status = 503;
  }
}

class InvalidImageError extends Error {
  constructor(message = 'Invalid or unsupported image file') {
    super(message);
    this.name = 'InvalidImageError';
    this.status = 400;
  }
}

module.exports = { StorageUnavailableError, InvalidImageError };
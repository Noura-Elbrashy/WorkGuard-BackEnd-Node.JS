const mongoose = require('mongoose');

// عدّاد واحد للمنصة كلها (سقف حماية الفاتورة)
const PlatformCounterSchema = new mongoose.Schema({
  _id: { type: String },
  usedBytes: { type: Number, default: 0 },
  reservedBytes: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('PlatformCounter', PlatformCounterSchema);
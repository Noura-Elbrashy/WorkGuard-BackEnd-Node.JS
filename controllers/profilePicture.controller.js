const svc = require('../services/profilePicture.service');

const handleError = (res, err, fallbackMessage) => {
  if (err?.status) return res.status(err.status).json({ message: err.message });
  console.error(`[avatar] ${fallbackMessage}:`, err);
  return res.status(500).json({ message: fallbackMessage });
};

exports.uploadMyAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Image file is required' });

    // userId من req.user دايماً (مش من params) → الموظف يعدّل صورته هو بس
    const avatar = await svc.setProfilePicture({
      tenantId: req.tenantId,
      userId:   req.user._id,
      buffer:   req.file.buffer,
    });

    res.json({ message: 'Profile picture updated', avatar });
  } catch (err) {
    handleError(res, err, 'Failed to update profile picture');
  }
};

exports.removeMyAvatar = async (req, res) => {
  try {
    await svc.removeProfilePicture({ tenantId: req.tenantId, userId: req.user._id });
    res.json({ message: 'Profile picture removed', avatar: null });
  } catch (err) {
    handleError(res, err, 'Failed to remove profile picture');
  }
};
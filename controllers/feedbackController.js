//feedback.controller
const mongoose = require('mongoose');
const Tenant   = require('../models/Tenant');  
const Feedback = require('../models/Feedback');
const User     = require('../models/User');
const Log      = require('../models/Log');
const scopeGuard = require('../security/scopeGuard');
const NotificationService = require('../services/notifications/notification.service');
const NOTIFICATION_TYPES = require('../services/notifications/notification.types');
const { sendAlert } = require('../config/nodemailer');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);


/* ============================================================
   Email template — sent to the employee only when the admin
   marks the feedback as visibleToEmployee
   ============================================================ */
function feedbackEmailHtml({ employeeName, companyName, isWarning }) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;padding:24px">
    <h2>${isWarning ? '⚠️ New warning' : '📝 New feedback'} on ${companyName}</h2>
    <p>Hi <strong>${employeeName}</strong>,</p>
    <p>${isWarning
      ? 'Your manager has issued a new warning for you.'
      : 'Your manager has left new feedback for you.'}</p>
    <p>Please log in to WorkGuard to review the details.</p>
    <p style="color:#888;font-size:12px">This is an automated notification — please do not reply to this email.</p>
  </div>`;
}
/* ============================================================
   ADD FEEDBACK
   ============================================================ */
// exports.addFeedback = async (req, res) => {
//   try {
//     const { id: userId } = req.params;

//     if (!isValidId(userId))
//       return res.status(400).json({ message: 'Invalid userId' });

//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
//     if (!userExists)
//       return res.status(404).json({ message: 'User not found' });

//     const { message, isWarning, visibleToEmployee } = req.body;

//     if (typeof message !== 'string' || !message.trim() || message.length > 1000)
//         return res.status(400).json({ message: 'Message is required' });

//     const feedback = await Feedback.create({
//       tenantId:          req.tenantId,
//       user:              userId,
//       createdBy:         req.user._id,
//       message:           message.trim(),
//       isWarning:         !!isWarning,
//       visibleToEmployee: !!visibleToEmployee,
//     });

//     Log.create({
//       tenantId: req.tenantId,
//       userId:   req.user._id,
//       action:   'addFeedback',
//       status:   'success',
//       reason:   isWarning ? 'Warning issued' : 'Feedback added',
//       metadata: { targetUserId: userId, feedbackId: feedback._id, isWarning: !!isWarning },
//     }).catch(() => {});

//     res.status(201).json({ message: 'Feedback added', feedback });

//   } catch (err) {
//     console.error('addFeedback error:', err);
//     res.status(500).json({ message: 'Failed to add feedback' });
//   }
// };


exports.addFeedback = async (req, res) => {
  try {
    const { id: userId } = req.params;
 
    if (!isValidId(userId))
      return res.status(400).json({ message: 'Invalid userId' });
 
    if (!(await scopeGuard.canAccessUser(req.user, userId)))
      return res.status(403).json({ message: 'User outside your scope' });
 
    const employee = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('name email')
      .lean();
    if (!employee)
      return res.status(404).json({ message: 'User not found' });
 
    const { message, isWarning, visibleToEmployee } = req.body;
 
    if (typeof message !== 'string' || !message.trim() || message.length > 1000)
        return res.status(400).json({ message: 'Message is required' });
 
    const feedback = await Feedback.create({
      tenantId:          req.tenantId,
      user:              userId,
      createdBy:         req.user._id,
      message:           message.trim(),
      isWarning:         !!isWarning,
      visibleToEmployee: !!visibleToEmployee,
    });
 
    Log.create({
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'addFeedback',
      status:   'success',
      reason:   isWarning ? 'Warning issued' : 'Feedback added',
      metadata: { targetUserId: userId, feedbackId: feedback._id, isWarning: !!isWarning },
    }).catch(() => {});
 
    // ✅ Notify the employee by email only if the feedback is visible to them —
    // this never blocks or fails the response, it just fires in the background.
    if (feedback.visibleToEmployee && employee.email) {
      Tenant.findById(req.tenantId)
        .select('companyName')
        .lean()
        .then(tenant =>
          sendAlert(
            employee.email,
            feedback.isWarning
              ? `${tenant?.companyName || 'WorkGuard'} — You have a new warning`
              : `${tenant?.companyName || 'WorkGuard'} — You have new feedback`,
            feedbackEmailHtml({
              employeeName: employee.name,
              companyName: tenant?.companyName || 'WorkGuard',
              isWarning: feedback.isWarning,
            }),
            true,
            req.tenantId
          )
        )
        .catch(err =>
          console.warn(`[addFeedback] email failed for ${employee.email}:`, err.message)
        );
    }
 
    // Notifications
    if (feedback.visibleToEmployee) {
      try {
        await NotificationService.send({
          tenantId: req.tenantId,
          userId: userId,

          type: NOTIFICATION_TYPES.FEEDBACK_RECEIVED,

          params: {
            isWarning: feedback.isWarning,
          },

          entityType: 'Feedback',
          entityId: feedback._id,
          link: `/profile/${userId}`,
        });
      } catch (err) {
        console.warn('Feedback notification failed:', err);
      }
    }

    
    res.status(201).json({ message: 'Feedback added', feedback });
 
  } catch (err) {
    console.error('addFeedback error:', err);
    res.status(500).json({ message: 'Failed to add feedback' });
  }
};
 
/* ============================================================
   GET USER FEEDBACKS
   ============================================================ */
exports.getUserFeedbacks = async (req, res) => {
  try {
    const { userId } = req.params;
    const isAdmin    = req.user.role === 'admin';

    if (!isValidId(userId))
      return res.status(400).json({ message: 'Invalid userId' });

    if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId)))
      return res.status(403).json({ message: 'User outside your scope' });

    const page  = Math.max(Number(req.query.page)  || 1, 1);
    const limit = Math.min(Number(req.query.limit)  || 5, 20);
    const skip  = (page - 1) * limit;

    const filter = {
      tenantId:  req.tenantId,
      user:      userId,
      isDeleted: { $ne: true },
    };

    if (!isAdmin)              filter.visibleToEmployee = true;
    if (req.query.onlyWarnings === 'true') filter.isWarning = true;

    const [data, total] = await Promise.all([
      Feedback.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('createdBy', 'name role')
        .lean(),
      Feedback.countDocuments(filter),
    ]);

    res.json({
      data,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },

      meta: {
  timezone:
    req.user.workTimezone ||
    req.tenantTimezone
}

    });

  } catch (err) {
    console.error('getUserFeedbacks error:', err);
    res.status(500).json({ message: 'Failed to load feedback' });
  }
};


/* ============================================================
   UPDATE FEEDBACK
   ============================================================ */
exports.updateFeedback = async (req, res) => {
  try {
    const { userId, feedbackId } = req.params;

    if (!isValidId(userId) || !isValidId(feedbackId))
      return res.status(400).json({ message: 'Invalid id' });

    if (!(await scopeGuard.canAccessUser(req.user, userId)))
      return res.status(403).json({ message: 'User outside your scope' });

    const { message, isWarning, visibleToEmployee } = req.body;

    if (message !== undefined && !message.trim())
  return res.status(400).json({ message: 'Message cannot be empty' });


    const feedback = await Feedback.findOneAndUpdate(
      { _id: feedbackId, user: userId, tenantId: req.tenantId, isDeleted: { $ne: true } },
      {
        $set: {
          ...(message           !== undefined && { message: message.trim() }),
          ...(isWarning         !== undefined && { isWarning: !!isWarning }),
          ...(visibleToEmployee !== undefined && { visibleToEmployee: !!visibleToEmployee }),
          isEdited:  true,
          editedAt:  new Date(),
        },
      },
      { new: true }
    );

    if (!feedback)
      return res.status(404).json({ message: 'Feedback not found' });


    Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'updateFeedback',
  status: 'success',
  metadata: { feedbackId, userId }
}).catch(() => {});


    res.json({ message: 'Feedback updated', feedback });



  } catch (err) {
    console.error('updateFeedback error:', err);
    res.status(500).json({ message: 'Failed to update feedback' });
  }
};


/* ============================================================
   DELETE FEEDBACK  (soft delete)
   ============================================================ */
exports.deleteFeedback = async (req, res) => {
  try {
    const { userId, feedbackId } = req.params;

    if (!isValidId(userId) || !isValidId(feedbackId))
      return res.sendStatus(400);

    if (!(await scopeGuard.canAccessUser(req.user, userId)))
return res.status(403).json({ message: 'User outside your scope' });


    const feedback = await Feedback.findOneAndUpdate(
      { _id: feedbackId, user: userId, tenantId: req.tenantId ,
        isDeleted:{$ne:true}


      },
      { $set: { isDeleted: true } },
      { new: true }
    );

    if (!feedback) return res.sendStatus(404);

    Log.create({
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'deleteFeedback',
      status:   'success',
      metadata: { targetUserId: userId, feedbackId },
    }).catch(() => {});

    res.json({ message: 'Feedback deleted' });

  } catch (err) {
    console.error('deleteFeedback error:', err);
    res.sendStatus(500);
  }
};
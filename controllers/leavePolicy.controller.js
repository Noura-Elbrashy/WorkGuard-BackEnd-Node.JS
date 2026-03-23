// const mongoose = require('mongoose');
// const LeaveSetting = require('../models/LeaveSetting');

// /* ======================================================
//    🧪 Helpers
// ====================================================== */

// function isValidObjectId(id) {
//   return mongoose.Types.ObjectId.isValid(id);
// }

// function normalizeValues(values = {}) {
//   const out = {};

//   if (values.annualDays != null) out.annualDays = Number(values.annualDays);
//   if (values.sickDays != null) out.sickDays = Number(values.sickDays);
//   if (values.accrualPerYear != null) out.accrualPerYear = Number(values.accrualPerYear);
//   if (values.carryoverLimit != null) out.carryoverLimit = Number(values.carryoverLimit);
//   if (values.unpaidAllowed != null) out.unpaidAllowed = Boolean(values.unpaidAllowed);

//   return out;
// }

// function validatePolicyInput(body) {
//   const errors = [];
//   const { scope, scopeId, role, values, effectiveFrom } = body;

//   if (!scope) errors.push('scope is required');
//   if (!['global', 'branch', 'role', 'user'].includes(scope)) {
//     errors.push('invalid scope');
//   }

// if (scope === 'branch' || scope === 'user') {
//   if (!scopeId || !isValidObjectId(scopeId)) {
//     errors.push('valid scopeId is required');
//   }

//   if (!body.scopeModel) {
//     errors.push('scopeModel is required');
//   }

//   if (
//     (scope === 'branch' && body.scopeModel !== 'Branch') ||
//     (scope === 'user' && body.scopeModel !== 'User')
//   ) {
//     errors.push('invalid scopeModel for this scope');
//   }
// }


//   if (scope === 'role') {
//     if (!role || !['admin', 'staff'].includes(role)) {
//       errors.push('valid role is required for role scope');
//     }
//   }

//   if (!effectiveFrom) {
//     errors.push('effectiveFrom is required');
//   }

//   if (!values || typeof values !== 'object') {
//     errors.push('values object is required');
//   }

//   return errors;
// }

// /* ======================================================
//    📋 GET – list policies (pagination + filters)
// ====================================================== */
// exports.getPolicies = async (req, res) => {
//   try {
//     const {
//       scope,
//       active,
//       page = 1,
//       limit = 20
//     } = req.query;

//     const pageNum = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);
//     const skip = (pageNum - 1) * limitNum;

//     const query = {};
//     if (scope) query.scope = scope;
//     if (active !== undefined) query.active = active === 'true';

//     const [items, total] = await Promise.all([
//       LeaveSetting.find(query)
//         .populate('createdBy', 'name email')
//         .populate({
//           path: 'scopeId',
//           select: 'name email'
//         })
//         .sort({ createdAt: -1 })
//         .skip(skip)
//         .limit(limitNum)
//         .lean(),
//       LeaveSetting.countDocuments(query)
//     ]);

//     return res.json({
//       data: items,
//       pagination: {
//         total,
//         page: pageNum,
//         pages: Math.ceil(total / limitNum)
//       }
//     });
//   } catch (err) {
//     return res.status(500).json({ message:'Failed to fetch leave policies'
//      //  err.message
//        });
//   }
// };


// /* ======================================================
//    ➕ POST – create policy
// ====================================================== */
// exports.createPolicy = async (req, res) => {
//   try {
//     const errors = validatePolicyInput(req.body);
//     if (errors.length) {
//       return res.status(400).json({ errors });
//     }

//     const { scope, scopeId, role, values, note, effectiveFrom,
//       effectiveTo } = req.body;

//     // prevent duplicates (same scope + target)
//     const exists = await LeaveSetting.findOne({
//       scope,
//       scopeId: scopeId || null,
//       role: role || null,
//       active: true
//     });

//     if (exists) {
//       return res.status(400).json({
//         message: 'Active policy already exists for this scope'
//       });
//     }

//     const scopeModel =
//   scope === 'branch'
//     ? 'Branch'
//     : scope === 'user'
//     ? 'User'
//     : null;

// const policy = await LeaveSetting.create({
//   scope,
//   scopeId: scopeId || null,
//   scopeModel,
//   role: role || null,
//   values: normalizeValues(values),
//   effectiveFrom,
//   effectiveTo: effectiveTo || null,
//   note,
//   createdBy:req.user._id,
//   //  req.user.id,
//   active: true
// });


//     return res.status(201).json(policy);
//   } catch (err) {
//     return res.status(500).json({ message: 
//       // err.message || 
//       'Failed to create leave policy'
//      });
//   }
// };

// /* ======================================================
//    ✏️ PUT – update policy
// ====================================================== */
// exports.updatePolicy = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!isValidObjectId(id)) {
//       return res.status(400).json({ message: 'Invalid policy id' });
//     }

//     const policy = await LeaveSetting.findById(id);
//     if (!policy) {
//       return res.status(404).json({ message: 'Policy not found' });
//     }

//     /* =========================
//        ❌ Prevent scope mutation
//     ========================= */
//     if (
//       req.body.scope ||
//       req.body.scopeId ||
//         req.body.scopeModel ||
//       req.body.role
//     ) {
//       return res.status(400).json({
//         message: 'Scope, scopeId, scopeModel and role cannot be changed'
//       });
//     }

//     /* =========================
//        ✅ Update values
//     ========================= */
//     if (req.body.values) {
//       policy.values = {
//         ...policy.values,
//         ...normalizeValues(req.body.values)
//       };
//     }

//     /* =========================
//        ✅ Update effective dates
//     ========================= */
//     if (req.body.effectiveFrom) {
//       const from = new Date(req.body.effectiveFrom);
//       if (isNaN(from)) {
//         return res.status(400).json({
//           message: 'Invalid effectiveFrom date'
//         });
//       }
//       policy.effectiveFrom = from;
//     }

//     if (req.body.effectiveTo !== undefined) {
//       if (req.body.effectiveTo === null || req.body.effectiveTo === '') {
//         policy.effectiveTo = null;
//       } else {
//         const to = new Date(req.body.effectiveTo);
//         if (isNaN(to)) {
//           return res.status(400).json({
//             message: 'Invalid effectiveTo date'
//           });
//         }
//         policy.effectiveTo = to;
//       }
//     }

//     /* =========================
//        ⛔ Date consistency
//     ========================= */
//     if (
//       policy.effectiveTo &&
//       policy.effectiveFrom > policy.effectiveTo
//     ) {
//       return res.status(400).json({
//         message: 'effectiveFrom cannot be after effectiveTo'
//       });
//     }

//     /* =========================
//        ✅ Update note
//     ========================= */
//     if (typeof req.body.note === 'string') {
//       policy.note = req.body.note;
//     }

//     await policy.save();

//     return res.json(policy);

//   } catch (err) {
//     return res.status(500).json({ message: 
      
//       // err.message || 
//       'Failed to update leave policy' });
//   }
// };

// /* ======================================================
//    🔄 Put – toggle active
// ====================================================== */
// exports.setPolicyActive = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { active } = req.body;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({ message: 'Invalid policy id' });
//     }

//     if (typeof active !== 'boolean') {
//       return res.status(400).json({
//         message: 'active must be boolean'
//       });
//     }

//     const policy = await LeaveSetting.findById(id);
//     if (!policy) {
//       return res.status(404).json({ message: 'Policy not found' });
//     }

//     policy.active = active;
//     await policy.save();

//     return res.json({
//       message: `Policy ${active ? 'activated' : 'disabled'}`,
//       policy
//     });

//   } catch (err) {
//     return res.status(500).json({ message: 
//       // err.message ||
//        'Failed to toggle policy active status'
//      });
//   }
// };


// /* ======================================================
//    🗑️ DELETE – remove policy
// ====================================================== */
// exports.deletePolicy = async (req, res) => {
//   try {
//     const { id } = req.params;
//     if (!isValidObjectId(id)) {
//       return res.status(400).json({ message: 'Invalid policy id' });
//     }

//     const policy = await LeaveSetting.findById(id);
//     if (!policy) {
//       return res.status(404).json({ message: 'Policy not found' });
//     }

//     await policy.deleteOne();

//     return res.json({ success: true });
//   } catch (err) {
//     return res.status(500).json({ message: 
//       // err.message
//       'Failed to delete leave policy'
//      });
//   }
// };

// exports.getPolicyById = async (req, res) => {
//   try {
//     const policy = await LeaveSetting.findById(req.params.id)
//       .populate('scopeId', 'name email')
//       .lean();

//     if (!policy) {
//       return res.status(404).json({
//         message: 'Leave policy not found'
//       });
//     }

//     return res.json({ data: policy });
//   } catch (err) {
//     return res.status(400).json({
//       message: 'Invalid policy id'
//     });
//   }
// };



//----------------------------------------------------------------------------------------------------



/* ============================================================
   controllers/leavePolicyController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose     = require('mongoose');
const LeaveSetting = require('../models/LeaveSetting');

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

function normalizeValues(values = {}) {
  const out = {};
  if (values.annualDays    != null) out.annualDays    = Number(values.annualDays);
  if (values.sickDays      != null) out.sickDays      = Number(values.sickDays);
  if (values.accrualPerYear!= null) out.accrualPerYear= Number(values.accrualPerYear);
  if (values.carryoverLimit!= null) out.carryoverLimit= Number(values.carryoverLimit);
  if (values.unpaidAllowed != null) out.unpaidAllowed = Boolean(values.unpaidAllowed);
  return out;
}

function validatePolicyInput(body) {
  const errors = [];
  const { scope, scopeId, role, values, effectiveFrom } = body;

  if (!scope) errors.push('scope is required');
  if (!['global', 'branch', 'role', 'user'].includes(scope))
    errors.push('invalid scope');

  if (scope === 'branch' || scope === 'user') {
    if (!scopeId || !isValidObjectId(scopeId))
      errors.push('valid scopeId is required');
    if (!body.scopeModel)
      errors.push('scopeModel is required');
    if (
      (scope === 'branch' && body.scopeModel !== 'Branch') ||
      (scope === 'user'   && body.scopeModel !== 'User')
    ) errors.push('invalid scopeModel for this scope');
  }

  if (scope === 'role') {
    if (!role || !['admin', 'staff'].includes(role))
      errors.push('valid role is required for role scope');
  }

  if (!effectiveFrom) errors.push('effectiveFrom is required');
  if (!values || typeof values !== 'object') errors.push('values object is required');

  return errors;
}


/* ============================================================
   GET — list policies
   ============================================================ */
exports.getPolicies = async (req, res) => {
  try {
    const { scope, active, page = 1, limit = 20 } = req.query;

    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit), 50);
    const skip     = (pageNum - 1) * limitNum;

    // ✅ tenantId أول حاجة دايماً
    const query = { tenantId: req.tenantId };
    if (scope)             query.scope  = scope;
    if (active !== undefined) query.active = active === 'true';

    const [items, total] = await Promise.all([
      LeaveSetting.find(query)
        .populate('createdBy', 'name email')
        .populate({ path: 'scopeId', select: 'name email' ,
        match: { tenantId: req.tenantId }

        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      LeaveSetting.countDocuments(query),
    ]);

    return res.json({
      data:       items,
      pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) },
    });

  } catch (err) {
    console.error('getPolicies error:', err);
    return res.status(500).json({ message: 'Failed to fetch leave policies' });
  }
};


/* ============================================================
   POST — create policy
   ============================================================ */
exports.createPolicy = async (req, res) => {
  try {
    const errors = validatePolicyInput(req.body);
    if (errors.length) return res.status(400).json({ errors });

    const { scope, scopeId, role, values, note, effectiveFrom, effectiveTo } = req.body;

    // ✅ تشيك التكرار داخل نفس الشركة بس
    const exists = await LeaveSetting.findOne({
      tenantId: req.tenantId,
      scope,
      scopeId:  scopeId || null,
      role:     role    || null,
      active:   true,
    });

    if (exists)
      return res.status(400).json({ message: 'Active policy already exists for this scope' });

    const scopeModel =
      scope === 'branch' ? 'Branch' :
      scope === 'user'   ? 'User'   : null;

    // ✅ tenantId في الـ create
    const policy = await LeaveSetting.create({
      tenantId:    req.tenantId,
      scope,
      scopeId:     scopeId || null,
      scopeModel,
      role:        role    || null,
      values:      normalizeValues(values),
      effectiveFrom,
      effectiveTo: effectiveTo || null,
      note,
      createdBy:   req.user._id,
      active:      true,
    });

    return res.status(201).json(policy);

  } catch (err) {
    console.error('createPolicy error:', err);
    return res.status(500).json({ message: 'Failed to create leave policy' });
  }
};


/* ============================================================
   PUT — update policy
   ============================================================ */
exports.updatePolicy = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id))
      return res.status(400).json({ message: 'Invalid policy id' });

    // ✅ tenantId في الـ findOne
    const policy = await LeaveSetting.findOne({ _id: id, tenantId: req.tenantId });
    if (!policy)
      return res.status(404).json({ message: 'Policy not found' });

    // منع تغيير الـ scope
    if (req.body.scope || req.body.scopeId || req.body.scopeModel || req.body.role)
      return res.status(400).json({ message: 'Scope, scopeId, scopeModel and role cannot be changed' });

    if (req.body.values) {
      policy.values = { ...policy.values, ...normalizeValues(req.body.values) };
    }

    if (req.body.effectiveFrom) {
      const from = new Date(req.body.effectiveFrom);
      if (isNaN(from)) return res.status(400).json({ message: 'Invalid effectiveFrom date' });
      policy.effectiveFrom = from;
    }

    if (req.body.effectiveTo !== undefined) {
      if (req.body.effectiveTo === null || req.body.effectiveTo === '') {
        policy.effectiveTo = null;
      } else {
        const to = new Date(req.body.effectiveTo);
        if (isNaN(to)) return res.status(400).json({ message: 'Invalid effectiveTo date' });
        policy.effectiveTo = to;
      }
    }

    if (policy.effectiveTo && policy.effectiveFrom > policy.effectiveTo)
      return res.status(400).json({ message: 'effectiveFrom cannot be after effectiveTo' });

    if (typeof req.body.note === 'string') policy.note = req.body.note;

    await policy.save();
    return res.json(policy);

  } catch (err) {
    console.error('updatePolicy error:', err);
    return res.status(500).json({ message: 'Failed to update leave policy' });
  }
};


/* ============================================================
   PUT — toggle active
   ============================================================ */
exports.setPolicyActive = async (req, res) => {
  try {
    const { id }     = req.params;
    const { active } = req.body;

    if (!isValidObjectId(id))
      return res.status(400).json({ message: 'Invalid policy id' });

    if (typeof active !== 'boolean')
      return res.status(400).json({ message: 'active must be boolean' });

    // ✅ tenantId في الـ findOne
    const policy = await LeaveSetting.findOne({ _id: id, tenantId: req.tenantId });
    if (!policy)
      return res.status(404).json({ message: 'Policy not found' });

    policy.active = active;
    await policy.save();

    return res.json({ message: `Policy ${active ? 'activated' : 'disabled'}`, policy });

  } catch (err) {
    console.error('setPolicyActive error:', err);
    return res.status(500).json({ message: 'Failed to toggle policy active status' });
  }
};


/* ============================================================
   DELETE — remove policy
   ============================================================ */
exports.deletePolicy = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id))
      return res.status(400).json({ message: 'Invalid policy id' });

    // ✅ tenantId في الـ findOne
    
    const policy = await LeaveSetting.findOneAndDelete({
  _id: id,
  tenantId: req.tenantId
});
    if (!policy)
      return res.status(404).json({ message: 'Policy not found' });

    
    return res.json({ success: true });

  } catch (err) {
    console.error('deletePolicy error:', err);
    return res.status(500).json({ message: 'Failed to delete leave policy' });
  }
};


/* ============================================================
   GET — policy by ID
   ============================================================ */
exports.getPolicyById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id))
      return res.status(400).json({ message: 'Invalid policy id' });

    // ✅ tenantId في الـ findOne
    const policy = await LeaveSetting.findOne({ _id: id, tenantId: req.tenantId })
      .populate('scopeId', 'name email')
      .lean();

    if (!policy)
      return res.status(404).json({ message: 'Leave policy not found' });

    return res.json({ data: policy });

  } catch (err) {
    console.error('getPolicyById error:', err);
    return res.status(400).json({ message: 'Invalid policy id' });
  }
};
// const mongoose = require('mongoose');
// const Branch = require("../models/Branch");
// const User = require("../models/User");
// // const buildBranchScopeQuery = require('../security/buildBranchScopeQuery');
// const { buildBranchScopeQuery } = require('../security/scopeQueryBuilder');

// const authorizeScopedResource = require('../security/authorizeScopedResource')

// //  create new branch
// exports.createBranch = async (req, res) => {
//   const { name, location, radius, allowedIPs, transitThresholdMinutes } = req.body;

//   try {
//     const branch = await Branch.create({
//       name,
//       location,
//       radius,
//       allowedIPs: allowedIPs || [],
//        transitThresholdMinutes:
//         typeof transitThresholdMinutes === 'number'
//           ? transitThresholdMinutes
//           : null,
//     });

//     res.status(201).json(branch);
//   } catch (err) {
//     res.status(500).json({ message: "Failed to create branch"
//       // , error: err.message 
//     });
//   }
// };

// // Fetch all branches
// exports.getBranches = async (req, res) => {
//   try {
//      const query = 
//     //  buildBranchScopeQuery
//      buildBranchScopeQuery
//      (req.user);

//  const branches = await Branch.find(query);
//     res.json(branches);

//   } catch (err) {
//     res.status(500).json({ message: "Error loading branches" });
//   }
// };


// exports.updateBranch = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const raw = req.body || {};

//     // whitelist for allowed fields to be modified
//     const allowed = ['name', 'location', 'radius', 'allowedIPs', 'transitThresholdMinutes'];
//     const updates = {};

//     for (const k of allowed) {
//       if (Object.prototype.hasOwnProperty.call(raw, k)) {
//         updates[k] = raw[k];
//       }
//     }

//     if (updates.transitThresholdMinutes !== undefined) {
//       const v = Number(updates.transitThresholdMinutes);
//       if (isNaN(v) || v < 0) {
//         return res.status(400).json({ message: 'Allowed transit time must be a number >= 0' });
//       }
//       updates.transitThresholdMinutes = v;
//     }
// const branch = await Branch.findById(id);

// if (!branch) {
//   return res.status(404).json({ message: 'Branch not found' });
// }

// if (!await authorizeScopedResource(req.user, branch)) {
//   return res.status(403).json({
//     message: 'Not allowed to manage this branch'
//   });
// }
//     Object.assign(branch, updates);
//     await branch.save();

//     res.json(branch);

//   } catch (err) {
//     res.status(500).json({
//       message: "Update failed",
//      // error: err.message
//     });
//   }
//     // const updated = await Branch.findByIdAndUpdate(id, updates, { new: true });
    

// // Object.assign(branch, updates);
// // await branch.save();

// //     if (!updated) {
// //       return res.status(404).json({ message: 'Branch not found' });
// //     }

// //     res.json(updated);
// //   } catch (err) {
// //     res.status(500).json({ message: "Update failed", error: err.message });
// //   }
// };

// // Delete branch
// // exports.deleteBranch = async (req, res) => {
// //   try {
// //     await Branch.findByIdAndDelete(req.params.id);
// //     if (req.user.adminScope?.type !== 'GLOBAL') {
// //   const allowed = req.user.adminScope.branches.map(String);

// //   const targetUser = await User.findById(userId).select('branches');

// //   const isInsideScope = targetUser.branches.some(b =>
// //     allowed.includes(String(b))
// //   );

// //   if (!isInsideScope) {
// //     return res.status(403).json({
// //       message: 'Not allowed to view this user branches'
// //     });
// //   }
// // }

// //     res.json({ message: "branch was successfully deleted" });
// //   } catch (err) {
// //     res.status(500).json({ message: "Deletion failed" });
// //   }
// // };



// exports.deleteBranch = async (req, res) => {
//   try {

//     const branch = await Branch.findById(req.params.id);

//     if (!branch) {
//       return res.status(404).json({ message: 'Branch not found' });
//     }

//     if (!await authorizeScopedResource(req.user, branch)) {
//       return res.status(403).json({
//         message: 'Not allowed to delete this branch'
//       });
//     }

//     await branch.deleteOne();

//     res.json({
//       message: "Branch deleted successfully"
//     });

//   } catch (err) {
//     res.status(500).json({
//       message: "Deletion failed"
//     });
//   }
// };

// //  جلب الفروع المخصصة للموظف
// // exports.mybranches= async (req, res) => {
// //   try {
// //     console.log('User from request:', req.user); // للتشخيص
    
// //     const user = await User.findById(req.user._id).select('branches');
// //     if (!user) {
// //       return res.status(404).json({ message: "المستخدم غير موجود" });
// //     }

// //     console.log('User branches:', user.branches); // للتشخيص

// //     const branches = await Branch.find({ _id: { $in: user.branches } });
    
// //     console.log('Found branches:', branches); // للتشخيص
    
// //     // الحل: أرجع البيانات في data object
// //     res.json({ data: branches });
    
// //   } catch (err) {
// //     console.error('getMyBranches error:', err); // للتشخيص
// //     res.status(500).json({ message: "خطأ في تحميل الفروع المخصصة", error: err.message });
// //   }
// // };
// exports.mybranches = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     // req.user.id || req.user.userId;

//     const user = await User.findById(userId).select('branches');
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     const branches = await Branch.find({
//       _id: { $in: user.branches }
//     });

//     res.json({ data: branches });

//   } catch (err) {
//     console.error('getMyBranches error:', err);
//     res.status(500).json({
//       message: 'Failed to load user branches',
//       //error: err.message
//     });
//   }
// };

// exports.getUserBranches = async (req, res) => {
//   try {

//     const { userId } = req.params;

// if (!mongoose.Types.ObjectId.isValid(userId)) {
//   return res.status(400).json({ message: 'Invalid userId' });
// }
//     const user = await User.findById(userId)
//       .select('branches')
//       .lean();

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // 🔥 Authorization
//     if (req.user.adminScope?.type !== 'GLOBAL') {

//       // const allowed = req.user.adminScope.branches.map(String);

// const allowed = (req.user.adminScope?.branches || []).map(String);

//       const isInsideScope = user.branches.some(b =>
//         allowed.includes(String(b))
//       );

//       if (!isInsideScope) {
//         return res.status(403).json({
//           message: 'Not allowed to view this user branches'
//         });
//       }
//     }

//     const branches = await Branch.find({
//       _id: { $in: user.branches }
//     });

//     res.json({ data: branches });

//   } catch (err) {
//     res.status(500).json({ message: 'Failed to load user branches'
//      // err.message
//      });
//   }
// };


// exports.getBranchLookup = async (req, res) => {
//     try {const query = 
//   // buildBranchScopeQuery
//   buildBranchScopeQuery
//   (req.user); 
  
//   const branches = 
//   await Branch.find(query)
//    .select('_id name') 
//    .sort({ name: 1 }) 
//    .lean();
//     res.json({ data: branches }); 
//   } catch (err) {
//     console.error('getBranchLookup error:', err);
//     res.status(500).json({ message: 'Failed to load branches' });}
//   };

//------------------------------------------------------------



/* ============================================================
   controllers/branchController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose    = require('mongoose');
const Branch      = require('../models/Branch');
const User = require('../models/User');
const Log =require('../models/Log');
const { buildBranchScopeQuery } = require('../security/scopeQueryBuilder');
const authorizeScopedResource   = require('../security/authorizeScopedResource');


const SubscriptionService = require('../services/subscription/SubscriptionService');
const {
  buildSubscriptionWarning,
} = require('../helpers/subscriptionWarning.helper');

const SubscriptionChargeService = require('../services/subscription/SubscriptionChargeService');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

/* ============================================================
   CREATE BRANCH
   ============================================================ */
exports.createBranch = async (req, res) => {
  const session = await mongoose.startSession();

  try {
        session.startTransaction();

    const { name, location, radius, allowedIPs, transitThresholdMinutes, timezone } = req.body;

    if (!name) {
      await session.abortTransaction();
  return res.status(400).json({ message: 'Branch name is required' });
}

if (timezone) {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
  } catch {

await session.abortTransaction();
    return res.status(400).json({ message: 'Invalid timezone' });
  }
}

if (
  !location ||
  typeof location.lat !== 'number' ||
  typeof location.lng !== 'number' ||
  location.lat < -90 || location.lat > 90 ||
  location.lng < -180 || location.lng > 180
) {
  await session.abortTransaction();
  return res.status(400).json({ message: 'Invalid location' });
}

if (radius != null && radius <= 0) {
  await session.abortTransaction();
  return res.status(400).json({ message: 'Radius must be positive' });
}

const decision =
  await SubscriptionService.validateResourceLimit(
    req.tenantId,
    'branches',
    session
  );

  if (!decision.allowed) {

  await session.abortTransaction();

  return res.status(403).json({
    success: false,
    message:
      decision.message ||
      'You have reached your plan\'s branch limit.',
    code: decision.reason,
  });

}

if (decision.overage) {

  if (req.body.confirmOverage !== true) {

    await session.abortTransaction();

    return res.status(409).json({

      success: false,

      requiresConfirmation: true,

      warning: buildSubscriptionWarning(decision),

    });

  }

}

    // ✅ tenantId في الـ create
    const branch = (
  await Branch.create(
    [{
      tenantId: req.tenantId,
      name,
      location,
      radius,
      timezone: timezone || req.tenantTimezone,
      allowedIPs: allowedIPs || [],
      transitThresholdMinutes:
        typeof transitThresholdMinutes === 'number'
          ? transitThresholdMinutes
          : null,
    }],
    { session }
  )
)[0];
  // ✅ لو الـ Middleware رصدت تجاوز مسموح (Overage) على الفروع
    // if (req.subscriptionOverage?.branches) {
    //   return res.status(201).json({
    //     ...branch.toObject(),
    //     subscriptionWarnings: [req.subscriptionOverage.branches],
    //   });
    // }

    if (decision.overage) {

  const subscription =
    await SubscriptionService.getCurrentSubscription(
      req.tenantId,
      session
    );

  await SubscriptionChargeService.createOverageCharge({

    tenantId: req.tenantId,

    subscriptionId: subscription._id,

    resource: 'branches',

    unitPrice: decision.unitPrice,

    quantity: decision.extraUnits || 1,

    currency: decision.currency,

    eventKey:
      `branch:create:${branch._id}`,

    metadata: {
      branchId: branch._id,
      branchName: branch.name,
    },

    session,

  });

}

    await Log.create(
[
{
    tenantId: req.tenantId,
    userId: req.user._id,
    action: 'createBranch',
    status: 'success',
    reason: `Created branch ${branch.name}`,
    metadata: {
      branchId: branch._id,
    },
}
],
{
    session,
});

await session.commitTransaction();
return res.status(201).json(branch);




  }  catch (err) {

    if (session.inTransaction()) {
        await session.abortTransaction();
    }

    console.error('[createBranch]', err);

    return res.status(500).json({
        message: 'Failed to create branch',
    });

} finally {

    await session.endSession();

}
};


/* ============================================================
   GET ALL BRANCHES
   ============================================================ */
// exports.getBranches = async (req, res) => {
//   try {
//     // ✅ scopeQuery أول — tenantId آخر دايماً
//     const scopeQuery = buildBranchScopeQuery(req.user);
//     const query = {  tenantId: req.tenantId , 
//       ...scopeQuery };

//     const branches = await Branch.find(query).lean();

//     res.json(branches);

// // res.json({
// //  data: branches,
// //  tenantTimezone:
// //    req.tenantTimezone
// // });
//   } catch (err) {
//     console.error('[getBranches]', err);
//     res.status(500).json({ message: 'Error loading branches' });
//   }
// };


exports.getBranches = async (req,res)=>{
 try{
   const scopeQuery=
     buildBranchScopeQuery(req.user);

   const branches=
    await Branch.find({
      tenantId:req.tenantId,
      ...scopeQuery
    }).lean();

   if(req.query.includeMeta==='true'){
     return res.json({
       data: branches,
       meta:{
         tenantTimezone:
           req.tenantTimezone
       }
     });
   }

   return res.json(branches);

 }catch(err){
   console.error(err);
   res.status(500).json({
    message:'Error loading branches'
   });
 }
};

/* ============================================================
   UPDATE BRANCH
   ============================================================ */
exports.updateBranch = async (req, res) => {
  try {
    const { id }  = req.params;
    const raw     = req.body || {};

    const allowed = ['name', 'location', 'radius', 'allowedIPs', 'transitThresholdMinutes', 'timezone'];
    const updates = {};
    for (const k of allowed) {
      if (Object.prototype.hasOwnProperty.call(raw, k)) updates[k] = raw[k];
    }

    if (updates.transitThresholdMinutes !== undefined) {
      const v = Number(updates.transitThresholdMinutes);
      if (isNaN(v) || v < 0)
        return res.status(400).json({ message: 'Allowed transit time must be a number >= 0' });
      updates.transitThresholdMinutes = v;
    }

    // ✅ tenantId في الـ findOne
    const branch = await Branch.findOne({ _id: id, tenantId: req.tenantId });
    if (!branch) return res.status(404).json({ message: 'Branch not found' });
    
    if (!updates.timezone) {
  updates.timezone = req.tenantTimezone;
}

if (updates.timezone) {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: updates.timezone });
  } catch {
    return res.status(400).json({ message: 'Invalid timezone' });
  }
}

    if (!await authorizeScopedResource(req.user, branch))
      return res.status(403).json({ message: 'Not allowed to manage this branch' });

    Object.assign(branch, updates);
    await branch.save();

    res.json({ data: branch });

    //res.json(branch);

  } catch (err) {
    console.error('[updateBranch]', err);
    res.status(500).json({ message: 'Update failed' });
  }
};


/* ============================================================
   DELETE BRANCH
   ============================================================ */
exports.deleteBranch = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const branch = await Branch.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!branch) return res.status(404).json({ message: 'Branch not found' });

    if (!await authorizeScopedResource(req.user, branch))
      return res.status(403).json({ message: 'Not allowed to delete this branch' });

    await branch.deleteOne();
    res.json({ message: 'Branch deleted successfully' });

  } catch (err) {
    console.error('[deleteBranch]', err);
    res.status(500).json({ message: 'Deletion failed' });
  }
};


/* ============================================================
   MY BRANCHES  (employee — فروعه هو)
   ============================================================ */
exports.mybranches = async (req, res) => {
  try {
    const userId = req.user._id;

    // ✅ tenantId في الـ User.findOne
    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('branches');
    if (!user) return res.status(404).json({ message: 'User not found' });

    // ✅ tenantId في الـ Branch.find
    const branches = await Branch.find({
      tenantId: req.tenantId,
      _id:      { $in: user.branches },
    });

    res.json({ data: branches });

  } catch (err) {
    console.error('[mybranches]', err);
    res.status(500).json({ message: 'Failed to load user branches' });
  }
};


/* ============================================================
   GET USER BRANCHES  (admin — فروع موظف معين)
   ============================================================ */
exports.getUserBranches = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!isValidId(userId))
      return res.status(400).json({ message: 'Invalid userId' });

    // ✅ tenantId في الـ User.findOne
    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('branches').lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (req.user.adminScope?.type !== 'GLOBAL') {
      const allowed     = (req.user.adminScope?.branches || []).map(String);
      const isInsideScope = user.branches.some(b => allowed.includes(String(b)));
      if (!isInsideScope)
        return res.status(403).json({ message: 'Not allowed to view this user branches' });
    }

    // ✅ tenantId في الـ Branch.find
    const branches = await Branch.find({
      tenantId: req.tenantId,
      _id:      { $in: user.branches },
    });

    res.json({ data: branches });

  } catch (err) {
    console.error('[getUserBranches]', err);
    res.status(500).json({ message: 'Failed to load user branches' });
  }
};


/* ============================================================
   GET BRANCH LOOKUP  (lightweight — للـ dropdowns)
   ============================================================ */
exports.getBranchLookup = async (req, res) => {
  try {
    // ✅ scopeQuery أول — tenantId آخر دايماً
    const scopeQuery = buildBranchScopeQuery(req.user);
    const query      = {  tenantId: req.tenantId,
      ...scopeQuery };

    const branches = await Branch.find(query)
      .select('_id name timezone')
      .sort({ name: 1 })
      .lean();

    res.json({ data: branches });

  } catch (err) {
    console.error('[getBranchLookup]', err);
    res.status(500).json({ message: 'Failed to load branches' });
  }
};

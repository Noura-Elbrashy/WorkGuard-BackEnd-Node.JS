const mongoose = require('mongoose');
const Branch = require("../models/Branch");
const User = require("../models/User");
// const buildBranchScopeQuery = require('../security/buildBranchScopeQuery');
const { buildBranchScopeQuery } = require('../security/scopeQueryBuilder');

const authorizeScopedResource = require('../security/authorizeScopedResource')

//  create new branch
exports.createBranch = async (req, res) => {
  const { name, location, radius, allowedIPs, transitThresholdMinutes } = req.body;

  try {
    const branch = await Branch.create({
      name,
      location,
      radius,
      allowedIPs: allowedIPs || [],
       transitThresholdMinutes:
        typeof transitThresholdMinutes === 'number'
          ? transitThresholdMinutes
          : null,
    });

    res.status(201).json(branch);
  } catch (err) {
    res.status(500).json({ message: "Failed to create branch"
      // , error: err.message 
    });
  }
};

// Fetch all branches
exports.getBranches = async (req, res) => {
  try {
     const query = 
    //  buildBranchScopeQuery
     buildBranchScopeQuery
     (req.user);

 const branches = await Branch.find(query);
    res.json(branches);

  } catch (err) {
    res.status(500).json({ message: "Error loading branches" });
  }
};


exports.updateBranch = async (req, res) => {
  try {
    const { id } = req.params;
    const raw = req.body || {};

    // whitelist for allowed fields to be modified
    const allowed = ['name', 'location', 'radius', 'allowedIPs', 'transitThresholdMinutes'];
    const updates = {};

    for (const k of allowed) {
      if (Object.prototype.hasOwnProperty.call(raw, k)) {
        updates[k] = raw[k];
      }
    }

    if (updates.transitThresholdMinutes !== undefined) {
      const v = Number(updates.transitThresholdMinutes);
      if (isNaN(v) || v < 0) {
        return res.status(400).json({ message: 'Allowed transit time must be a number >= 0' });
      }
      updates.transitThresholdMinutes = v;
    }
const branch = await Branch.findById(id);

if (!branch) {
  return res.status(404).json({ message: 'Branch not found' });
}

if (!await authorizeScopedResource(req.user, branch)) {
  return res.status(403).json({
    message: 'Not allowed to manage this branch'
  });
}
    Object.assign(branch, updates);
    await branch.save();

    res.json(branch);

  } catch (err) {
    res.status(500).json({
      message: "Update failed",
     // error: err.message
    });
  }
    // const updated = await Branch.findByIdAndUpdate(id, updates, { new: true });
    

// Object.assign(branch, updates);
// await branch.save();

//     if (!updated) {
//       return res.status(404).json({ message: 'Branch not found' });
//     }

//     res.json(updated);
//   } catch (err) {
//     res.status(500).json({ message: "Update failed", error: err.message });
//   }
};

// Delete branch
// exports.deleteBranch = async (req, res) => {
//   try {
//     await Branch.findByIdAndDelete(req.params.id);
//     if (req.user.adminScope?.type !== 'GLOBAL') {
//   const allowed = req.user.adminScope.branches.map(String);

//   const targetUser = await User.findById(userId).select('branches');

//   const isInsideScope = targetUser.branches.some(b =>
//     allowed.includes(String(b))
//   );

//   if (!isInsideScope) {
//     return res.status(403).json({
//       message: 'Not allowed to view this user branches'
//     });
//   }
// }

//     res.json({ message: "branch was successfully deleted" });
//   } catch (err) {
//     res.status(500).json({ message: "Deletion failed" });
//   }
// };



exports.deleteBranch = async (req, res) => {
  try {

    const branch = await Branch.findById(req.params.id);

    if (!branch) {
      return res.status(404).json({ message: 'Branch not found' });
    }

    if (!await authorizeScopedResource(req.user, branch)) {
      return res.status(403).json({
        message: 'Not allowed to delete this branch'
      });
    }

    await branch.deleteOne();

    res.json({
      message: "Branch deleted successfully"
    });

  } catch (err) {
    res.status(500).json({
      message: "Deletion failed"
    });
  }
};

//  جلب الفروع المخصصة للموظف
// exports.mybranches= async (req, res) => {
//   try {
//     console.log('User from request:', req.user); // للتشخيص
    
//     const user = await User.findById(req.user._id).select('branches');
//     if (!user) {
//       return res.status(404).json({ message: "المستخدم غير موجود" });
//     }

//     console.log('User branches:', user.branches); // للتشخيص

//     const branches = await Branch.find({ _id: { $in: user.branches } });
    
//     console.log('Found branches:', branches); // للتشخيص
    
//     // الحل: أرجع البيانات في data object
//     res.json({ data: branches });
    
//   } catch (err) {
//     console.error('getMyBranches error:', err); // للتشخيص
//     res.status(500).json({ message: "خطأ في تحميل الفروع المخصصة", error: err.message });
//   }
// };
exports.mybranches = async (req, res) => {
  try {
    const userId = req.user._id;
    // req.user.id || req.user.userId;

    const user = await User.findById(userId).select('branches');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const branches = await Branch.find({
      _id: { $in: user.branches }
    });

    res.json({ data: branches });

  } catch (err) {
    console.error('getMyBranches error:', err);
    res.status(500).json({
      message: 'Failed to load user branches',
      //error: err.message
    });
  }
};

// GET /branches/user/:userId
// exports.getUserBranches = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     if (req.user.adminScope?.type !== 'GLOBAL') {
//   const allowed = req.user.adminScope.branches.map(String);

//   const targetUser = await User.findById(userId).select('branches');

//   const isInsideScope = targetUser.branches.some(b =>
//     allowed.includes(String(b))
//   );

//   if (!isInsideScope) {
//     return res.status(403).json({
//       message: 'Not allowed to view this user branches'
//     });
//   }
// }

//     const user = await User.findById(userId).select('branches');
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     const branches = await Branch.find({
//       _id: { $in: user.branches }
//     });

//     res.json({ data: branches });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };
exports.getUserBranches = async (req, res) => {
  try {

    const { userId } = req.params;

if (!mongoose.Types.ObjectId.isValid(userId)) {
  return res.status(400).json({ message: 'Invalid userId' });
}
    const user = await User.findById(userId)
      .select('branches')
      .lean();

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // 🔥 Authorization
    if (req.user.adminScope?.type !== 'GLOBAL') {

      // const allowed = req.user.adminScope.branches.map(String);

const allowed = (req.user.adminScope?.branches || []).map(String);

      const isInsideScope = user.branches.some(b =>
        allowed.includes(String(b))
      );

      if (!isInsideScope) {
        return res.status(403).json({
          message: 'Not allowed to view this user branches'
        });
      }
    }

    const branches = await Branch.find({
      _id: { $in: user.branches }
    });

    res.json({ data: branches });

  } catch (err) {
    res.status(500).json({ message: 'Failed to load user branches'
     // err.message
     });
  }
};


exports.getBranchLookup = async (req, res) => {
    try {const query = 
  // buildBranchScopeQuery
  buildBranchScopeQuery
  (req.user); 
  
  const branches = 
  await Branch.find(query)
   .select('_id name') 
   .sort({ name: 1 }) 
   .lean();
    res.json({ data: branches }); 
  } catch (err) {
    console.error('getBranchLookup error:', err);
    res.status(500).json({ message: 'Failed to load branches' });}
  };



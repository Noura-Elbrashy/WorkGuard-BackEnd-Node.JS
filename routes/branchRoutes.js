

const express = require("express");
const router = express.Router();

const {
  createBranch,
  getBranches,
  updateBranch,
  deleteBranch,
  mybranches,
  getUserBranches,
  getBranchLookup
} = require("../controllers/branchController");

const { protect, adminOnly } = require("../middleware/auth");
const superAdminOnly = require("../middleware/superAdminOnly.middleware");
const { checkBranchLimit } = require('../middleware/Platform/subscriptionLimits');




/* =========================
   READ
========================= */
// User branches
router.get("/mybranches", protect, mybranches);

// Dropdowns
router.get("/lookup", protect, adminOnly, getBranchLookup);

// 🔥 دي أهم واحدة — Attendance بتستخدمها
router.get("/", protect,adminOnly, getBranches);



// Admin view user branches
router.get("/user/:userId", protect, adminOnly, getUserBranches);

/* =========================
   WRITE (SUPER ADMIN)
========================= */

router.post("/", protect, adminOnly, superAdminOnly, checkBranchLimit,  createBranch);
router.put("/:id", protect, adminOnly, superAdminOnly, updateBranch);
router.delete("/:id", protect, adminOnly, superAdminOnly, deleteBranch);

module.exports = router;


const express = require("express");
const router = express.Router();
const { createBranch, getBranches, updateBranch, deleteBranch ,mybranches, getUserBranches,getBranchLookup} = require("../controllers/branchController");
const { protect, adminOnly } = require("../middleware/auth");


router.get('/lookup', protect, adminOnly, getBranchLookup);

router.get("/mybranches", protect, mybranches); 
router.get( '/user/:userId', protect, adminOnly, getUserBranches,
);


router.post("/", protect, adminOnly, createBranch);
router.get("/", protect, getBranches);

router.put("/:id", protect, adminOnly, updateBranch);
router.delete("/:id", protect, adminOnly, deleteBranch);

module.exports = router;
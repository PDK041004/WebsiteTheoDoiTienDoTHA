const express = require("express");
const router = express.Router();
const { ROLES, requireRole } = require("../../middlewares/requireRole");

// Công chức dùng các API này (admin được vào trang công chức như trước)
router.use(requireRole(ROLES.CONG_CHUC, ROLES.ADMIN));
const path = require("path");
const enforcersController = require(path.join(__dirname, "..", "..", "controllers", "enforcersController.js"));

// Danh sách chấp hành viên kèm số hồ sơ đang xử lý
router.get("/", enforcersController.getAllEnforcers);

module.exports = router;

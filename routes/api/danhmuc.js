const express = require("express");
const router = express.Router();
const path = require("path");
const danhmucController = require(path.join(__dirname, "..", "..", "controllers", "danhmucController.js"));
const { ROLES, requireRole } = require("../../middlewares/requireRole");

// Công chức quản lý danh mục hồ sơ (admin được vào trang công chức như trước)
router.use(requireRole(ROLES.CONG_CHUC, ROLES.ADMIN));

router.route("/")
   .get(danhmucController.getDanhMuc)
   .post(danhmucController.createDanhMuc);

// Thêm các danh mục mẫu còn thiếu
router.post("/mau", danhmucController.createMau);

router.route("/:id")
   .put(danhmucController.updateDanhMuc)
   .delete(danhmucController.deleteDanhMuc);

module.exports = router;

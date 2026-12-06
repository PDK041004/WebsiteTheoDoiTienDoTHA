const express = require("express");
const router = express.Router();
const path = require("path");
const { requireRole } = require("../../middlewares/requireRole");
const thongbaoController = require(path.join(__dirname, "..", "..", "controllers", "thongbaoController.js"));

// Người đã đăng nhập chỉ xem / xóa thông báo của chính mình
router.use(requireRole());

// Danh sách thông báo của người đang đăng nhập
router.get("/", thongbaoController.getThongBao);

// Xóa tất cả thông báo đã xem (khai báo trước "/:id" để không bị hiểu "da-xem" là id)
router.delete("/da-xem", thongbaoController.deleteDaXem);

// Đánh dấu đã xem
router.put("/:id/da-xem", thongbaoController.markAsRead);

// Xóa một thông báo đã xem
router.delete("/:id", thongbaoController.deleteThongBao);

module.exports = router;

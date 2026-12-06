const express = require("express");
const router = express.Router();
const path = require("path");
const hosoController = require(path.join(__dirname, "..", "..", "controllers", "hosoController.js"));
const { uploadBanAn } = require(path.join(__dirname, "..", "..", "configs", "upload.js"));
const { ROLES, requireRole } = require(path.join(__dirname, "..", "..", "middlewares", "requireRole"));

// Người thao tác lấy từ phiên đăng nhập (req.account), không nhận accountId/officerId từ trình duyệt
const nguoiDan = requireRole(ROLES.NGUOI_DAN);
const chapHanhVien = requireRole(ROLES.CHAP_HANH_VIEN);
const congChuc = requireRole(ROLES.CONG_CHUC, ROLES.ADMIN);   // admin được vào trang công chức như trước

/* ================== Người dân ================== */
// Gửi hồ sơ kèm bản án
router.post("/", nguoiDan, uploadBanAn, hosoController.createHoSo);

// Trang Tra cứu: thông tin và toàn bộ hồ sơ của người dân đang đăng nhập
router.get("/nguoi-dan", nguoiDan, hosoController.getHoSoNguoiDan);

// Gửi bổ sung bản án
router.put("/:id/bo-sung", nguoiDan, uploadBanAn, hosoController.supplementHoSo);

// Hủy đăng ký hồ sơ (khi hồ sơ chưa được xác nhận)
router.put("/:id/huy-dang-ky", nguoiDan, hosoController.huyDangKyHoSo);

// Gửi phản hồi cho chấp hành viên phụ trách (`{ noidung }`)
router.post("/:id/phan-hoi", nguoiDan, hosoController.sendPhanHoi);

// Đánh dấu đã đọc câu trả lời
router.put("/:id/phan-hoi/da-xem", nguoiDan, hosoController.xemTraLoi);

/* ================== Công chức ================== */
// Danh sách toàn bộ hồ sơ (dùng cho mục Danh mục hồ sơ)
router.get("/", congChuc, hosoController.getAllHoSo);

// Hồ sơ chờ xác nhận / đã xác nhận chưa phân công
router.get("/cho-xac-nhan", congChuc, hosoController.getPendingHoSo);
router.get("/chua-phan-cong", congChuc, hosoController.getUnassignedHoSo);

// Phân công hồ sơ cho chấp hành viên (`{ hosoIds, officerId }`: officerId là CHV được giao)
router.put("/phan-cong", congChuc, hosoController.assignHoSo);

// Xử lý đăng ký hồ sơ: xác nhận / yêu cầu bổ sung / hủy hồ sơ
router.put("/:id/xac-nhan", congChuc, hosoController.confirmHoSo);
router.put("/:id/yeu-cau-bo-sung", congChuc, hosoController.requestSupplement);
router.put("/:id/huy", congChuc, hosoController.huyHoSo);

// Xếp hồ sơ vào danh mục (`{ danhmuc }`)
router.put("/:id/danh-muc", congChuc, hosoController.capNhatDanhMuc);

/* ================== Chấp hành viên ================== */
// Hồ sơ được phân công cho chấp hành viên đang đăng nhập
router.get("/cua-toi", chapHanhVien, hosoController.getMyHoSo);

// Xác minh đã nhận hồ sơ
router.put("/:id/nhan-ho-so", chapHanhVien, hosoController.receiveHoSo);

// Căn cứ được chọn khi chuyển sang giai đoạn Cưỡng chế
router.get("/can-cu-cuong-che", chapHanhVien, hosoController.getCanCuCuongChe);

// Cập nhật tiến độ / chuyển giai đoạn thi hành án
router.put("/:id/tien-do", chapHanhVien, hosoController.updateTienDo);

// Cập nhật nội dung, trạng thái, tài liệu hồ sơ
router.put("/:id/cap-nhat", chapHanhVien, uploadBanAn, hosoController.updateHoSo);

// Trả lời một phản hồi của người dân (`{ noidung }`)
router.put("/:id/phan-hoi/:phanhoiId/tra-loi", chapHanhVien, hosoController.traLoiPhanHoi);

module.exports = router;

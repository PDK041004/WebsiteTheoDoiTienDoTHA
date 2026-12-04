const express = require("express");
const router = express.Router();
const path = require("path");
const hosoController = require(path.join(__dirname, "..", "..", "controllers", "hosoController.js"));
const { uploadBanAn } = require(path.join(__dirname, "..", "..", "configs", "upload.js"));

router.get("/", async (req, res) => {
   await res.status(200).sendFile(path.join(__dirname, "..", "..", "views", "nguoidan.html"));
});

// Danh sách hồ sơ / người dân gửi hồ sơ kèm bản án
router.route("/api")
   .get(hosoController.getAllHoSo)
   .post(uploadBanAn, hosoController.createHoSo);

// Trang Tra cứu: thông tin và toàn bộ hồ sơ của tài khoản người dân (?accountId=<id>)
router.get("/nguoi-dan", hosoController.getHoSoNguoiDan);

// Hồ sơ chờ công chức xác nhận
router.get("/cho-xac-nhan", hosoController.getPendingHoSo);

// Hồ sơ đã xác nhận, chưa phân công
router.get("/chua-phan-cong", hosoController.getUnassignedHoSo);

// Công chức phân công hồ sơ cho chấp hành viên
router.put("/phan-cong", hosoController.assignHoSo);

// Hồ sơ được phân công cho một chấp hành viên (?officerId=<id>)
router.get("/cua-toi", hosoController.getMyHoSo);

// Công chức xác nhận / yêu cầu bổ sung
router.put("/:id/xac-nhan", hosoController.confirmHoSo);
router.put("/:id/yeu-cau-bo-sung", hosoController.requestSupplement);

// Chấp hành viên xác minh đã nhận hồ sơ
router.put("/:id/nhan-ho-so", hosoController.receiveHoSo);

// Căn cứ được chọn khi chuyển sang giai đoạn Cưỡng chế
router.get("/can-cu-cuong-che", hosoController.getCanCuCuongChe);

// Chấp hành viên cập nhật tiến độ / chuyển giai đoạn thi hành án
router.put("/:id/tien-do", hosoController.updateTienDo);

// Chấp hành viên cập nhật nội dung, trạng thái, tài liệu hồ sơ
router.put("/:id/cap-nhat", uploadBanAn, hosoController.updateHoSo);

// Người dân gửi phản hồi cho chấp hành viên phụ trách (`{ accountId, noidung }`)
router.post("/:id/phan-hoi", hosoController.sendPhanHoi);

// Người dân đánh dấu đã đọc câu trả lời (`{ accountId }`)
router.put("/:id/phan-hoi/da-xem", hosoController.xemTraLoi);

// Chấp hành viên trả lời một phản hồi (`{ officerId, noidung }`)
router.put("/:id/phan-hoi/:phanhoiId/tra-loi", hosoController.traLoiPhanHoi);

// Người dân gửi bổ sung bản án
router.put("/:id/bo-sung", uploadBanAn, hosoController.supplementHoSo);

module.exports = router;

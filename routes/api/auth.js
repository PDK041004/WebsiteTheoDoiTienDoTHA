const path = require("path");
const express = require("express");
const router = express.Router();
const authController = require(path.join(__dirname, "..", "..", "controllers", "authController"));

/* ================== Đăng nhập ================== */
router.post("/dang-nhap", authController.handleSignIn);

router.post("/otp", authController.verifyOTP);

// Người dùng đang đăng nhập tự đổi mật khẩu (cần mật khẩu hiện tại)
router.post("/doi-mat-khau", authController.doiMatKhau);

// Tài khoản được admin cấp mật khẩu phải đổi ở lần đăng nhập đầu
router.post("/doi-mat-khau-lan-dau", authController.doiMatKhauLanDau);

/* ================== Quên mật khẩu (OTP qua SMS) ================== */
router.post("/quen-mat-khau/gui-otp", authController.quenMatKhauGuiOTP);
router.post("/quen-mat-khau/dat-lai", authController.quenMatKhauDatLai);

module.exports = router;

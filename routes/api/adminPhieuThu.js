const path = require("path");
const express = require("express");
const router = express.Router();
const controller = require(path.join(__dirname, "..", "..", "controllers", "adminPhieuThuController"));
const views = path.join(__dirname, "..", "..", "views");

// Phiếu thu do công chức lập (trang congchuc.html); admin chỉ xem báo cáo doanh thu

/* ================== Báo cáo doanh thu ================== */
router.get("/doanh-thu", (req, res) => res.status(200).sendFile(path.join(views, "doanhthu.html")));
router.get("/doanh-thu/api", controller.getDoanhThu);

module.exports = router;

require("dotenv").config();
const path = require("path");
const express = require("express");
const app = express();
const credentials = require(path.join(__dirname, "middlewares", "credentials"));
const cors = require("cors");
const corsOptions = require(path.join(__dirname, "configs", "corsOptions"));
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const connection = require(path.join(__dirname, "configs", "database"));
const port = 3000;

/* ================== Kết nối cơ sở dữ liệu ================== */
connection(); // Kết nối MongoDB

/* ================== Middleware ================== */
app.use(credentials);
app.use(cors(corsOptions));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(cookieParser());
/* ================== Phân quyền theo vai trò ================== */
// 0: người dân, 1: chấp hành viên, 2: công chức, 3: quản trị
const { ROLES, requireRole, requirePage } = require(path.join(__dirname, "middlewares", "requireRole"));
const uploadsGuard = require(path.join(__dirname, "middlewares", "uploadsGuard"));
const { NGUOI_DAN, CHAP_HANH_VIEN, CONG_CHUC, ADMIN } = ROLES;

// Trang HTML: chưa đăng nhập về trang chủ, sai vai trò về trang của mình
app.get(["/ban-an", "/nguoidan.html"], requirePage(NGUOI_DAN));
app.get(["/thi-hanh-an", "/chaphanhvien.html"], requirePage(CHAP_HANH_VIEN));
app.get("/congchuc.html", requirePage(CONG_CHUC, ADMIN));   // admin được vào xem như trước
app.get(["/tai-khoan", "/taikhoan.html", "/bao-cao", "/baocao.html", "/doanh-thu", "/doanhthu.html"], requirePage(ADMIN));

// API của admin (quản lý tài khoản, duyệt yêu cầu, sao lưu, báo cáo chỉ xem)
app.use(["/tai-khoan/api", "/bao-cao/api", "/doanh-thu/api"], requireRole(ADMIN));

app.use("/", express.static(path.join(__dirname, "views")));
// File bản án: phải đăng nhập; người dân chỉ mở được file trong hồ sơ của mình
app.use("/uploads", requireRole(NGUOI_DAN, CHAP_HANH_VIEN, CONG_CHUC, ADMIN), uploadsGuard,
    express.static(path.join(__dirname, "uploads")));

/* ================== Đường dẫn ================== */
app.use("/", require(path.join(__dirname, "routes", "root"))); //Trang chủ

/* ================== APIs ================== */
app.use("/xac-thuc", require(path.join(__dirname, "routes", "api", "auth"))); //Đăng nhập

app.use("/refresh", require(path.join(__dirname, "routes", "api", "refresh"))); //Refresh token

app.use("/dang-xuat", require(path.join(__dirname, "routes", "api", "signout"))); //Đăng xuất


app.use("/tai-khoan", require(path.join(__dirname, "routes", "api", "accounts"))); //Quản lý tài khoản

app.use("/bao-cao", require(path.join(__dirname, "routes", "api", "adminBaoCao"))); //Báo cáo hồ sơ theo tháng (admin)

app.use("/", require(path.join(__dirname, "routes", "api", "adminPhieuThu"))); //Báo cáo doanh thu (admin chỉ xem, phiếu thu do công chức lập)

app.use("/thi-hanh-an", require(path.join(__dirname, "routes", "api", "bailiffs"))); //Trang chấp hành viên

app.use("/ban-an", require(path.join(__dirname, "routes", "api", "judgements"))); //Trang người dân và API bản án

/* ================== APIs phần hồ sơ (người dân, công chức, chấp hành viên) ================== */
app.use("/hoso", require(path.join(__dirname, "routes", "api", "hoso"))); //Hồ sơ

app.use("/enforcers", require(path.join(__dirname, "routes", "api", "enforcers"))); //Chấp hành viên

app.use("/phongban", require(path.join(__dirname, "routes", "api", "phongban"))); //Phòng ban

app.use("/thongbao", require(path.join(__dirname, "routes", "api", "thongbao"))); //Thông báo

app.use("/baocao", require(path.join(__dirname, "routes", "api", "baocao"))); //Báo cáo, phiếu thu, doanh thu (công chức)

app.use("/anphi", require(path.join(__dirname, "routes", "api", "anphi"))); //Bảng án phí

app.use("/danhmuc", require(path.join(__dirname, "routes", "api", "danhmuc"))); //Danh mục hồ sơ (công chức phân loại)

app.all("{*any}", (req, res) => {
    res.status(404);
    if(req.accepts("html")){
        res.sendFile(path.join(__dirname, "views", "phanhoi404.html"));
    }
});

/* ================== Khởi động server ================== */
mongoose.connection.once("open", () => {
    app.listen(port, () => {
        console.log(`Server chạy tại http://localhost:${port}/trang-chu`);
    });
});
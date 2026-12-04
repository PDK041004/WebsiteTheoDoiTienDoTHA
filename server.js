require("dotenv").config();
const path = require("path");
const express = require("express");
const app = express();
const credentials = require(path.join(__dirname, "middlewares", "credentials"));
const cors = require("cors");
const corsOptions = require(path.join(__dirname, "configs", "corsOptions"));
const verifyJWT = require(path.join(__dirname, "middlewares", "verifyJWT.js"));
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const connection = require(path.join(__dirname, "configs", "database"));
const port = 3100

/* ================== Database connection ================== */
connection(); // Kết nối MongoDB

/* ================== Middleware ================== */
app.use(credentials);
app.use(cors(corsOptions));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(cookieParser());
app.use("/", express.static(path.join(__dirname, "views")));
app.use("/uploads", express.static(path.join(__dirname, "uploads"))); // File bản án người dân gửi

/* ================== Đường dẫn ================== */
app.use("/", require(path.join(__dirname, "routes", "root"))); //Trang chủ

/* ================== APIs ================== */
app.use("/xac-thuc", require(path.join(__dirname, "routes", "api", "auth"))); //Đăng nhập

app.use("/refresh", require(path.join(__dirname, "routes", "api", "refresh"))); //Refresh token

app.use("/dang-xuat", require(path.join(__dirname, "routes", "api", "signout"))); //Đăng xuất

/* ================== [] ================== */
app.use("/tai-khoan", require(path.join(__dirname, "routes", "api", "accounts"))); //Quản lý tài khoản
    
app.use("/ban-an", require(path.join(__dirname, "routes", "api", "hoso"))); // Hồ sơ

app.use("/enforcers", require(path.join(__dirname, "routes", "api", "enforcers"))); //Chấp hành viên
app.use("/phongban", require(path.join(__dirname, "routes", "api", "phongban"))); //Phòng ban
app.use("/thongbao", require(path.join(__dirname, "routes", "api", "thongbao"))); //Thông báo
app.use("/baocao", require(path.join(__dirname, "routes", "api", "baocao"))); //Báo cáo, phiếu thu

app.all("{*any}", (req, res) => {
    res.status(404);
    if(req.accepts("html")){
        res.sendFile(path.join(__dirname, "views", "phanhoi404.html"));
    }
});

/* ================== Start-Up ================== */
mongoose.connection.once("open", () => {
    console.log("Kết nối MongoDB thành công");
    app.listen(port, () => {
        console.log(`Server chạy tại http://localhost:${port}/trang-chu`);
    });
});


const path = require("path");
const express = require("express");
const router = express.Router();

// Trang người dân (server.js đã kiểm tra đăng nhập với vai trò người dân)
router.get("/", async (req, res) => {
   await res.status(200).sendFile(path.join(__dirname, "..", "..", "views", "nguoidan.html"));
});

module.exports = router;

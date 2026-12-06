const mongoose = require("mongoose");

// Đếm số tin SMS OTP đã gửi trong ngày (dùng để giới hạn, tránh bị phá tốn tiền).
// khoa: "so:+84912345678:2026-12-06" (theo từng số) hoặc "tong:2026-12-06" (toàn hệ thống)
const demSMSSchema = new mongoose.Schema({
   khoa: { type: String, required: true, unique: true },
   soluong: { type: Number, default: 0 },
   expiresAt: { type: Date, required: true }
});

// Mongo tự xóa bản ghi khi hết hạn (sau khi qua ngày)
demSMSSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("DemSMS", demSMSSchema);

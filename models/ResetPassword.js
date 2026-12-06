const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// OTP đặt lại mật khẩu (tách riêng khỏi OTP đăng nhập để mã quên mật khẩu không dùng để đăng nhập được)
const resetPasswordSchema = new Schema({
   account: { type: Schema.Types.ObjectId, ref: "Account", required: true, unique: true },
   otp: { type: String, required: true },            // đã băm
   otpAttempts: { type: Number, default: 0 },
   otpSentAt: { type: Date, default: Date.now },
   expiresAt: { type: Date, required: true, index: { expires: 0 } }
});

module.exports = mongoose.model("ResetPassword", resetPasswordSchema);

const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// Yêu cầu cấp tài khoản của người dân.
// Quy trình: cho_xac_thuc (chờ nhập OTP) -> cho_duyet (chờ admin) -> da_cap | tu_choi
const yeuCauTaiKhoanSchema = new Schema({
   fullname: { type: String, required: true },
   phoneNumber: { type: String, required: true },
   cccd: { type: String, required: true },
   diachi: { type: String, required: true },
   ngaysinh: { type: Date, required: true },

   trangthai: {
      type: String,
      enum: ["cho_xac_thuc", "cho_duyet", "da_cap", "tu_choi"],
      default: "cho_xac_thuc"
   },

   // Xác thực số điện thoại bằng OTP (chỉ dùng khi trangthai = cho_xac_thuc)
   otp: { type: String, default: null },          // đã băm
   otpAttempts: { type: Number, default: 0 },
   otpSentAt: { type: Date, default: null },
   // Yêu cầu chưa xác thực OTP tự xóa khi hết hạn; sau khi xác thực thì đặt null để giữ lại
   expiresAt: { type: Date, default: null, index: { expires: 0 } },

   // Kết quả xử lý của admin
   account: { type: Schema.Types.ObjectId, ref: "Account", default: null },
   lydo: { type: String, default: "" },           // lý do từ chối
   nguoixuly: { type: Schema.Types.ObjectId, ref: "Account", default: null },
   xulyLuc: { type: Date, default: null }
}, { timestamps: true });

yeuCauTaiKhoanSchema.index({ trangthai: 1, createdAt: -1 });
yeuCauTaiKhoanSchema.index({ phoneNumber: 1 });
yeuCauTaiKhoanSchema.index({ cccd: 1 });

module.exports = mongoose.model("YeuCauTaiKhoan", yeuCauTaiKhoanSchema);

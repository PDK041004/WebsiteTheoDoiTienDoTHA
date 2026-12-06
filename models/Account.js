const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// Gộp từ phần Tài khoản (đăng nhập, OTP) và phần Hồ sơ (thông tin người dân, phòng ban)
const accountSchema = new Schema({
   userName: {
      type: String,
      unique: true,
      required: true
   },
   // Số điện thoại đăng ký tài khoản, dùng để nhận OTP
   phoneNumber: {
      type: String,
      maxlength: 10,
      unique: true,
      required: true
   },
   password: {
      type: String,
      required: true
   },
   // 0: người dân, 1: chấp hành viên, 2: công chức, 3: quản trị
   role: {
      type: Number,
      required: false,
      default: 0
   },
   // true: mật khẩu do admin cấp/đặt lại, người dùng phải đổi ở lần đăng nhập tới
   mustChangePassword: {
      type: Boolean,
      default: false
   },
   refreshToken: {
      type: String,
      required: false,
      default: null
   },
   fullname: {
      type: String,
      default: ""
   },
   // Số điện thoại liên hệ người dân nhập khi gửi hồ sơ (có thể khác số đăng ký)
   phone: {
      type: String,
      default: ""
   },
   phongban: {
      type: Schema.Types.ObjectId,
      ref: "PhongBan",
      default: null
   },
   cccd: {
      type: String,
      default: ""
   },
   diachi: {
      type: String,
      default: ""
   },
   ngaysinh: {
      type: Date,
      default: null
   }
}, { timestamps: true });

module.exports = mongoose.model("Account", accountSchema);

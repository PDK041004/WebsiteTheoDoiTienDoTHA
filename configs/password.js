// Quy định mật khẩu do người dùng tự đặt (đổi lần đầu, quên mật khẩu)
const MIN_LENGTH = 8;

// Trả về câu báo lỗi nếu mật khẩu chưa đạt, null nếu hợp lệ
const kiemTraMatKhau = (password) => {
   const p = String(password || "");
   if (p.length < MIN_LENGTH) return `Mật khẩu phải có ít nhất ${MIN_LENGTH} ký tự.`;
   if (p.length > 64) return "Mật khẩu tối đa 64 ký tự.";
   if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return "Mật khẩu phải có cả chữ và số.";
   return null;
};

module.exports = { kiemTraMatKhau, MIN_LENGTH };

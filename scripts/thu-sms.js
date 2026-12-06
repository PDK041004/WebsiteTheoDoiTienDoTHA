// Gửi thử 1 tin SMS qua cấu hình trong .env
// Cách chạy: node scripts/thu-sms.js 0912345678
require("dotenv").config();
const { sendSMS } = require("../configs/sms");

const so = process.argv[2];
if (!so) {
   console.log("Cách dùng: node scripts/thu-sms.js <số điện thoại>");
   process.exit(1);
}
if (!process.env.SMS_GATEWAY_URL) {
   console.log("Chưa cấu hình SMS_GATEWAY_URL trong .env, tin chỉ được in ra terminal.");
}

sendSMS(so, "Tin nhan thu tu he thong THADS.").then((ok) => {
   console.log(ok ? "Đã gửi yêu cầu tới SMS Gateway thành công." : "Gửi thất bại, xem lỗi ở trên.");
   process.exit(ok ? 0 : 1);
});

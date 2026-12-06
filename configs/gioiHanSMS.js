// Giới hạn số tin SMS OTP mỗi ngày, tránh người xấu bấm gửi OTP liên tục làm tốn tiền SIM.
// Chỉ áp dụng cho tin OTP (đăng nhập, đăng ký, quên mật khẩu) vì đó là những chỗ
// người ngoài tự kích hoạt được. Tin do cán bộ/admin gửi (cấp tài khoản, hủy hồ sơ...) không bị giới hạn.
//
// Có thể chỉnh trong .env:
//    SMS_GIOI_HAN_MOI_SO=5     số tin OTP tối đa mỗi ngày cho một số điện thoại
//    SMS_GIOI_HAN_TONG=100     số tin OTP tối đa mỗi ngày của cả hệ thống
// Ngày được tính theo giờ Việt Nam, sang ngày mới thì đếm lại từ đầu.

const DemSMS = require("../models/DemSMS");
const { soQuocTe } = require("./sms");

const GIOI_HAN_MOI_SO = Number(process.env.SMS_GIOI_HAN_MOI_SO) || 5;
const GIOI_HAN_TONG = Number(process.env.SMS_GIOI_HAN_TONG) || 100;

// "2026-12-06" theo giờ Việt Nam
const homNay = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });

// Tăng bộ đếm lên 1 và trả về giá trị mới (thao tác nguyên tử, an toàn khi nhiều yêu cầu cùng lúc)
const tang = async (khoa) => {
   const capNhat = () => DemSMS.findOneAndUpdate(
      { khoa },
      { $inc: { soluong: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000) } },
      { upsert: true, returnDocument: "after" }
   );
   try {
      return (await capNhat()).soluong;
   } catch (error) {
      // Hai yêu cầu cùng tạo bản ghi đầu tiên trong ngày -> một bên bị trùng khóa, thử lại là được
      if (error.code === 11000) return (await capNhat()).soluong;
      throw error;
   }
};

// Gọi trước khi gửi OTP. Trả về null nếu được gửi, hoặc câu thông báo lỗi nếu đã vượt giới hạn.
const kiemTraGioiHanOTP = async (phoneNumber) => {
   const ngay = homNay();

   const theoSo = await tang(`so:${soQuocTe(phoneNumber)}:${ngay}`);
   if (theoSo > GIOI_HAN_MOI_SO) {
      return `Số điện thoại này đã nhận quá ${GIOI_HAN_MOI_SO} mã OTP trong hôm nay. Vui lòng thử lại vào ngày mai.`;
   }

   const tong = await tang(`tong:${ngay}`);
   if (tong > GIOI_HAN_TONG) {
      console.error(`[SMS] Đã vượt giới hạn ${GIOI_HAN_TONG} tin OTP trong ngày ${ngay} của toàn hệ thống.`);
      return "Hệ thống tạm thời không gửi được mã OTP. Vui lòng thử lại sau hoặc liên hệ đường dây nóng.";
   }

   return null;
};

module.exports = { kiemTraGioiHanOTP, GIOI_HAN_MOI_SO, GIOI_HAN_TONG };

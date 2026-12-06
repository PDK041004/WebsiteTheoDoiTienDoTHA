// Gửi tin nhắn SMS tới người dùng.
//
// Cách gửi hiện tại: qua điện thoại Android cài ứng dụng "SMS Gateway for Android"
// (https://sms-gate.app, mã nguồn mở). Tin được gửi từ SIM của điện thoại đó.
// Cấu hình trong file .env:
//    SMS_GATEWAY_URL=http://<IP điện thoại trong mạng LAN>:8080/message   (chế độ Local Server)
//                 hoặc https://api.sms-gate.app/3rdparty/v1/message          (chế độ Cloud Server)
//    SMS_GATEWAY_USER=<Username hiện trong ứng dụng>
//    SMS_GATEWAY_PASS=<Password hiện trong ứng dụng>
// Chưa cấu hình SMS_GATEWAY_URL thì chỉ in nội dung tin ra terminal (như trước).
//
// Khi có nhà cung cấp SMS Brandname chính thức, chỉ cần thay thân hàm sendSMS,
// các nơi gọi sendSMS không phải sửa.

const GATEWAY_URL = process.env.SMS_GATEWAY_URL;
const GATEWAY_USER = process.env.SMS_GATEWAY_USER || "";
const GATEWAY_PASS = process.env.SMS_GATEWAY_PASS || "";
const TIMEOUT_MS = 15000;

// 0912345678 -> +84912345678 (ứng dụng cần số dạng quốc tế)
const soQuocTe = (phone) => {
   const so = String(phone || "").replace(/\D/g, "");
   if (so.startsWith("84")) return "+" + so;
   if (so.startsWith("0")) return "+84" + so.slice(1);
   return "+" + so;
};

// Trả về true nếu gửi được, false nếu lỗi (không ném lỗi, để chức năng chính không bị hỏng vì SMS)
const sendSMS = async (phoneNumber, noidung) => {
   // Luôn in ra terminal để tiện theo dõi khi chạy thử
   console.log(`[SMS -> ${phoneNumber}] ${noidung}`);
   if (!GATEWAY_URL) return true;

   try {
      const res = await fetch(GATEWAY_URL, {
         method: "POST",
         headers: {
            "Content-Type": "application/json",
            "Authorization": "Basic " + Buffer.from(`${GATEWAY_USER}:${GATEWAY_PASS}`).toString("base64")
         },
         body: JSON.stringify({
            textMessage: { text: noidung },
            phoneNumbers: [soQuocTe(phoneNumber)]
         }),
         signal: AbortSignal.timeout(TIMEOUT_MS)
      });

      if (!res.ok) {
         console.error(`[SMS] Gửi tới ${phoneNumber} thất bại: HTTP ${res.status} ${await res.text().catch(() => "")}`);
         return false;
      }
      return true;
   } catch (error) {
      console.error(`[SMS] Không kết nối được tới SMS Gateway (${GATEWAY_URL}): ${error.message}`);
      return false;
   }
};

module.exports = { sendSMS, soQuocTe };

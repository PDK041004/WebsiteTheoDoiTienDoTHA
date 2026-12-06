const path = require("path");
const bcrypt = require("bcrypt");
const otpGenerator = require("otp-generator");
const Account = require(path.join(__dirname, "..", "models", "Account"));
const YeuCauTaiKhoan = require(path.join(__dirname, "..", "models", "YeuCauTaiKhoan"));
const { sendSMS } = require(path.join(__dirname, "..", "configs", "sms"));
const { kiemTraGioiHanOTP } = require(path.join(__dirname, "..", "configs", "gioiHanSMS"));

const PHONE_REGEX = /^0\d{9}$/;
const CCCD_REGEX = /^\d{12}$/;
const MIN_AGE = 18;
const OTP_TTL_MS = 5 * 60 * 1000;   // OTP sống 5 phút
const RESEND_MS = 30 * 1000;        // gửi lại tối thiểu cách 30 giây
const MAX_ATTEMPTS = 5;

// "YYYY-MM-DD" -> Date (giờ địa phương); null nếu sai định dạng hoặc ngày không có thật
const parseNgaySinh = (value) => {
   const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
   if (!m) return null;
   const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
   const date = new Date(y, mo - 1, d);
   if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
   return date;
};

// Tuổi tính theo ngày sinh: chưa tới sinh nhật năm nay thì trừ 1
const tinhTuoi = (birth) => {
   const now = new Date();
   let age = now.getFullYear() - birth.getFullYear();
   const m = now.getMonth() - birth.getMonth();
   if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
   return age;
};

// Trả về câu báo lỗi nếu số điện thoại / CCCD đã có tài khoản hoặc đã có yêu cầu đang chờ duyệt
const kiemTraTrung = async ({ phoneNumber, cccd }, boQuaId = null) => {
   if (await Account.exists({ phoneNumber })) return "Số điện thoại này đã có tài khoản.";
   if (await Account.exists({ cccd })) return "CCCD này đã được cấp tài khoản.";

   const dangCho = await YeuCauTaiKhoan.findOne({
      _id: { $ne: boQuaId },
      trangthai: "cho_duyet",
      $or: [{ phoneNumber }, { cccd }]
   }).exec();
   if (dangCho) return "Đã có yêu cầu cấp tài khoản với số điện thoại hoặc CCCD này đang chờ duyệt. Vui lòng đợi tin nhắn SMS.";
   return null;
};

/* ================== Bước 1: lưu thông tin đăng ký và gửi OTP xác thực số điện thoại ================== */
const sendRegisterOTP = async (req, res) => {
   const fullname = String(req.body.fullname || "").trim();
   const phoneNumber = String(req.body.phoneNumber || "").trim();
   const cccd = String(req.body.cccd || "").trim();
   const diachi = String(req.body.diachi || "").trim();
   const ngaysinh = parseNgaySinh(req.body.ngaysinh);

   if (!fullname || !diachi) return res.status(400).json({ message: "Vui lòng nhập đủ họ tên và địa chỉ." });
   if (!PHONE_REGEX.test(phoneNumber)) return res.status(400).json({ message: "Số điện thoại phải gồm 10 số và bắt đầu bằng 0." });
   if (!CCCD_REGEX.test(cccd)) return res.status(400).json({ message: "CCCD phải gồm đúng 12 chữ số." });
   if (!ngaysinh) return res.status(400).json({ message: "Ngày sinh không hợp lệ." });

   const tuoi = tinhTuoi(ngaysinh);
   if (tuoi < MIN_AGE) return res.status(400).json({ message: "Chỉ người từ đủ 18 tuổi trở lên mới được đăng ký tài khoản." });
   if (tuoi > 120) return res.status(400).json({ message: "Ngày sinh không hợp lệ." });

   try {
      const trung = await kiemTraTrung({ phoneNumber, cccd });
      if (trung) return res.status(409).json({ message: trung });

      // Chặn gửi OTP liên tục cho cùng số điện thoại
      const recent = await YeuCauTaiKhoan.findOne({
         phoneNumber,
         trangthai: "cho_xac_thuc",
         otpSentAt: { $gt: new Date(Date.now() - RESEND_MS) }
      }).exec();
      if (recent) return res.status(429).json({ message: "Vui lòng đợi ít giây trước khi gửi lại mã OTP." });

      // Giới hạn số mã OTP mỗi ngày để tránh bị phá tốn tiền SMS
      const vuotGioiHan = await kiemTraGioiHanOTP(phoneNumber);
      if (vuotGioiHan) return res.status(429).json({ message: vuotGioiHan });

      const otp = otpGenerator.generate(6, {
         digits: true,
         upperCaseAlphabets: false,
         lowerCaseAlphabets: false,
         specialChars: false
      });

      // Mỗi số điện thoại chỉ giữ một yêu cầu đang chờ OTP
      const yeuCau = await YeuCauTaiKhoan.findOneAndUpdate(
         { phoneNumber, trangthai: "cho_xac_thuc" },
         {
            fullname, phoneNumber, cccd, diachi, ngaysinh,
            otp: await bcrypt.hash(otp, 10),
            otpAttempts: 0,
            otpSentAt: new Date(),
            expiresAt: new Date(Date.now() + OTP_TTL_MS)
         },
         { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
      );

      await sendSMS(phoneNumber, `Ma OTP xac thuc dang ky tai khoan THADS cua ban la ${otp}. Ma co hieu luc 5 phut.`);

      return res.status(200).json({
         message: `Mã OTP đã được gửi tới số điện thoại (*******${phoneNumber.slice(-3)}).`,
         requireOTP: true,
         requestId: yeuCau._id
      });
   } catch (error) {
      return res.status(500).json({ message: error.message });
   }
};

/* ================== Bước 2: xác nhận OTP -> yêu cầu chuyển sang chờ admin duyệt ================== */
const verifyRegisterOTP = async (req, res) => {
   const requestId = String(req.body.requestId || "").trim();
   const otp = String(req.body.otp || "").trim();
   if (!requestId || !otp) return res.status(400).json({ message: "Thiếu mã yêu cầu hoặc mã OTP." });

   try {
      const yeuCau = await YeuCauTaiKhoan.findOne({ _id: requestId, trangthai: "cho_xac_thuc" }).exec();
      if (!yeuCau) {
         return res.status(401).json({ message: "Không có yêu cầu đăng ký nào đang chờ xác thực hoặc mã đã hết hạn. Vui lòng đăng ký lại." });
      }
      if (yeuCau.expiresAt < new Date()) {
         await yeuCau.deleteOne();
         return res.status(401).json({ message: "Mã OTP đã hết hạn. Vui lòng bấm Gửi yêu cầu để nhận mã mới." });
      }
      if (yeuCau.otpAttempts >= MAX_ATTEMPTS) {
         await yeuCau.deleteOne();
         return res.status(429).json({ message: "Nhập sai quá nhiều lần. Vui lòng đăng ký lại." });
      }

      const match = await bcrypt.compare(otp, yeuCau.otp);
      if (!match) {
         yeuCau.otpAttempts += 1;
         await yeuCau.save();
         return res.status(401).json({ message: "Mã OTP không đúng." });
      }

      // Kiểm tra trùng lần nữa: có thể đã có yêu cầu khác được gửi trong lúc chờ OTP
      const trung = await kiemTraTrung(yeuCau, yeuCau._id);
      if (trung) {
         await yeuCau.deleteOne();
         return res.status(409).json({ message: trung });
      }

      yeuCau.trangthai = "cho_duyet";
      yeuCau.otp = null;
      yeuCau.otpAttempts = 0;
      yeuCau.expiresAt = null;      // bỏ hạn tự xóa, giữ lại để admin xử lý
      await yeuCau.save();

      return res.status(201).json({
         message: "Đã gửi yêu cầu cấp tài khoản. Sau khi được duyệt, tên đăng nhập và mật khẩu sẽ được gửi tới số điện thoại của bạn qua SMS."
      });
   } catch (error) {
      if (error.name === "CastError") return res.status(400).json({ message: "Mã yêu cầu không hợp lệ." });
      return res.status(500).json({ message: error.message });
   }
};

module.exports = { sendRegisterOTP, verifyRegisterOTP };

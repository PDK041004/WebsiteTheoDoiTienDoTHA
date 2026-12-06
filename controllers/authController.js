const path = require("path");
const Account = require(path.join(__dirname, "..", "models", "Account"));
const OTP = require(path.join(__dirname, "..", "models", "OTP"));
const ResetPassword = require(path.join(__dirname, "..", "models", "ResetPassword"));
const { sendSMS } = require(path.join(__dirname, "..", "configs", "sms"));
const { kiemTraGioiHanOTP } = require(path.join(__dirname, "..", "configs", "gioiHanSMS"));
const { kiemTraMatKhau } = require(path.join(__dirname, "..", "configs", "password"));
const bcrypt = require("bcrypt");
const otpGenerator = require("otp-generator");
const jwt = require("jsonwebtoken");

const OTP_TTL_MS = 5 * 60 * 1000;      // OTP sống 5 phút
const RESEND_MS = 30 * 1000;           // gửi lại tối thiểu cách 30 giây
const MAX_ATTEMPTS = 5;
// Khóa riêng cho phiếu đổi mật khẩu lần đầu, để phiếu này không dùng thay access token được
const CHANGE_SECRET = () => process.env.ACCESS_TOKEN + ":doi-mat-khau-lan-dau";

const taoOTP = () => otpGenerator.generate(6, {
   digits: true,
   upperCaseAlphabets: false,
   lowerCaseAlphabets: false,
   specialChars: false
});

const anSoDienThoai = (phone) => `*******${String(phone || "").slice(-3)}`;

// Cấp access/refresh token và trả về thông tin tài khoản (dùng chung cho đăng nhập và sau khi đổi mật khẩu)
const capPhienDangNhap = async (res, account, message) => {
   const accessToken = jwt.sign(
      { "userName": account.userName },
      process.env.ACCESS_TOKEN,
      { expiresIn: "5m" }
   );
   const refreshToken = jwt.sign(
      { "userName": account.userName },
      process.env.REFRESH_TOKEN,
      { expiresIn: "1d" }
   );

   await Account.updateOne({ _id: account._id }, { refreshToken });
   res.cookie("jwt", refreshToken, { httpOnly: true, sameSite: "None", secure: true, maxAge: 24 * 60 * 60 * 1000 });

   console.log(`User "${account.userName}" has signed in successfully!`);

   // Trang công chức, chấp hành viên, người dân cần biết tài khoản đang đăng nhập (lưu ở localStorage)
   return res.status(200).json({
      accessToken,
      message,
      role: account.role,
      account: {
         _id: account._id,
         userName: account.userName,
         fullname: account.fullname || account.userName,
         role: account.role
      }
   });
};

/* ================== Đăng nhập bước 1: kiểm tra mật khẩu, gửi OTP ================== */
const handleSignIn = async (req, res) => {
   const userName = String(req.body.userName || "").trim();
   const password = String(req.body.password || "");
   if (!userName || !password) {
      return res.status(400).json({ message: "Vui lòng nhập tên đăng nhập và mật khẩu." });
   }

   try {
      const account = await Account.findOne({ userName }).exec();
      if (!account || !(await bcrypt.compare(password, account.password))) {
         return res.status(401).json({ message: "Tên đăng nhập hoặc mật khẩu không đúng." });
      }

      // Giới hạn số mã OTP mỗi ngày để tránh bị phá tốn tiền SMS
      const vuotGioiHan = await kiemTraGioiHanOTP(account.phoneNumber);
      if (vuotGioiHan) return res.status(429).json({ message: vuotGioiHan });

      const otp = taoOTP();
      await OTP.deleteMany({ account: account._id });     // chỉ giữ mã mới nhất
      await OTP.create({
         account: account._id,
         otp: await bcrypt.hash(otp, 10),
         expiryTime: new Date(Date.now() + OTP_TTL_MS)
      });

      await sendSMS(account.phoneNumber, `Ma OTP dang nhap THADS cua ban la ${otp}. Ma co hieu luc 5 phut.`);

      return res.status(200).json({
         message: `Mã OTP đã được gửi tới số điện thoại (${anSoDienThoai(account.phoneNumber)}).`,
         role: account.role,
         requireOTP: true
      });
   } catch (error) {
      return res.status(500).json({ message: error.message });
   }
};

/* ================== Đăng nhập bước 2: xác thực OTP ================== */
const verifyOTP = async (req, res) => {
   const userName = String(req.body.userName || "").trim();
   const otp = String(req.body.otp || "").trim();
   if (!userName || !otp) return res.status(400).json({ message: "Vui lòng nhập mã OTP." });

   try {
      const account = await Account.findOne({ userName }).exec();
      const existingOtp = account
         ? await OTP.findOne({ account: account._id }).sort({ createdAt: -1 }).exec()
         : null;
      if (!existingOtp) return res.status(401).json({ message: "Mã OTP không đúng hoặc đã hết hạn. Vui lòng đăng nhập lại." });

      if (!(await bcrypt.compare(otp, existingOtp.otp))) return res.status(401).json({ message: "Mã OTP không đúng." });
      if (existingOtp.expiryTime < new Date()) return res.status(401).json({ message: "Mã OTP đã hết hạn. Vui lòng bấm Gửi lại mã OTP." });

      await OTP.deleteMany({ account: account._id });

      // Mật khẩu do admin cấp: chưa cho vào hệ thống, bắt đổi mật khẩu trước
      if (account.mustChangePassword) {
         const changeToken = jwt.sign({ doiMatKhau: account.userName }, CHANGE_SECRET(), { expiresIn: "10m" });
         return res.status(200).json({
            requirePasswordChange: true,
            changeToken,
            message: "Đây là lần đăng nhập đầu tiên bằng mật khẩu được cấp. Vui lòng đặt mật khẩu mới."
         });
      }

      return capPhienDangNhap(res, account, "Đăng nhập thành công!");
   } catch (error) {
      return res.status(500).json({ message: error.message });
   }
};

/* ================== Đổi mật khẩu lần đầu (sau khi đã qua OTP) ================== */
const doiMatKhauLanDau = async (req, res) => {
   const { changeToken, newPassword } = req.body;

   const loi = kiemTraMatKhau(newPassword);
   if (loi) return res.status(400).json({ message: loi });

   let userName;
   try {
      userName = jwt.verify(String(changeToken || ""), CHANGE_SECRET()).doiMatKhau;
   } catch (err) {
      return res.status(401).json({ message: "Phiên đổi mật khẩu đã hết hạn. Vui lòng đăng nhập lại." });
   }

   try {
      const account = await Account.findOne({ userName }).exec();
      if (!account || !account.mustChangePassword) {
         return res.status(400).json({ message: "Tài khoản không cần đổi mật khẩu. Vui lòng đăng nhập lại." });
      }
      if (await bcrypt.compare(newPassword, account.password)) {
         return res.status(400).json({ message: "Mật khẩu mới phải khác mật khẩu được cấp." });
      }

      account.password = await bcrypt.hash(newPassword, 10);
      account.mustChangePassword = false;
      await account.save();

      return capPhienDangNhap(res, account, "Đổi mật khẩu thành công!");
   } catch (error) {
      return res.status(500).json({ message: error.message });
   }
};

/* ================== Quên mật khẩu bước 1: gửi OTP tới số điện thoại của tài khoản ================== */
const quenMatKhauGuiOTP = async (req, res) => {
   const userName = String(req.body.userName || "").trim();
   const phoneNumber = String(req.body.phoneNumber || "").trim();
   if (!userName || !phoneNumber) return res.status(400).json({ message: "Vui lòng nhập tên đăng nhập và số điện thoại." });

   // Trả cùng một câu dù thông tin đúng hay sai, để không dò được tài khoản nào tồn tại
   const thongBao = {
      message: `Nếu thông tin khớp với tài khoản, mã OTP đã được gửi tới số ${anSoDienThoai(phoneNumber)}.`,
      requireOTP: true
   };

   try {
      const account = await Account.findOne({ userName, phoneNumber }).exec();
      if (!account) return res.status(200).json(thongBao);

      const dangCo = await ResetPassword.findOne({ account: account._id }).exec();
      if (dangCo && dangCo.otpSentAt > new Date(Date.now() - RESEND_MS)) {
         return res.status(429).json({ message: "Vui lòng đợi ít giây trước khi gửi lại mã OTP." });
      }

      // Giới hạn số mã OTP mỗi ngày để tránh bị phá tốn tiền SMS
      const vuotGioiHan = await kiemTraGioiHanOTP(account.phoneNumber);
      if (vuotGioiHan) return res.status(429).json({ message: vuotGioiHan });

      const otp = taoOTP();
      await ResetPassword.findOneAndUpdate(
         { account: account._id },
         {
            account: account._id,
            otp: await bcrypt.hash(otp, 10),
            otpAttempts: 0,
            otpSentAt: new Date(),
            expiresAt: new Date(Date.now() + OTP_TTL_MS)
         },
         { upsert: true, setDefaultsOnInsert: true }
      );

      await sendSMS(account.phoneNumber, `Ma OTP dat lai mat khau THADS cua ban la ${otp}. Ma co hieu luc 5 phut. Khong chia se ma nay cho bat ky ai.`);

      return res.status(200).json(thongBao);
   } catch (error) {
      return res.status(500).json({ message: error.message });
   }
};

/* ================== Quên mật khẩu bước 2: xác nhận OTP và đặt mật khẩu mới ================== */
const quenMatKhauDatLai = async (req, res) => {
   const userName = String(req.body.userName || "").trim();
   const otp = String(req.body.otp || "").trim();
   const newPassword = String(req.body.newPassword || "");
   if (!userName || !otp) return res.status(400).json({ message: "Vui lòng nhập mã OTP." });

   const loi = kiemTraMatKhau(newPassword);
   if (loi) return res.status(400).json({ message: loi });

   const khongHopLe = { message: "Mã OTP không đúng hoặc đã hết hạn." };

   try {
      const account = await Account.findOne({ userName }).exec();
      const reset = account ? await ResetPassword.findOne({ account: account._id }).exec() : null;
      if (!reset) return res.status(401).json(khongHopLe);

      if (reset.expiresAt < new Date()) {
         await reset.deleteOne();
         return res.status(401).json({ message: "Mã OTP đã hết hạn. Vui lòng gửi lại mã." });
      }
      if (reset.otpAttempts >= MAX_ATTEMPTS) {
         await reset.deleteOne();
         return res.status(429).json({ message: "Nhập sai quá nhiều lần. Vui lòng gửi lại mã mới." });
      }
      if (!(await bcrypt.compare(otp, reset.otp))) {
         reset.otpAttempts += 1;
         await reset.save();
         return res.status(401).json({ message: `Mã OTP không đúng (còn ${MAX_ATTEMPTS - reset.otpAttempts} lần thử).` });
      }

      account.password = await bcrypt.hash(newPassword, 10);
      account.mustChangePassword = false;
      account.refreshToken = null;          // đăng xuất mọi phiên đang mở bằng mật khẩu cũ
      await account.save();
      await reset.deleteOne();
      await OTP.deleteMany({ account: account._id });

      await sendSMS(account.phoneNumber, "Mat khau tai khoan THADS cua ban vua duoc dat lai. Neu khong phai ban thuc hien, vui long lien he can bo ngay.").catch(() => false);

      return res.status(200).json({ message: "Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới." });
   } catch (error) {
      return res.status(500).json({ message: error.message });
   }
};

/* ================== Đổi mật khẩu khi đang đăng nhập ================== */
// Xác định người dùng qua cookie jwt (refresh token) giống middleware requireAdmin
const doiMatKhau = async (req, res) => {
   const currentPassword = String(req.body.currentPassword || "");
   const newPassword = String(req.body.newPassword || "");

   const token = req.cookies?.jwt;
   const hetPhien = { message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." };
   if (!token) return res.status(401).json(hetPhien);

   try {
      let decoded;
      try {
         decoded = jwt.verify(token, process.env.REFRESH_TOKEN);
      } catch (err) {
         return res.status(401).json(hetPhien);
      }

      const account = await Account.findOne({ refreshToken: token }).exec();
      if (!account || account.userName !== decoded.userName) return res.status(401).json(hetPhien);

      if (!currentPassword) return res.status(400).json({ message: "Vui lòng nhập mật khẩu hiện tại." });
      if (!(await bcrypt.compare(currentPassword, account.password))) {
         return res.status(400).json({ message: "Mật khẩu hiện tại không đúng." });
      }

      const loi = kiemTraMatKhau(newPassword);
      if (loi) return res.status(400).json({ message: loi });
      if (newPassword === currentPassword) return res.status(400).json({ message: "Mật khẩu mới phải khác mật khẩu hiện tại." });

      account.password = await bcrypt.hash(newPassword, 10);
      account.mustChangePassword = false;
      await account.save();

      // Cấp refresh token mới cho phiên đang dùng: token cũ (ở máy khác nếu có) không dùng được nữa
      const refreshToken = jwt.sign({ "userName": account.userName }, process.env.REFRESH_TOKEN, { expiresIn: "1d" });
      await Account.updateOne({ _id: account._id }, { refreshToken });
      res.cookie("jwt", refreshToken, { httpOnly: true, sameSite: "None", secure: true, maxAge: 24 * 60 * 60 * 1000 });

      await sendSMS(account.phoneNumber, "Mat khau tai khoan THADS cua ban vua duoc thay doi. Neu khong phai ban thuc hien, vui long lien he can bo ngay.").catch(() => false);

      return res.status(200).json({ message: "Đổi mật khẩu thành công!" });
   } catch (error) {
      return res.status(500).json({ message: error.message });
   }
};

module.exports = {
   handleSignIn,
   verifyOTP,
   doiMatKhau,
   doiMatKhauLanDau,
   quenMatKhauGuiOTP,
   quenMatKhauDatLai
};

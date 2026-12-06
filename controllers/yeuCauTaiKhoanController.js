const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const Account = require(path.join(__dirname, "..", "models", "Account"));
const YeuCauTaiKhoan = require(path.join(__dirname, "..", "models", "YeuCauTaiKhoan"));
const { sendSMS } = require(path.join(__dirname, "..", "configs", "sms"));

const USERNAME_REGEX = /^[A-Za-z0-9_.]{4,30}$/;
const MIN_PASSWORD = 6;
// Bỏ các ký tự dễ nhầm (0/O, 1/l/I) vì người dân sẽ gõ lại từ tin nhắn
const PASSWORD_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

const taoMatKhau = (length = 8) =>
   Array.from({ length }, () => PASSWORD_CHARS[crypto.randomInt(PASSWORD_CHARS.length)]).join("");

/* ================== Danh sách yêu cầu (admin) ================== */
// ?trangthai=cho_duyet | da_cap | tu_choi | tat_ca  (mặc định: cho_duyet)
const getYeuCau = async (req, res) => {
   try {
      const trangthai = String(req.query.trangthai || "cho_duyet");
      const filter = trangthai === "tat_ca"
         ? { trangthai: { $ne: "cho_xac_thuc" } }     // yêu cầu chưa xác thực OTP thì admin không cần thấy
         : { trangthai };

      const yeuCau = await YeuCauTaiKhoan.find(filter)
         .select("-otp -otpAttempts -otpSentAt -expiresAt")
         .populate("account", "userName")
         .sort({ createdAt: -1 })
         .lean();

      const soChoDuyet = await YeuCauTaiKhoan.countDocuments({ trangthai: "cho_duyet" });
      return res.status(200).json({ yeuCau, soChoDuyet });
   } catch (error) {
      return res.status(500).json({ message: error.message });
   }
};

/* ================== Duyệt: tạo tài khoản và gửi SMS cho người dân ================== */
const duyetYeuCau = async (req, res) => {
   const userName = String(req.body.userName || "").trim();
   let password = String(req.body.password || "");

   if (!USERNAME_REGEX.test(userName)) {
      return res.status(400).json({ message: "Tên đăng nhập gồm 4-30 ký tự: chữ, số, dấu _ hoặc dấu chấm." });
   }
   if (!password) password = taoMatKhau();          // admin để trống thì hệ thống tự sinh
   if (password.length < MIN_PASSWORD) {
      return res.status(400).json({ message: `Mật khẩu phải có ít nhất ${MIN_PASSWORD} ký tự.` });
   }

   try {
      const yeuCau = await YeuCauTaiKhoan.findById(req.params.id).exec();
      if (!yeuCau) return res.status(404).json({ message: "Không tìm thấy yêu cầu." });
      if (yeuCau.trangthai !== "cho_duyet") return res.status(409).json({ message: "Yêu cầu này đã được xử lý." });

      if (await Account.exists({ userName })) return res.status(409).json({ message: "Tên đăng nhập đã tồn tại, vui lòng chọn tên khác." });
      if (await Account.exists({ phoneNumber: yeuCau.phoneNumber })) return res.status(409).json({ message: "Số điện thoại này đã có tài khoản." });
      if (await Account.exists({ cccd: yeuCau.cccd })) return res.status(409).json({ message: "CCCD này đã được cấp tài khoản." });

      // Khóa yêu cầu trước khi tạo tài khoản để hai admin bấm cùng lúc không tạo hai tài khoản
      const khoa = await YeuCauTaiKhoan.findOneAndUpdate(
         { _id: yeuCau._id, trangthai: "cho_duyet" },
         { trangthai: "da_cap", nguoixuly: req.adminId || null, xulyLuc: new Date() },
         { returnDocument: "after" }
      );
      if (!khoa) return res.status(409).json({ message: "Yêu cầu này đã được xử lý." });

      let account;
      try {
         account = await Account.create({
            userName,
            phoneNumber: yeuCau.phoneNumber,
            password: await bcrypt.hash(password, 10),
            fullname: yeuCau.fullname,
            cccd: yeuCau.cccd,
            diachi: yeuCau.diachi,
            ngaysinh: yeuCau.ngaysinh,
            role: 0,                                    // tài khoản cấp theo yêu cầu luôn là người dân
            mustChangePassword: true                    // mật khẩu gửi qua SMS: bắt đổi ở lần đăng nhập đầu
         });
      } catch (err) {
         // Tạo lỗi (ví dụ trùng khóa) thì trả yêu cầu về trạng thái chờ duyệt
         await YeuCauTaiKhoan.updateOne({ _id: yeuCau._id }, { trangthai: "cho_duyet", nguoixuly: null, xulyLuc: null });
         if (err.code === 11000) return res.status(409).json({ message: "Tên đăng nhập hoặc số điện thoại đã tồn tại." });
         throw err;
      }

      await YeuCauTaiKhoan.updateOne({ _id: yeuCau._id }, { account: account._id });

      const daGuiSMS = await sendSMS(
         yeuCau.phoneNumber,
         `Tai khoan THADS cua ban da duoc cap. Ten dang nhap: ${userName} - Mat khau: ${password}. Ban se duoc yeu cau doi mat khau o lan dang nhap dau tien.`
      ).catch(() => false);

      return res.status(201).json({
         message: daGuiSMS
            ? `Đã cấp tài khoản và gửi SMS tới ${yeuCau.phoneNumber}.`
            : `Đã cấp tài khoản nhưng gửi SMS thất bại. Vui lòng báo cho người dân qua số ${yeuCau.phoneNumber}.`,
         // Trả lại để admin xem / báo thủ công nếu cần (chỉ hiện một lần)
         userName,
         password,
         phoneNumber: yeuCau.phoneNumber
      });
   } catch (error) {
      if (error.name === "CastError") return res.status(400).json({ message: "Mã yêu cầu không hợp lệ." });
      return res.status(500).json({ message: error.message });
   }
};

/* ================== Từ chối: báo lý do cho người dân qua SMS ================== */
const tuChoiYeuCau = async (req, res) => {
   const lydo = String(req.body.lydo || "").trim();
   if (!lydo) return res.status(400).json({ message: "Vui lòng nhập lý do từ chối." });

   try {
      const yeuCau = await YeuCauTaiKhoan.findOneAndUpdate(
         { _id: req.params.id, trangthai: "cho_duyet" },
         { trangthai: "tu_choi", lydo, nguoixuly: req.adminId || null, xulyLuc: new Date() },
         { returnDocument: "after" }
      );
      if (!yeuCau) return res.status(404).json({ message: "Không tìm thấy yêu cầu đang chờ duyệt." });

      await sendSMS(
         yeuCau.phoneNumber,
         `Yeu cau cap tai khoan THADS cua ban chua duoc chap thuan. Ly do: ${lydo}`
      ).catch(() => false);

      return res.status(200).json({ message: "Đã từ chối yêu cầu và gửi SMS thông báo cho người dân." });
   } catch (error) {
      if (error.name === "CastError") return res.status(400).json({ message: "Mã yêu cầu không hợp lệ." });
      return res.status(500).json({ message: error.message });
   }
};

module.exports = { getYeuCau, duyetYeuCau, tuChoiYeuCau };

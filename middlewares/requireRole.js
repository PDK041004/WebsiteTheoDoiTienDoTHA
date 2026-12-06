const path = require("path");
const jwt = require("jsonwebtoken");
const Account = require(path.join(__dirname, "..", "models", "Account"));

// 0: người dân, 1: chấp hành viên, 2: công chức, 3: quản trị
const ROLES = { NGUOI_DAN: 0, CHAP_HANH_VIEN: 1, CONG_CHUC: 2, ADMIN: 3 };

// Trang chính của từng vai trò (đăng nhập sai vai trò thì đưa về đúng trang của mình)
const TRANG_CHINH = { 0: "/ban-an", 1: "/thi-hanh-an", 2: "/congchuc.html", 3: "/tai-khoan" };

/* Lấy tài khoản đang đăng nhập từ cookie jwt (refresh token).
   Token phải đúng chữ ký, còn hạn và đang được lưu ở tài khoản (đăng xuất là mất hiệu lực). */
const layTaiKhoan = async (req) => {
   const token = req.cookies?.jwt;
   if (!token) return null;
   try {
      const decoded = jwt.verify(token, process.env.REFRESH_TOKEN);
      const account = await Account.findOne({ refreshToken: token })
         .select("_id userName fullname role phongban")
         .lean();
      if (!account || account.userName !== decoded.userName) return null;
      return account;
   } catch (err) {
      return null;
   }
};

/* Dùng cho API: chưa đăng nhập -> 401, sai vai trò -> 403 (trả JSON).
   Gắn req.account để controller biết ai đang thao tác, KHÔNG tin accountId/officerId trình duyệt gửi lên. */
const requireRole = (...roles) => async (req, res, next) => {
   try {
      const account = await layTaiKhoan(req);
      if (!account) {
         return res.status(401).json({ code: 401, message: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại." });
      }
      if (roles.length && !roles.includes(account.role)) {
         return res.status(403).json({ code: 403, message: "Bạn không có quyền thực hiện chức năng này." });
      }
      req.account = account;
      return next();
   } catch (error) {
      return res.status(500).json({ code: 500, message: error.message });
   }
};

/* Dùng cho trang HTML: chưa đăng nhập -> về trang chủ, sai vai trò -> về trang của vai trò đó */
const requirePage = (...roles) => async (req, res, next) => {
   try {
      const account = await layTaiKhoan(req);
      if (!account) return res.redirect("/trang-chu");
      if (roles.length && !roles.includes(account.role)) {
         return res.redirect(TRANG_CHINH[account.role] || "/trang-chu");
      }
      req.account = account;
      return next();
   } catch (error) {
      return res.redirect("/trang-chu");
   }
};

module.exports = { ROLES, requireRole, requirePage, layTaiKhoan };

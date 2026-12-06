const path = require("path");
const HoSo = require(path.join(__dirname, "..", "models", "HoSo"));

/* Chạy sau requireRole. Cán bộ (chấp hành viên, công chức, admin) mở được mọi file bản án;
   người dân chỉ mở được file nằm trong hồ sơ do chính mình gửi. */
const uploadsGuard = async (req, res, next) => {
   if (req.account.role !== 0) return next();

   try {
      const filename = path.basename(decodeURIComponent(req.path));
      const cuaMinh = await HoSo.exists({
         nguoigui: req.account._id,
         $or: [{ "files.filename": filename }, { "tailieu.filename": filename }]
      });
      if (cuaMinh) return next();
      return res.status(403).json({ code: 403, message: "Bạn không có quyền xem file này." });
   } catch (error) {
      return res.status(400).json({ code: 400, message: "Đường dẫn file không hợp lệ." });
   }
};

module.exports = uploadsGuard;

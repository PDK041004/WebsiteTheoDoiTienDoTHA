const path = require("path");
const PhieuThu = require(path.join(__dirname, "..", "models", "PhieuThu"));
// Đăng ký model để populate hồ sơ và chấp hành viên
require(path.join(__dirname, "..", "models", "HoSo"));
require(path.join(__dirname, "..", "models", "Account"));

// Admin chỉ xem doanh thu. Phiếu thu do công chức lập (collection phieuthus),
// nên báo cáo ở đây đọc cùng dữ liệu với mục Doanh thu của công chức.

// "YYYY-MM-DD" -> Date (giờ địa phương); null nếu sai định dạng hoặc ngày không có thật
const parseNgay = (value) => {
   const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
   if (!m) return null;
   const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
   const date = new Date(y, mo - 1, d);
   if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
   return date;
};

const dinhDang = (date) => {
   const mm = String(date.getMonth() + 1).padStart(2, "0");
   const dd = String(date.getDate()).padStart(2, "0");
   return `${date.getFullYear()}-${mm}-${dd}`;
};

/* ================== Báo cáo doanh thu theo khoảng ngày lập phiếu ================== */
// GET /doanh-thu/api?tu=YYYY-MM-DD&den=YYYY-MM-DD  (mặc định: từ đầu tháng đến hôm nay)
const getDoanhThu = async (req, res) => {
   const now = new Date();
   const homNay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
   const dauThang = new Date(now.getFullYear(), now.getMonth(), 1);

   const tuNgay = req.query.tu ? parseNgay(req.query.tu) : dauThang;
   const denNgay = req.query.den ? parseNgay(req.query.den) : homNay;

   if (!tuNgay || !denNgay) return res.status(400).json({ message: "Ngày không hợp lệ (định dạng YYYY-MM-DD)." });
   if (tuNgay > denNgay) return res.status(400).json({ message: "Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc." });

   const end = new Date(denNgay.getFullYear(), denNgay.getMonth(), denNgay.getDate() + 1);

   try {
      const list = await PhieuThu.find({ createdAt: { $gte: tuNgay, $lt: end } })
         .populate({
            path: "hoso",
            select: "mahoso tennguoi loaihoso assignedTo",
            populate: { path: "assignedTo", select: "userName fullname" }
         })
         .sort({ createdAt: -1 })
         .lean();

      // Đổi sang các trường trang doanhthu.html đang dùng
      const phieu = list.map(p => {
         const hs = p.hoso || {};
         const chv = hs.assignedTo;
         return {
            sophieu: p.sophieu,
            ngaylap: p.createdAt,
            mahoso: hs.mahoso || "",
            nguoithihanh: hs.tennguoi || p.nguoinop,
            loaihoso: p.loaihoso || hs.loaihoso || "",
            chaphanhvien: chv ? (chv.fullname || chv.userName) : "",
            nguoinop: p.nguoinop,
            nguoithu: p.tennguoilap || "",
            anphi: p.anphi || 0,
            // Phiếu lập theo cách cũ chỉ có phí thi hành án, hiển thị ở cột này để tổng khớp
            phithihanhan: p.tienthihanhan ?? p.phithihanhan ?? 0,
            thanhtien: PhieuThu.tongTien(p)
         };
      });

      const tong = phieu.reduce((t, p) => ({
         anphi: t.anphi + p.anphi,
         phithihanhan: t.phithihanhan + p.phithihanhan,
         thanhtien: t.thanhtien + p.thanhtien
      }), { anphi: 0, phithihanhan: 0, thanhtien: 0 });

      res.status(200).json({ tu: dinhDang(tuNgay), den: dinhDang(denNgay), soPhieu: phieu.length, tong, phieu });
   } catch (error) {
      res.status(500).json({ message: error.message });
   }
};

module.exports = { getDoanhThu };

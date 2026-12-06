const path = require("path");
const mongoose = require("mongoose");
const DanhMucHoSo = require(path.join(__dirname, "..", "models", "DanhMucHoSo"));
const HoSo = require(path.join(__dirname, "..", "models", "HoSo"));

const { DANH_MUC_MAC_DINH } = HoSo;
const invalidId = (res) => res.status(400).json({ code: 400, message: "Mã danh mục không hợp lệ" });

const readBody = (body) => ({
   ten: String(body.ten || "").trim(),
   mota: String(body.mota || "").trim()
});

const kiemTra = ({ ten, mota }) => {
   if (!ten) return "Vui lòng nhập tên danh mục";
   if (ten.length > 100) return "Tên danh mục tối đa 100 ký tự";
   if (ten === DANH_MUC_MAC_DINH) return `"${DANH_MUC_MAC_DINH}" là tên dành riêng, vui lòng chọn tên khác`;
   if (mota.length > 500) return "Mô tả tối đa 500 ký tự";
   return null;
};

/* ================== Danh sách danh mục kèm số hồ sơ ================== */
const getDanhMuc = async (req, res) => {
   try {
      const danhmuc = await DanhMucHoSo.find().sort({ ten: 1 }).lean();
      const dem = await HoSo.aggregate([{ $group: { _id: "$danhmuc", soluong: { $sum: 1 } } }]);
      const demMap = new Map(dem.map(d => [d._id || DANH_MUC_MAC_DINH, d.soluong]));

      res.status(200).json({
         danhmuc: danhmuc.map(dm => ({ ...dm, sohoso: demMap.get(dm.ten) || 0 })),
         chuaPhanLoai: demMap.get(DANH_MUC_MAC_DINH) || 0,
         macDinh: DANH_MUC_MAC_DINH
      });
   } catch (error) {
      res.status(500).json({ code: 500, message: error.message });
   }
};

/* ================== Thêm danh mục ================== */
const createDanhMuc = async (req, res) => {
   const data = readBody(req.body);
   const loi = kiemTra(data);
   if (loi) return res.status(400).json({ code: 400, message: loi });

   try {
      await DanhMucHoSo.create(data);
      res.status(201).json({ code: 201, message: `Đã thêm danh mục "${data.ten}"` });
   } catch (error) {
      if (error.code === 11000) return res.status(409).json({ code: 409, message: "Tên danh mục đã tồn tại" });
      res.status(500).json({ code: 500, message: error.message });
   }
};

/* ================== Sửa danh mục (đổi tên thì đổi theo ở các hồ sơ) ================== */
const updateDanhMuc = async (req, res) => {
   if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);
   const data = readBody(req.body);
   const loi = kiemTra(data);
   if (loi) return res.status(400).json({ code: 400, message: loi });

   try {
      const cu = await DanhMucHoSo.findById(req.params.id).lean();
      if (!cu) return res.status(404).json({ code: 404, message: "Không tìm thấy danh mục" });

      await DanhMucHoSo.updateOne({ _id: cu._id }, { $set: data });
      let soHoSo = 0;
      if (cu.ten !== data.ten) {
         const kq = await HoSo.updateMany({ danhmuc: cu.ten }, { $set: { danhmuc: data.ten } });
         soHoSo = kq.modifiedCount;
      }
      res.status(200).json({
         code: 200,
         message: `Đã cập nhật danh mục "${data.ten}"` + (soHoSo ? ` (đổi tên ở ${soHoSo} hồ sơ)` : "")
      });
   } catch (error) {
      if (error.code === 11000) return res.status(409).json({ code: 409, message: "Tên danh mục đã tồn tại" });
      res.status(500).json({ code: 500, message: error.message });
   }
};

/* ================== Xóa danh mục (không xóa được khi còn hồ sơ) ================== */
const deleteDanhMuc = async (req, res) => {
   if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);

   try {
      const dm = await DanhMucHoSo.findById(req.params.id).lean();
      if (!dm) return res.status(404).json({ code: 404, message: "Không tìm thấy danh mục" });

      const soHoSo = await HoSo.countDocuments({ danhmuc: dm.ten });
      if (soHoSo > 0) {
         return res.status(409).json({
            code: 409,
            message: `Danh mục "${dm.ten}" đang có ${soHoSo} hồ sơ. Hãy chuyển các hồ sơ sang danh mục khác trước khi xóa.`
         });
      }

      await DanhMucHoSo.deleteOne({ _id: dm._id });
      res.status(200).json({ code: 200, message: `Đã xóa danh mục "${dm.ten}"` });
   } catch (error) {
      res.status(500).json({ code: 500, message: error.message });
   }
};

/* ================== Tạo các danh mục mẫu còn thiếu ================== */
const createMau = async (req, res) => {
   try {
      let soMoi = 0;
      for (const mau of DanhMucHoSo.DANH_MUC_MAU) {
         const kq = await DanhMucHoSo.updateOne({ ten: mau.ten }, { $setOnInsert: mau }, { upsert: true });
         soMoi += kq.upsertedCount;
      }
      res.status(200).json({ code: 200, message: soMoi ? `Đã thêm ${soMoi} danh mục mẫu` : "Đã có đủ danh mục mẫu" });
   } catch (error) {
      res.status(500).json({ code: 500, message: error.message });
   }
};

module.exports = { getDanhMuc, createDanhMuc, updateDanhMuc, deleteDanhMuc, createMau };

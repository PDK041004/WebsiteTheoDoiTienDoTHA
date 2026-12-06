const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// Danh mục để công chức phân loại hồ sơ (vd: Thi hành án theo đơn, Thi hành án chủ động)
// Hồ sơ lưu tên danh mục ở trường HoSo.danhmuc
const danhMucHoSoSchema = new Schema({
   ten: {
      type: String,
      required: true,
      unique: true,
      trim: true
   },
   mota: {
      type: String,
      default: ""
   }
}, { timestamps: true });

// Danh mục mẫu để tạo nhanh
const DANH_MUC_MAU = [
   { ten: "Thi hành án theo đơn yêu cầu", mota: "Hồ sơ thi hành án do đương sự làm đơn yêu cầu" },
   { ten: "Thi hành án chủ động", mota: "Hồ sơ cơ quan thi hành án chủ động ra quyết định thi hành" }
];

const DanhMucHoSo = mongoose.model("DanhMucHoSo", danhMucHoSoSchema);
DanhMucHoSo.DANH_MUC_MAU = DANH_MUC_MAU;

module.exports = DanhMucHoSo;

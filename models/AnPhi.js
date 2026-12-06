const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// Bảng án phí: mỗi loại hồ sơ một mức án phí, công chức tự quản lý
const anPhiSchema = new Schema({
   loaihoso: {
      type: String,
      required: true,
      unique: true,
      trim: true
   },
   mucanphi: {
      type: Number,
      required: true,
      min: 0
   },
   ghichu: {
      type: String,
      default: ""
   }
}, { timestamps: true });

// Mức mẫu để tạo nhanh bảng án phí, cần đối chiếu lại với quy định hiện hành trước khi dùng
// Danh sách loại hồ sơ dùng chung với trang người dân / công chức
const LOAI_HO_SO = require("../views/js/loaihoso.js");

const MUC_MAU = {
   "Án tín dụng ngân hàng": 3000000,
   "Hôn nhân gia đình": 300000,
   "Vụ việc cạnh tranh": 3000000,
   "Biện pháp khẩn cấp tạm thời": 800000,
   "Hành chính": 300000,
   "Dân sự": 300000,
   "Hình sự": 200000,
   "Kinh doanh thương mại": 3000000,
   "Lao động": 300000,
   "Phá sản": 1500000,
   "Trọng tài thương mại": 3000000,
   "Dân sự trong hình sự về tham nhũng kinh tế": 300000,
   "Dân sự trong hình sự": 300000
};

const AN_PHI_MAU = LOAI_HO_SO.map(loaihoso => ({
   loaihoso,
   mucanphi: MUC_MAU[loaihoso] ?? 300000,
   ghichu: "Mức mẫu, cần đối chiếu quy định"
}));

const AnPhi = mongoose.model("AnPhi", anPhiSchema);
AnPhi.AN_PHI_MAU = AN_PHI_MAU;

module.exports = AnPhi;

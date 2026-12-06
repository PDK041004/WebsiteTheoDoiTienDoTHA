const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// Luồng trạng thái: Chờ xác nhận -> (Cần bổ sung -> Chờ xác nhận) -> Đã xác nhận -> Đã phân công
// -> Đang xử lý (chấp hành viên đã xác minh nhận hồ sơ) <-> Tạm dừng -> Hoàn thành
// Từ Đang xử lý trở đi, trạng thái do chấp hành viên đổi trong "Cập nhật hồ sơ"
const TRANG_THAI = {
   CHO_XAC_NHAN: "Chờ xác nhận",
   CAN_BO_SUNG: "Cần bổ sung",
   DA_XAC_NHAN: "Đã xác nhận",
   DA_PHAN_CONG: "Đã phân công",
   DANG_XU_LY: "Đang xử lý",
   TAM_DUNG: "Tạm dừng",
   HOAN_THANH: "Hoàn thành",
   // Người dân hủy đăng ký hoặc công chức hủy hồ sơ (chỉ khi chưa xác nhận)
   DA_HUY: "Đã hủy"
};

// Trạng thái còn được hủy: hồ sơ chưa được công chức xác nhận ("Chưa xử lý" là dữ liệu cũ)
const TRANG_THAI_DUOC_HUY = [TRANG_THAI.CHO_XAC_NHAN, TRANG_THAI.CAN_BO_SUNG, "Chưa xử lý"];

// Danh mục của hồ sơ chưa được công chức phân loại
const DANH_MUC_MAC_DINH = "Chưa phân loại";

// Căn cứ để chuyển sang giai đoạn Cưỡng chế (chọn ít nhất một)
const CAN_CU_CUONG_CHE = [
   "Hết thời hạn tự nguyện, người phải thi hành án có điều kiện nhưng không tự nguyện thi hành",
   "Người phải thi hành án có hành vi tẩu tán, hủy hoại tài sản",
   "Người phải thi hành án trốn tránh, cản trở việc thi hành án",
   "Cần thi hành ngay để ngăn chặn việc tẩu tán tài sản",
   "Căn cứ khác"
];

// Tiến độ thi hành án khi hồ sơ đang xử lý
const GIAI_DOAN = {
   KHOI_DONG: "Khởi động",
   TU_NGUYEN: "Tự nguyện",
   XAC_NHAN_DIEU_KIEN: "Xác nhận điều kiện",
   CUONG_CHE: "Cưỡng chế",
   KET_THUC: "Kết thúc"
};

// Giai đoạn được phép chuyển tới: đã tự nguyện thi hành thì Kết thúc luôn,
// không tự nguyện thì Xác nhận điều kiện -> Cưỡng chế -> Kết thúc
const GIAI_DOAN_TIEP_THEO = {
   [GIAI_DOAN.KHOI_DONG]: [GIAI_DOAN.TU_NGUYEN],
   [GIAI_DOAN.TU_NGUYEN]: [GIAI_DOAN.KET_THUC, GIAI_DOAN.XAC_NHAN_DIEU_KIEN],
   [GIAI_DOAN.XAC_NHAN_DIEU_KIEN]: [GIAI_DOAN.CUONG_CHE],
   [GIAI_DOAN.CUONG_CHE]: [GIAI_DOAN.KET_THUC],
   [GIAI_DOAN.KET_THUC]: []
};

const fileSchema = new Schema({
   filename: { type: String, required: true },
   originalname: { type: String, required: true },
   mimetype: { type: String, required: true },
   size: { type: Number, required: true },
   uploadedAt: { type: Date, default: Date.now }
}, { _id: false });

const lichSuSchema = new Schema({
   trangthai: { type: String, required: true },
   giaidoan: { type: String, default: null },
   ghichu: { type: String, default: "" },
   thoigian: { type: Date, default: Date.now }
}, { _id: false });

// Phản hồi của người dân và câu trả lời của chấp hành viên (có _id để trả lời đúng phản hồi)
const phanHoiSchema = new Schema({
   noidung: { type: String, required: true },
   // Chấp hành viên nhận phản hồi tại thời điểm gửi
   nguoinhan: { type: Schema.Types.ObjectId, ref: "Account", default: null },
   thoigian: { type: Date, default: Date.now },
   traloi: { type: String, default: "" },
   nguoitraloi: { type: Schema.Types.ObjectId, ref: "Account", default: null },
   traloiAt: { type: Date, default: null },
   // Người dân đã đọc câu trả lời chưa
   daxem: { type: Boolean, default: false }
});

const hoSoSchema = new Schema({
   // Công chức nhập tay khi xác nhận hồ sơ, trước đó để null
   mahoso: {
      type: String,
      default: null
   },
   tennguoi: {
      type: String,
      required: true
   },
   cccd: {
      type: String,
      default: ""
   },
   sdt: {
      type: String,
      default: ""
   },
   diachi: {
      type: String,
      default: ""
   },
   // Tài khoản người dân đã gửi hồ sơ
   nguoigui: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      default: null
   },
   noidung: {
      type: String,
      default: ""
   },
   loaihoso: {
      type: String,
      default: ""
   },
   danhmuc: {
      type: String,
      default: DANH_MUC_MAC_DINH
   },
   // Thông tin hủy hồ sơ (người dân hủy đăng ký / công chức hủy)
   huy: {
      nguoihuy: { type: Schema.Types.ObjectId, ref: "Account" },
      vaitro: { type: String },          // "Người dân" | "Công chức"
      lydo: { type: String },
      thoigian: { type: Date }
   },
   trangthai: {
      type: String,
      default: TRANG_THAI.CHO_XAC_NHAN
   },
   // File bản án người dân gửi kèm
   files: {
      type: [fileSchema],
      default: []
   },
   // Nội dung công chức yêu cầu người dân bổ sung
   phanhoi: {
      type: String,
      default: ""
   },
   lichsu: {
      type: [lichSuSchema],
      default: []
   },
   // Chấp hành viên được phân công (Account có role = 1)
   assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      default: null
   },
   assignedAt: {
      type: Date,
      default: null
   },
   // Giai đoạn thi hành án, có giá trị từ khi chấp hành viên nhận hồ sơ
   giaidoan: {
      type: String,
      default: null
   },
   // Điều kiện dẫn tới cưỡng chế, bắt buộc khi chuyển sang giai đoạn Cưỡng chế
   cuongche: {
      cancu: { type: [String], default: undefined },
      noidung: { type: String },
      thoigian: { type: Date }
   },
   // Nội dung xử lý và tài liệu chấp hành viên cập nhật (không ghi đè yêu cầu của người dân)
   noidungxuly: {
      type: String,
      default: ""
   },
   tailieu: {
      type: [fileSchema],
      default: []
   },
   // Phản hồi người dân gửi cho chấp hành viên phụ trách
   phanhoinguoidan: {
      type: [phanHoiSchema],
      default: []
   }
}, { timestamps: true });

// Mã hồ sơ không trùng, chỉ xét hồ sơ đã có mã (nhiều hồ sơ chờ xác nhận cùng chưa có mã)
hoSoSchema.index(
   { mahoso: 1 },
   { name: "mahoso_unique", unique: true, partialFilterExpression: { mahoso: { $type: "string" } } }
);

const MAHOSO_REGEX = /^[\p{L}\d/._-]{1,50}$/u;

const HoSo = mongoose.model("HoSo", hoSoSchema);
HoSo.MAHOSO_REGEX = MAHOSO_REGEX;
HoSo.TRANG_THAI = TRANG_THAI;
HoSo.TRANG_THAI_DUOC_HUY = TRANG_THAI_DUOC_HUY;
HoSo.DANH_MUC_MAC_DINH = DANH_MUC_MAC_DINH;
HoSo.CAN_CU_CUONG_CHE = CAN_CU_CUONG_CHE;
HoSo.GIAI_DOAN = GIAI_DOAN;
HoSo.GIAI_DOAN_TIEP_THEO = GIAI_DOAN_TIEP_THEO;

module.exports = HoSo;

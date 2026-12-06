// Đổi tên loại hồ sơ trong dữ liệu đã có (hồ sơ, bảng án phí, phiếu thu) cho khớp danh sách mới ở views/js/loaihoso.js
// Cách dùng:
//   node scripts/doi-ten-loai-ho-so.js              -> chỉ đếm, KHÔNG sửa gì
//   node scripts/doi-ten-loai-ho-so.js --xac-nhan   -> đổi tên thật
require("dotenv").config({ quiet: true });
const mongoose = require("mongoose");

// Tên cũ -> tên mới
const DOI_TEN = {
   "Trọng tải thương mại": "Trọng tài thương mại",
   "Tín dụng ngân hàng": "Án tín dụng ngân hàng"
};

const xacNhan = process.argv.includes("--xac-nhan");

const run = async () => {
   await mongoose.connect(process.env.MONGODB_URI, { dbName: "CSDL-THA" });
   const db = mongoose.connection.db;
   console.log(xacNhan ? "ĐANG ĐỔI TÊN..." : "Chạy thử (chưa sửa gì). Thêm --xac-nhan để đổi thật.");

   for (const [cu, moi] of Object.entries(DOI_TEN)) {
      console.log(`\n"${cu}" -> "${moi}"`);

      for (const name of ["hosos", "phieuthus"]) {
         const col = db.collection(name);
         const so = await col.countDocuments({ loaihoso: cu });
         if (xacNhan && so) await col.updateMany({ loaihoso: cu }, { $set: { loaihoso: moi } });
         console.log(`  ${name}: ${so} bản ghi`);
      }

      // Bảng án phí: loaihoso là duy nhất, nếu đã có dòng tên mới thì giữ dòng mới, bỏ dòng cũ
      const anphi = db.collection("anphis");
      const dongCu = await anphi.findOne({ loaihoso: cu });
      const dongMoi = await anphi.findOne({ loaihoso: moi });
      if (!dongCu) {
         console.log("  anphis: không có dòng tên cũ");
      } else if (dongMoi) {
         console.log(`  anphis: đã có dòng "${moi}", ${xacNhan ? "đã xóa" : "sẽ xóa"} dòng tên cũ (mức ${dongCu.mucanphi})`);
         if (xacNhan) await anphi.deleteOne({ _id: dongCu._id });
      } else {
         console.log(`  anphis: ${xacNhan ? "đã đổi" : "sẽ đổi"} tên dòng án phí (mức ${dongCu.mucanphi} giữ nguyên)`);
         if (xacNhan) await anphi.updateOne({ _id: dongCu._id }, { $set: { loaihoso: moi } });
      }
   }

   console.log("\nXong.");
   process.exit(0);
};

run().catch(err => {
   console.error("Lỗi:", err.message);
   process.exit(1);
});

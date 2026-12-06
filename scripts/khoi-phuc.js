// Khôi phục cơ sở dữ liệu từ file sao lưu admin tải ở trang Quản lý tài khoản.
// CẢNH BÁO: dữ liệu hiện tại của các collection có trong file sẽ bị XÓA và thay bằng dữ liệu trong file.
// Cách dùng: node scripts/khoi-phuc.js "<đường dẫn file saoluu-thads-....json>" --xac-nhan
require("dotenv").config({ quiet: true });
const fs = require("fs");
const mongoose = require("mongoose");
const { EJSON } = mongoose.mongo.BSON;

const [file, xacNhan] = process.argv.slice(2);

const run = async () => {
   if (!file || xacNhan !== "--xac-nhan") {
      console.log('Cách dùng: node scripts/khoi-phuc.js "<file sao lưu .json>" --xac-nhan');
      console.log("Lưu ý: dữ liệu hiện tại sẽ bị thay bằng dữ liệu trong file.");
      process.exit(1);
   }

   const banSaoLuu = EJSON.parse(fs.readFileSync(file, "utf8"), { relaxed: false });
   if (banSaoLuu.ungDung !== "THADS" || !banSaoLuu.duLieu) {
      console.log("File không phải bản sao lưu của hệ thống THADS.");
      process.exit(1);
   }

   await mongoose.connect(process.env.MONGODB_URI, { dbName: "CSDL-THA" });
   const db = mongoose.connection.db;
   console.log(`Khôi phục bản sao lưu lúc ${new Date(banSaoLuu.thoiGian).toLocaleString("vi-VN")} vào database "${db.databaseName}"`);

   for (const [name, docs] of Object.entries(banSaoLuu.duLieu)) {
      const col = db.collection(name);
      await col.deleteMany({});
      if (docs.length) await col.insertMany(docs);
      console.log(` - ${name}: ${docs.length} bản ghi`);
   }

   console.log("Khôi phục xong. Mọi người cần đăng nhập lại.");
   process.exit(0);
};

run().catch(err => {
   console.error("Lỗi:", err.message);
   process.exit(1);
});

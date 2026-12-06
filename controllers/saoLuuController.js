const mongoose = require("mongoose");
const { EJSON } = mongoose.mongo.BSON;

// Collection tạm thời (mã OTP), không cần sao lưu
const BO_QUA = ["otps", "resetpasswords"];

const dinhDangThoiGian = (d) => {
   const p = (n) => String(n).padStart(2, "0");
   return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};

/* ================== Admin tải bản sao lưu toàn bộ cơ sở dữ liệu ================== */
// File JSON dạng Extended JSON (giữ đúng kiểu ObjectId, Date) để khôi phục bằng scripts/khoi-phuc.js
const saoLuuDuLieu = async (req, res) => {
   try {
      const db = mongoose.connection.db;
      const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
         .map(c => c.name)
         .filter(name => !BO_QUA.includes(name) && !name.startsWith("system."))
         .sort();

      const duLieu = {};
      const thongKe = {};
      for (const name of collections) {
         let docs = await db.collection(name).find().toArray();
         // Phiên đăng nhập không cần sao lưu
         if (name === "accounts") docs = docs.map(({ refreshToken, ...rest }) => ({ ...rest, refreshToken: null }));
         duLieu[name] = docs;
         thongKe[name] = docs.length;
      }

      const now = new Date();
      const banSaoLuu = {
         ungDung: "THADS",
         database: db.databaseName,
         thoiGian: now,
         nguoiSaoLuu: req.account.userName,
         thongKe,
         duLieu
      };

      console.log(`Admin "${req.account.userName}" đã sao lưu dữ liệu:`, thongKe);

      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="saoluu-thads-${dinhDangThoiGian(now)}.json"`);
      return res.status(200).send(EJSON.stringify(banSaoLuu, { relaxed: false }));
   } catch (error) {
      return res.status(500).json({ message: error.message });
   }
};

module.exports = { saoLuuDuLieu };

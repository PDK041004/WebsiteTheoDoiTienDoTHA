// Gửi tin nhắn SMS tới người dân.
// Hiện CHƯA nối dịch vụ SMS thật nên chỉ in nội dung ra terminal.
// Khi có nhà cung cấp (eSMS, SpeedSMS, Viettel SMS Brandname...), chỉ cần thay phần thân hàm này,
// các nơi gọi sendSMS không phải sửa.
const sendSMS = async (phoneNumber, noidung) => {
   console.log(`[SMS -> ${phoneNumber}] ${noidung}`);
   return true;
};

module.exports = { sendSMS };

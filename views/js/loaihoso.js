/*
 * Danh sách loại bản án / loại hồ sơ, dùng chung cho cả trình duyệt và server.
 * - Trình duyệt: <script src="/js/loaihoso.js"></script>  -> biến toàn cục LOAI_HO_SO
 * - Server:      require("../views/js/loaihoso.js")         -> mảng LOAI_HO_SO
 * Đổi tên một loại đã có dữ liệu thì chạy thêm script đổi tên trong database
 * (xem scripts/doi-ten-loai-ho-so.js).
 */
(function (root) {
    const LOAI_HO_SO = [
        "Án tín dụng ngân hàng",
        "Hôn nhân gia đình",
        "Vụ việc cạnh tranh",
        "Biện pháp khẩn cấp tạm thời",
        "Hành chính",
        "Dân sự",
        "Hình sự",
        "Kinh doanh thương mại",
        "Lao động",
        "Phá sản",
        "Trọng tài thương mại",
        "Dân sự trong hình sự về tham nhũng kinh tế",
        "Dân sự trong hình sự"
    ];

    if (typeof module !== "undefined" && module.exports) module.exports = LOAI_HO_SO;
    else root.LOAI_HO_SO = LOAI_HO_SO;
})(this);

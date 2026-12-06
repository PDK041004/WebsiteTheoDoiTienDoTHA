/*
 * Dùng chung cho các trang sau khi đăng nhập. Nhúng trong <head>, trước các script khác:
 *     <script src="/js/phien.js"></script>
 * Khi server trả 401 (phiên đăng nhập hết hạn hoặc đã đăng xuất ở nơi khác)
 * thì báo một lần rồi đưa về trang chủ để đăng nhập lại.
 */
(function () {
    const fetchGoc = window.fetch.bind(window);
    let daBao = false;

    window.fetch = async function (input, init) {
        const res = await fetchGoc(input, init);
        const url = typeof input === "string" ? input : (input && input.url) || "";
        const cungServer = url.startsWith("/") || url.startsWith(location.origin);

        // Bỏ qua API đăng nhập / đổi mật khẩu: 401 ở đó là sai mật khẩu hoặc OTP, không phải hết phiên
        if (res.status === 401 && cungServer && !url.includes("/xac-thuc/") && !daBao) {
            daBao = true;
            localStorage.removeItem("account");
            alert("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            location = "/trang-chu";
        }
        // Đang chuyển về trang chủ: không trả kết quả để trang không báo thêm lỗi nào nữa
        if (daBao) return new Promise(() => {});
        return res;
    };
})();

/*
 * Hiệu ứng giao diện dùng chung (không đụng tới chức năng):
 * - Tô sáng mục đang chọn ở menu bên (.sidebar) và menu ngang (.tha-subnav)
 * - Hiện ngày hôm nay ở phần tử có id="thaNgay"
 * - Hiện tên người đang đăng nhập ở phần tử có id="thaTen" (lấy từ localStorage)
 */
(function () {
    function init() {
        // Menu bên: mục được bấm thì tô sáng (trừ Đăng xuất / Đổi mật khẩu)
        const links = document.querySelectorAll(".sidebar a");
        links.forEach(a => {
            const onclick = a.getAttribute("onclick") || "";
            if (!onclick.startsWith("showSection")) return;
            a.addEventListener("click", () => {
                links.forEach(x => x.classList.remove("active"));
                a.classList.add("active");
                // Tiêu đề trang (id="thaTieuDeMuc") đổi theo mục đang chọn, bỏ số đếm ở badge
                const tieuDe = document.getElementById("thaTieuDeMuc");
                if (tieuDe) tieuDe.textContent = [...a.childNodes]
                    .filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join("").trim();
            });
        });
        // Mặc định tô mục đầu tiên (mục hiện ra khi mở trang)
        const first = [...links].find(a => (a.getAttribute("onclick") || "").startsWith("showSection"));
        if (first && !document.querySelector(".sidebar a.active")) first.classList.add("active");

        // Menu ngang: tô mục trùng đường dẫn hiện tại
        document.querySelectorAll(".tha-subnav a[href]").forEach(a => {
            if (a.getAttribute("href") === location.pathname) a.classList.add("active");
        });

        // Tên người đang đăng nhập ở thanh tiêu đề (id="thaTen")
        const ten = document.getElementById("thaTen");
        if (ten && !ten.textContent) {
            try {
                const acc = JSON.parse(localStorage.getItem("account"));
                if (acc) ten.textContent = acc.fullname || acc.userName || "";
            } catch (e) {}
        }

        const ngay = document.getElementById("thaNgay");
        if (ngay) {
            ngay.textContent = new Date().toLocaleDateString("vi-VN", {
                weekday: "long", day: "2-digit", month: "2-digit", year: "numeric"
            });
        }
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();

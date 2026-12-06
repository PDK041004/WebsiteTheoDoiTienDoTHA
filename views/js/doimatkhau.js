/*
 * Nút + hộp "Đổi mật khẩu" dùng chung cho các trang sau khi đăng nhập.
 * Cách dùng: nhúng SAU bootstrap.bundle.min.js
 *     <script src="/js/doimatkhau.js"></script>
 * Script tự tìm nút/link Đăng xuất (onclick="logout()" hoặc "signOut()")
 * và chèn nút "Đổi mật khẩu" cùng kiểu ngay trước nó.
 */
(function () {
    const MODAL_ID = "doiMatKhauModal";

    const modalHTML = `
    <div class="modal fade" id="${MODAL_ID}" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header bg-danger text-white">
            <h5 class="modal-title">Đổi mật khẩu</h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div id="dmkMsg" class="alert py-2 small d-none"></div>
            <form id="dmkForm">
              <div class="mb-3">
                <label class="form-label">Mật khẩu hiện tại</label>
                <input type="password" id="dmkCurrent" class="form-control" autocomplete="current-password" required>
              </div>
              <div class="mb-3">
                <label class="form-label">Mật khẩu mới</label>
                <input type="password" id="dmkNew" class="form-control" autocomplete="new-password" required>
                <div class="form-text">Ít nhất 8 ký tự, có cả chữ và số.</div>
              </div>
              <div class="mb-3">
                <label class="form-label">Nhập lại mật khẩu mới</label>
                <input type="password" id="dmkNew2" class="form-control" autocomplete="new-password" required>
              </div>
              <div class="form-check mb-3">
                <input class="form-check-input" type="checkbox" id="dmkShow">
                <label class="form-check-label small" for="dmkShow">Hiện mật khẩu</label>
              </div>
              <button type="submit" id="dmkSubmit" class="btn btn-danger w-100">Lưu mật khẩu mới</button>
            </form>
          </div>
        </div>
      </div>
    </div>`;

    const el = id => document.getElementById(id);

    function showMsg(text, type) {
        const box = el("dmkMsg");
        box.className = `alert alert-${type || "danger"} py-2 small`;
        box.textContent = text;
    }

    // Kiểm tra giống server (configs/password.js)
    function checkPassword(cur, p, p2) {
        if (p.length < 8) return "Mật khẩu mới phải có ít nhất 8 ký tự.";
        if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return "Mật khẩu mới phải có cả chữ và số.";
        if (p === cur) return "Mật khẩu mới phải khác mật khẩu hiện tại.";
        if (p !== p2) return "Mật khẩu nhập lại không khớp.";
        return null;
    }

    function openModal(e) {
        if (e) e.preventDefault();
        el("dmkForm").reset();
        el("dmkMsg").className = "alert py-2 small d-none";
        ["dmkCurrent", "dmkNew", "dmkNew2"].forEach(id => el(id).type = "password");
        bootstrap.Modal.getOrCreateInstance(el(MODAL_ID)).show();
    }

    async function submit(e) {
        e.preventDefault();
        const cur = el("dmkCurrent").value;
        const p = el("dmkNew").value;
        const loi = checkPassword(cur, p, el("dmkNew2").value);
        if (loi) { showMsg(loi); return; }

        const btn = el("dmkSubmit");
        btn.disabled = true;
        try {
            const res = await fetch("/xac-thuc/doi-mat-khau", {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ currentPassword: cur, newPassword: p })
            });
            const obj = await res.json().catch(() => ({}));

            if (res.status === 401) {
                showMsg(obj.message || "Phiên đăng nhập đã hết hạn.");
                setTimeout(() => { location = "/trang-chu"; }, 1500);
                return;
            }
            if (!res.ok) { showMsg(obj.message || "Đổi mật khẩu thất bại."); return; }

            showMsg(obj.message, "success");
            el("dmkForm").reset();
            setTimeout(() => bootstrap.Modal.getOrCreateInstance(el(MODAL_ID)).hide(), 1200);
        } catch (err) {
            console.error(err);
            showMsg("Lỗi kết nối tới máy chủ.");
        } finally {
            btn.disabled = false;
        }
    }

    function init() {
        if (el(MODAL_ID)) return;   // đã khởi tạo rồi
        document.body.insertAdjacentHTML("beforeend", modalHTML);
        el("dmkForm").addEventListener("submit", submit);
        el("dmkShow").addEventListener("change", ev => {
            ["dmkCurrent", "dmkNew", "dmkNew2"].forEach(id => el(id).type = ev.target.checked ? "text" : "password");
        });

        // Chèn nút "Đổi mật khẩu" cùng kiểu với nút Đăng xuất
        const logoutBtn = document.querySelector('[onclick^="logout("], [onclick^="signOut("]');
        if (!logoutBtn) return;
        const btn = document.createElement(logoutBtn.tagName);
        btn.className = logoutBtn.className;
        if (logoutBtn.tagName === "A") btn.href = "#";
        if (logoutBtn.tagName === "BUTTON") btn.type = "button";
        // Nút trên thanh header nằm sát nhau: thêm khoảng cách
        const coGap = [...logoutBtn.parentElement.classList].some(c => c.startsWith("gap-"));
        if (logoutBtn.classList.contains("btn") && !coGap) btn.classList.add("me-2");
        btn.textContent = "Đổi mật khẩu";
        btn.style.cursor = "pointer";
        btn.addEventListener("click", openModal);
        logoutBtn.parentElement.insertBefore(btn, logoutBtn);
    }

    window.moDoiMatKhau = openModal;   // trang nào muốn gọi trực tiếp thì dùng
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();

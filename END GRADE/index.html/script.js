
/* =================================
   PADTHAI SHOP - MAIN SCRIPT
================================= */

// ตรวจสอบ Supabase
if (typeof db === "undefined") {
    throw new Error("ไม่พบ Supabase กรุณาตรวจสอบไฟล์ supabase.js");
}

const $ = (id) => document.getElementById(id);

// =================================
// ระบบเปลี่ยนหน้า
// =================================

function hideAllSections() {
    document.querySelectorAll(".page-section").forEach(page => {
        page.classList.remove("active");
    });

    document.querySelectorAll(".auth-section").forEach(page => {
        page.style.display = "none";
    });
}

function saveCurrentPage(page) {
    sessionStorage.setItem("lastPage", page);
}

function showSection(id, pageName) {
    hideAllSections();

    const section = $(id);
    if (!section) return;

    if (section.classList.contains("page-section")) {
        section.classList.add("active");
    } else {
        section.style.display = "flex";
    }

    if (pageName) saveCurrentPage(pageName);

    window.scrollTo(0, 0);
}

function openHome() {
    showSection("homePage", "home");
}

function openShop() {
    showSection("shopPage", "shop");
}

function openLogin() {
    showSection("login", "login");
}

function openRegister() {
    showSection("register", "register");
}

async function openProfile() {
    const { data } = await db.auth.getSession();

    if (!data.session) {
        openLogin();
        return;
    }

    showSection("profile", "profile");
    await updateProfile();
}

async function openWallet() {
    const { data } = await db.auth.getSession();

    if (!data.session) {
        openLogin();
        return;
    }

    showSection("topup", "topup");
    await loadWallet();
}

async function openAdmin() {
    const { data } = await db.auth.getUser();

    if (!data.user) {
        openLogin();
        return;
    }

    const { data: admin, error } = await db
        .from("admins")
        .select("user_id")
        .eq("user_id", data.user.id)
        .maybeSingle();

    if (error || !admin) {
        alert("คุณไม่มีสิทธิ์เข้าใช้งานแอดมิน");
        return;
    }

    showSection("adminDashboard", "admin");
}

// =================================
// เมนูตามสถานะ Login
// =================================

async function updateAccountMenu() {
    const { data } = await db.auth.getSession();
    const loggedIn = !!data.session;

    $("navLogin").style.display = loggedIn ? "none" : "inline-block";
    $("navRegister").style.display = loggedIn ? "none" : "inline-block";
    $("navProfile").style.display = loggedIn ? "inline-block" : "none";
}

// =================================
// สมัครสมาชิก
// =================================

$("registerForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = $("regUsername").value.trim();
    const email = $("regEmail").value.trim();
    const password = $("regPassword").value;
    const message = $("registerMessage");
    const button = $("registerBtn");

    button.disabled = true;
    button.textContent = "กำลังสมัครสมาชิก...";
    message.textContent = "";

    try {
        const { data, error } = await db.auth.signUp({
            email,
            password,
            options: {
                data: { username }
            }
        });

        if (error) throw error;

        this.reset();

        if (data.user && !data.session) {
            message.textContent =
                "สมัครสำเร็จ กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี";
        } else {
            message.textContent = "สมัครสมาชิกสำเร็จ!";
            openHome();
        }

    } catch (error) {
        message.textContent = "เกิดข้อผิดพลาด: " + error.message;
    } finally {
        button.disabled = false;
        button.textContent = "สมัครสมาชิก";
    }
});

// =================================
// เข้าสู่ระบบ
// =================================

$("loginForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;
    const message = $("loginMessage");
    const button = $("loginBtn");

    button.disabled = true;
    button.textContent = "กำลังเข้าสู่ระบบ...";
    message.textContent = "";

    try {
        const { error } = await db.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        this.reset();
        message.textContent = "เข้าสู่ระบบสำเร็จ!";
        await updateAccountMenu();
        await updateProfile();
        openHome();

    } catch (error) {
        message.textContent = "เข้าสู่ระบบไม่สำเร็จ: " + error.message;
    } finally {
        button.disabled = false;
        button.textContent = "เข้าสู่ระบบ";
    }
});

// =================================
// ข้อมูลบัญชีสมาชิก
// =================================

async function updateProfile() {
    const { data, error } = await db.auth.getUser();

    if (error || !data.user) return;

    const user = data.user;

    $("userEmail").textContent = user.email || "-";
    $("userName").textContent =
        user.user_metadata?.username || "สมาชิก";

    await loadWallet();

    const { data: admin, error: adminError } = await db
        .from("admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

    $("adminBtn").style.display =
        !adminError && admin ? "inline-block" : "none";
}

// =================================
// ออกจากระบบ
// =================================

$("logoutBtn").addEventListener("click", async function() {
    if (!confirm("ต้องการออกจากระบบใช่ไหม?")) return;

    const { error } = await db.auth.signOut();

    if (error) {
        alert("ออกจากระบบไม่สำเร็จ: " + error.message);
        return;
    }

    sessionStorage.removeItem("lastPage");

    hideAllSections();
    await updateAccountMenu();
    openLogin();
});

// =================================
// สถานะการเข้าสู่ระบบ
// =================================

db.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
        sessionStorage.removeItem("lastPage");
        hideAllSections();
        $("login").style.display = "flex";
    }

    updateAccountMenu();
});

// =================================
// ค้นหาสินค้า
// =================================

function searchProduct() {
    const searchInput = document.querySelector(".search input");

    if (!searchInput) {
        alert("ไม่พบช่องค้นหา");
        return;
    }

    const keyword = searchInput.value.trim();

    if (!keyword) {
        alert("กรุณากรอกชื่อสินค้าที่ต้องการค้นหา");
        return;
    }

    alert("กำลังค้นหาสินค้า: " + keyword);
}

function goToShop() {
    openShop();
}

// =================================
// ซื้อสินค้า
// =================================

async function buyProduct(name, price) {
    const products = {
        "Premium Setting": { code: "premium", price: 99 },
        "FPS Booster": { code: "fps", price: 149 },
        "VIP Package": { code: "vip", price: 299 }
    };

    const product = products[name];

    if (!product || product.price !== price) {
        alert("ไม่พบสินค้าหรือราคาไม่ถูกต้อง");
        return;
    }

    const { data: authData } = await db.auth.getUser();

    if (!authData.user) {
        alert("กรุณาเข้าสู่ระบบก่อนซื้อสินค้า");
        openLogin();
        return;
    }

    if (!confirm("ยืนยันการซื้อ " + name + "\nราคา " + price + " บาท?")) {
        return;
    }

    try {
        const { data, error } = await db.rpc("purchase_product", {
            p_product_code: product.code
        });

        if (error) throw error;

        alert("ซื้อสินค้า " + name + " สำเร็จ!");
        await loadWallet();

        console.log("Order ID:", data);

    } catch (error) {
        console.error("Purchase error:", error);
        alert("ซื้อสินค้าไม่สำเร็จ: " + error.message);
    }
}

// =================================
// กระเป๋าเงิน
// =================================

async function loadWallet() {
    const balanceElement = $("walletBalance");
    if (!balanceElement) return;

    const { data: authData, error: authError } =
        await db.auth.getUser();

    if (authError || !authData.user) {
        balanceElement.textContent = "0.00";
        return;
    }

    const { data, error } = await db
        .from("wallets")
        .select("balance")
        .eq("user_id", authData.user.id)
        .single();

    if (error) {
        console.error("Wallet error:", error.message);
        balanceElement.textContent = "โหลดไม่สำเร็จ";
        return;
    }

    balanceElement.textContent = Number(data.balance).toFixed(2);
}

function showTopup() {
    openWallet();
}

// =================================
// ส่งคำขอเติมเงิน
// =================================

$("sendTopupBtn").addEventListener("click", async function() {
    const amount = Number($("topupAmount").value);
    const file = $("paymentSlip").files[0];
    const message = $("topupMessage");
    const button = $("sendTopupBtn");

    if (!Number.isFinite(amount) || amount < 1) {
        message.textContent = "กรุณากรอกจำนวนเงินอย่างน้อย 1 บาท";
        return;
    }

    if (!file) {
        message.textContent = "กรุณาแนบสลิปการโอนเงิน";
        return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
        message.textContent = "กรุณาใช้ไฟล์ JPG, PNG หรือ WEBP";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        message.textContent = "ไฟล์ต้องมีขนาดไม่เกิน 5 MB";
        return;
    }

    button.disabled = true;
    message.textContent = "กำลังส่งคำขอ...";

    try {
        const { data: authData, error: authError } =
            await db.auth.getUser();

        if (authError || !authData.user) {
            throw new Error("กรุณาเข้าสู่ระบบก่อน");
        }

        const user = authData.user;
        const extension = file.type === "image/jpeg" ? "jpg" :
            file.type === "image/png" ? "png" : "webp";

        const filePath = user.id + "/" +
            crypto.randomUUID() + "." + extension;

        const { error: uploadError } = await db.storage
            .from("payment-slips")
            .upload(filePath, file, {
                contentType: file.type,
                upsert: false
            });

        if (uploadError) throw uploadError;

        const { error: insertError } = await db
            .from("topup_requests")
            .insert({
                user_id: user.id,
                amount,
                slip_url: filePath
            });

        if (insertError) throw insertError;

        message.textContent =
            "ส่งคำขอเติมเงินสำเร็จ กรุณารอแอดมินตรวจสอบ";

        $("topupAmount").value = "";
        $("paymentSlip").value = "";

    } catch (error) {
        console.error("Topup error:", error);
        message.textContent = "เกิดข้อผิดพลาด: " + error.message;
    } finally {
        button.disabled = false;
    }
});

// =================================
// ประวัติเติมเงินของสมาชิก
// =================================

async function loadTopupHistory() {
    const list = $("topupHistoryList");
    list.innerHTML = "<p>กำลังโหลดประวัติ...</p>";

    try {
        const { data: authData, error: authError } =
            await db.auth.getUser();

        if (authError || !authData.user) {
            throw new Error("กรุณาเข้าสู่ระบบก่อน");
        }

        const { data, error } = await db
            .from("topup_requests")
            .select("amount, status, created_at")
            .eq("user_id", authData.user.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!data.length) {
            list.innerHTML = "<p>ยังไม่มีประวัติการเติมเงิน</p>";
            return;
        }

        list.innerHTML = data.map(item => `
            <div class="topup-item">
                <p>จำนวนเงิน: ${Number(item.amount).toFixed(2)} บาท</p>
                <p>สถานะ: ${item.status}</p>
                <p>วันที่: ${new Date(item.created_at).toLocaleString("th-TH")}</p>
            </div><hr>
        `).join("");

    } catch (error) {
        list.innerHTML = "<p>โหลดประวัติไม่สำเร็จ: " + error.message + "</p>";
    }
}

$("loadHistoryBtn").addEventListener("click", loadTopupHistory);

// =================================
// ประวัติสั่งซื้อของสมาชิก
// =================================

async function loadOrders() {
    const list = $("ordersList");
    list.innerHTML = "<p>กำลังโหลดประวัติ...</p>";

    try {
        const { data: authData, error: authError } =
            await db.auth.getUser();

        if (authError || !authData.user) {
            throw new Error("กรุณาเข้าสู่ระบบก่อน");
        }

        const { data, error } = await db
            .from("orders")
            .select("product_name, amount, status, created_at")
            .eq("user_id", authData.user.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!data.length) {
            list.innerHTML = "<p>ยังไม่มีประวัติการสั่งซื้อ</p>";
            return;
        }

        list.innerHTML = data.map(item => `
            <div class="topup-item">
                <p>สินค้า: ${item.product_name}</p>
                <p>ราคา: ${Number(item.amount).toFixed(2)} บาท</p>
                <p>สถานะ: ${item.status}</p>
                <p>วันที่: ${new Date(item.created_at).toLocaleString("th-TH")}</p>
            </div><hr>
        `).join("");

    } catch (error) {
        list.innerHTML = "<p>โหลดประวัติไม่สำเร็จ: " + error.message + "</p>";
    }
}

$("loadOrdersBtn").addEventListener("click", loadOrders);

// =================================
// แอดมิน - ตรวจสอบคำขอเติมเงิน
// =================================

async function viewTopupSlip(id) {
    try {
        const { data: item, error } = await db
            .from("topup_requests")
            .select("slip_url")
            .eq("id", id)
            .single();

        if (error) throw error;
        if (!item.slip_url) throw new Error("ไม่พบไฟล์สลิป");

        const { data, error: urlError } = await db.storage
            .from("payment-slips")
            .createSignedUrl(item.slip_url, 60);

        if (urlError) throw urlError;

        window.open(data.signedUrl, "_blank");

    } catch (error) {
        alert("เปิดสลิปไม่สำเร็จ: " + error.message);
    }
}

async function loadTopups() {
    const list = $("adminTopupList");
    list.innerHTML = "<p>กำลังโหลดรายการ...</p>";

    try {
        const { data, error } = await db
            .from("topup_requests")
            .select("id, amount, status, created_at, slip_url")
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!data.length) {
            list.innerHTML = "<p>ยังไม่มีคำขอเติมเงิน</p>";
            return;
        }

        list.innerHTML = data.map(item => `
            <div class="topup-item">
                <p>จำนวนเงิน: ${item.amount} บาท</p>
                <p>สถานะ: ${item.status}</p>
                <p>วันที่: ${new Date(item.created_at).toLocaleString("th-TH")}</p>
                <button type="button" onclick="viewTopupSlip('${item.id}')">ดูสลิป</button>

                ${item.status === "pending" ? `
                    <button type="button" onclick="approveTopup('${item.id}')">อนุมัติ</button>
                    <button type="button" onclick="rejectTopup('${item.id}')">ปฏิเสธ</button>
                ` : ""}
            </div><hr>
        `).join("");

    } catch (error) {
        list.innerHTML = "<p>เกิดข้อผิดพลาด: " + error.message + "</p>";
    }
}

$("loadTopupsBtn").addEventListener("click", loadTopups);

async function approveTopup(id) {
    if (!confirm("ตรวจสอบยอดโอนจริงแล้ว ต้องการอนุมัติหรือไม่?")) return;

    try {
        const { error } = await db.rpc("approve_topup_request", {
            p_request_id: id
        });

        if (error) throw error;

        alert("อนุมัติสำเร็จ เพิ่มเงินเข้า Wallet แล้ว");
        await loadTopups();

    } catch (error) {
        alert("อนุมัติไม่สำเร็จ: " + error.message);
    }
}

async function rejectTopup(id) {
    if (!confirm("ต้องการปฏิเสธคำขอเติมเงินหรือไม่?")) return;

    try {
        const { error } = await db.rpc("reject_topup_request", {
            p_request_id: id
        });

        if (error) throw error;

        alert("ปฏิเสธคำขอเติมเงินเรียบร้อย");
        await loadTopups();

    } catch (error) {
        alert("ปฏิเสธไม่สำเร็จ: " + error.message);
    }
}

// =================================
// แอดมิน - คำสั่งซื้อ
// =================================

async function loadAdminOrders() {
    const list = $("adminOrdersList");
    list.innerHTML = "<p>กำลังโหลดรายการ...</p>";

    try {
        const { data: authData, error: authError } =
            await db.auth.getUser();

        if (authError || !authData.user) {
            throw new Error("กรุณาเข้าสู่ระบบ");
        }

        const { data: admin, error: adminError } = await db
            .from("admins")
            .select("user_id")
            .eq("user_id", authData.user.id)
            .maybeSingle();

        if (adminError) throw adminError;
        if (!admin) throw new Error("คุณไม่มีสิทธิ์แอดมิน");

        const { data, error } = await db
            .from("orders")
            .select("id, user_id, product_name, amount, status, created_at")
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!data.length) {
            list.innerHTML = "<p>ยังไม่มีรายการสั่งซื้อ</p>";
            return;
        }

        list.innerHTML = data.map(item => `
            <div class="topup-item">
                <p>สินค้า: ${item.product_name}</p>
                <p>รหัสลูกค้า: ${item.user_id}</p>
                <p>ราคา: ${Number(item.amount).toFixed(2)} บาท</p>
                <p>สถานะ: ${item.status}</p>
                <p>วันที่: ${new Date(item.created_at).toLocaleString("th-TH")}</p>

                ${item.status !== "completed" ? `
                    <button type="button" onclick="changeOrderStatus('${item.id}','processing')">กำลังดำเนินการ</button>
                    <button type="button" onclick="changeOrderStatus('${item.id}','completed')">สำเร็จ</button>
                ` : ""}
            </div><hr>
        `).join("");

    } catch (error) {
        list.innerHTML = "<p>เกิดข้อผิดพลาด: " + error.message + "</p>";
    }
}

$("loadOrdersAdminBtn").addEventListener("click", loadAdminOrders);

async function changeOrderStatus(orderId, status) {
    const statusNames = {
        processing: "กำลังดำเนินการ",
        completed: "สำเร็จ"
    };

    if (!statusNames[status]) {
        alert("สถานะไม่ถูกต้อง");
        return;
    }

    if (!confirm("ยืนยันเปลี่ยนสถานะเป็น " + statusNames[status] + "?")) return;

    try {
        const { error } = await db.rpc("update_order_status", {
            p_order_id: orderId,
            p_status: status
        });

        if (error) throw error;

        alert("เปลี่ยนสถานะเรียบร้อยแล้ว");
        await loadAdminOrders();

    } catch (error) {
        alert("เปลี่ยนสถานะไม่สำเร็จ: " + error.message);
    }
}

// =================================
// เปิดหน้าล่าสุดเมื่อรีเฟรช
// =================================

async function restoreLastPage() {
    const { data, error } = await db.auth.getSession();

    if (error) {
        console.error("Session error:", error.message);
        openLogin();
        return;
    }

    const loggedIn = !!data.session;

    await updateAccountMenu();

    if (!loggedIn) {
        sessionStorage.removeItem("lastPage");
        openLogin();
        return;
    }

    await updateProfile();

    const lastPage = sessionStorage.getItem("lastPage") || "home";

    switch (lastPage) {
        case "shop":
            openShop();
            break;
        case "profile":
            await openProfile();
            break;
        case "topup":
            await openWallet();
            break;
        case "admin":
            await openAdmin();
            break;
        default:
            openHome();
    }
}

// =================================
// เริ่มต้นเว็บไซต์
// =================================

document.addEventListener("DOMContentLoaded", restoreLastPage);

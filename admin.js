 
"use strict";

const supabaseClient = window.sotoorSupabase;
const $ = id => document.getElementById(id);

const STORAGE_BUCKET = "book-covers";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const state = {
  books: [],
  categories: [],
  orders: [],
  settings: null,
  selectedCoverFile: null,
  previewObjectUrl: null
};

const statusLabels = {
  pending: "قيد المراجعة",
  confirmed: "تم التأكيد",
  shipped: "تم الشحن",
  completed: "مكتمل",
  cancelled: "ملغي"
};

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showMessage(message, type = "error") {
  const element = $("adminMessage");
  if (!element) return;
  element.textContent = message;
  element.className = `admin-message ${type}`;
  element.hidden = false;
}

function showLoginMessage(message) {
  const element = $("loginMessage");
  if (!element) return;
  element.textContent = message;
  element.hidden = false;
}

function clearLoginMessage() {
  const element = $("loginMessage");
  if (!element) return;
  element.textContent = "";
  element.hidden = true;
}

function showLogin() {
  $("loginScreen").hidden = false;
  $("dashboardScreen").hidden = true;
}

function showDashboard() {
  $("loginScreen").hidden = true;
  $("dashboardScreen").hidden = false;
  switchPage("overview");
}

async function verifyOwner() {
  const { data, error } = await supabaseClient.rpc("is_store_admin");

  if (error) {
    console.error(error);
    return false;
  }

  return data === true;
}

async function checkSession() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error || !data.session) {
    showLogin();
    return;
  }

  if (!(await verifyOwner())) {
    await supabaseClient.auth.signOut();
    showLogin();
    showLoginMessage("هذا الحساب غير مصرح له بدخول لوحة الإدارة.");
    return;
  }

  showDashboard();
  await loadDashboard();
}

async function handleLogin(event) {
  event.preventDefault();
  clearLoginMessage();

  const email = $("adminEmail").value.trim();
  const password = $("adminPassword").value;

  if (!email || !password) {
    showLoginMessage("اكتب البريد الإلكتروني وكلمة المرور.");
    return;
  }

  const button = $("loginButton");
  button.disabled = true;
  button.textContent = "جارٍ تسجيل الدخول...";

  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    if (!(await verifyOwner())) {
      await supabaseClient.auth.signOut();
      throw new Error("هذا الحساب غير مسجل كمالك للمتجر.");
    }

    $("adminPassword").value = "";
    showDashboard();
    await loadDashboard();

  } catch (error) {
    console.error(error);
    showLoginMessage(error.message || "تعذر تسجيل الدخول.");
  } finally {
    button.disabled = false;
    button.textContent = "تسجيل الدخول";
  }
}

async function logout() {
  await supabaseClient.auth.signOut();
  showLogin();
  clearLoginMessage();
}

function switchPage(pageName) {
  document.querySelectorAll(".admin-page").forEach(page => {
    page.hidden = true;
    page.classList.remove("active");
  });

  const selectedPage = $(`page-${pageName}`);

  if (selectedPage) {
    selectedPage.hidden = false;
    selectedPage.classList.add("active");
  }

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === pageName);
  });

  const titles = {
    overview: "الرئيسية",
    books: "إدارة الكتب",
    categories: "التصنيفات",
    orders: "الطلبات",
    settings: "إعدادات المتجر"
  };

  $("pageTitle").textContent = titles[pageName] || "لوحة الإدارة";
}

async function loadDashboard() {
  try {
    await Promise.all([
      loadBooks(),
      loadCategories(),
      loadOrders(),
      loadSettings()
    ]);

    updateStatistics();

  } catch (error) {
    console.error("Dashboard loading error:", error);
    showMessage("حدث خطأ أثناء تحميل بيانات لوحة الإدارة: " + error.message);
  }
}

async function loadBooks() {
  const { data, error } = await supabaseClient
    .from("books")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;

  state.books = data || [];
  renderBooksTable();
}

async function loadCategories() {
  const { data, error } = await supabaseClient
    .from("categories")
    .select("*")
    .order("name");

  if (error) throw error;

  state.categories = data || [];
  renderCategories();
  fillBookCategories();
}

async function loadOrders() {
  const { data, error } = await supabaseClient
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;

  state.orders = data || [];
  renderOrders();
}

async function loadSettings() {
  const { data, error } = await supabaseClient
    .from("store_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error) throw error;

  state.settings = data;

  if (!data) return;

  $("settingStoreName").value = data.store_name || "";
  $("settingWhatsapp").value = data.whatsapp_number || "";
  $("settingVodafone").value = data.vodafone_cash || "";
  $("settingFacebook").value = data.facebook_url || "";
  $("settingChannel").value = data.whatsapp_channel || "";
}

function updateStatistics() {
  $("totalBooks").textContent = state.books.length;

  $("availableBooks").textContent =
    state.books.filter(book => book.available === true).length;

  $("totalOrders").textContent = state.orders.length;
}

function renderBooksTable() {
  const container = $("booksTableContainer");

  if (!state.books.length) {
    container.innerHTML = "<p>لا توجد كتب مضافة حتى الآن.</p>";
    return;
  }

  container.innerHTML = `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>الكتاب</th>
            <th>السعر</th>
            <th>الحالة</th>
            <th>التحكم</th>
          </tr>
        </thead>
        <tbody>
          ${state.books.map(book => `
            <tr>
              <td>${escapeHTML(book.title)}</td>
              <td>${escapeHTML(book.price)} ج.م</td>
              <td>${book.available ? "متوفر" : "غير متوفر"}</td>
              <td>
                <button type="button" class="edit-button"
                  data-edit-book="${escapeHTML(book.id)}">تعديل</button>

                <button type="button" class="delete-button"
                  data-delete-book="${escapeHTML(book.id)}">حذف</button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function fillBookCategories() {
  const select = $("bookCategory");
  const currentValue = select.value;

  select.innerHTML = `
    <option value="">بدون تصنيف</option>

    ${state.categories.map(category => `
      <option value="${escapeHTML(category.id)}">
        ${escapeHTML(category.name)}
      </option>
    `).join("")}
  `;

  if (state.categories.some(c => String(c.id) === currentValue)) {
    select.value = currentValue;
  }
}

function renderCategories() {
  const container = $("categoriesListAdmin");

  if (!state.categories.length) {
    container.innerHTML = "<p>لا توجد تصنيفات حتى الآن.</p>";
    return;
  }

  container.innerHTML = state.categories.map(category => `
    <div class="category-admin-item">
      <span>${escapeHTML(category.name)}</span>

      <button type="button" class="delete-button"
        data-delete-category="${escapeHTML(category.id)}">حذف</button>
    </div>
  `).join("");
}

function renderOrders() {
  const container = $("ordersContainer");

  if (!state.orders.length) {
    container.innerHTML = "<p>لا توجد طلبات حتى الآن.</p>";
    return;
  }

  container.innerHTML = state.orders.map(order => {
    const status = order.status || "pending";

    return `
      <div class="order-card">
        <h3>طلب رقم: ${escapeHTML(order.id)}</h3>
        <p>العميل: ${escapeHTML(order.customer_name)}</p>
        <p>الهاتف: ${escapeHTML(order.customer_phone)}</p>
        <p>العنوان: ${escapeHTML(order.customer_address)}</p>
        <p>الكتاب: ${escapeHTML(order.book_title)}</p>
        <p>الكمية: ${escapeHTML(order.quantity)}</p>
        <p>الإجمالي: ${escapeHTML(order.total_price)} ج.م</p>
        <p>طريقة الدفع: ${escapeHTML(order.payment_method)}</p>

        <label>حالة الطلب</label>

        <select data-order-status="${escapeHTML(order.id)}">
          ${Object.entries(statusLabels).map(([value, label]) => `
            <option value="${value}" ${status === value ? "selected" : ""}>
              ${label}
            </option>
          `).join("")}

          ${!statusLabels[status] ? `
            <option value="${escapeHTML(status)}" selected>
              ${escapeHTML(status)}
            </option>
          ` : ""}
        </select>

        ${order.payment_proof ? `
          <p>
            <a href="${escapeHTML(order.payment_proof)}"
              target="_blank" rel="noopener noreferrer">
              عرض إثبات الدفع
            </a>
          </p>
        ` : ""}
      </div>
    `;
  }).join("");
}

/* ==================================
   اختيار ومعاينة صور أغلفة الكتب
================================== */

function clearCoverPreview() {
  if (state.previewObjectUrl) {
    URL.revokeObjectURL(state.previewObjectUrl);
    state.previewObjectUrl = null;
  }

  const preview = $("bookCoverPreview");
  const container = $("bookCoverPreviewContainer");
  const status = $("bookCoverStatus");

  if (preview) preview.removeAttribute("src");
  if (container) container.hidden = true;
  if (status) status.textContent = "لم يتم اختيار صورة بعد";

  state.selectedCoverFile = null;

  if ($("bookCoverFile")) {
    $("bookCoverFile").value = "";
  }
}

function displayCoverPreview(imageUrl, message = "صورة الغلاف الحالية") {
  const preview = $("bookCoverPreview");
  const container = $("bookCoverPreviewContainer");
  const status = $("bookCoverStatus");

  if (!imageUrl || !preview || !container) return;

  preview.src = imageUrl;
  container.hidden = false;

  if (status) {
    status.textContent = message;
  }
}

function handleCoverSelection(event) {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showMessage("من فضلك اختر ملف صورة صالحًا.");
    event.target.value = "";
    return;
  }

  if (file.size > MAX_IMAGE_SIZE) {
    showMessage("حجم الصورة كبير. الحد الأقصى المسموح به 5 ميجابايت.");
    event.target.value = "";
    return;
  }

  clearCoverPreview();

  state.selectedCoverFile = file;
  state.previewObjectUrl = URL.createObjectURL(file);

  displayCoverPreview(
    state.previewObjectUrl,
    "تم اختيار الصورة، وستُرفع عند حفظ الكتاب."
  );
}

/* ==================================
   رفع الصورة إلى Supabase Storage
================================== */

async function uploadBookCover(file) {
  const safeName = file.name
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-");

  const uniqueName =
    Date.now() + "-" +
    Math.random().toString(36).slice(2, 10) + "-" +
    safeName;

  const filePath = `covers/${uniqueName}`;

  const { data, error } = await supabaseClient
    .storage
    .from(STORAGE_BUCKET)
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (error) {
    throw error;
  }

  const { data: publicData } = supabaseClient
    .storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(data.path);

  if (!publicData?.publicUrl) {
    throw new Error("تم رفع الصورة لكن تعذر الحصول على رابطها.");
  }

  return publicData.publicUrl;
}

/* ==================================
   نموذج إضافة وتعديل الكتب
================================== */

function resetBookForm() {
  $("bookForm").reset();

  $("bookId").value = "";
  $("bookCover").value = "";
  $("bookFormTitle").textContent = "إضافة كتاب جديد";
  $("bookForm").hidden = true;

  clearCoverPreview();
}

function openBookForm(book = null) {
  resetBookForm();

  $("bookForm").hidden = false;

  if (!book) return;

  $("bookFormTitle").textContent = "تعديل الكتاب";
  $("bookId").value = book.id;
  $("bookTitle").value = book.title || "";
  $("bookAuthor").value = book.author || "";
  $("bookDescription").value = book.description || "";
  $("bookPrice").value = book.price ?? "";
  $("bookCover").value = book.cover_url || "";
  $("bookAvailable").checked = book.available === true;
  $("bookCategory").value = book.category_id || "";

  if (book.cover_url) {
    displayCoverPreview(book.cover_url);
  }
}

async function saveBook(event) {
  event.preventDefault();

  const id = $("bookId").value;

  const book = {
    title: $("bookTitle").value.trim(),
    author: $("bookAuthor").value.trim(),
    description: $("bookDescription").value.trim(),
    price: Number($("bookPrice").value),
    cover_url: $("bookCover").value.trim() || null,
    category_id: $("bookCategory").value || null,
    available: $("bookAvailable").checked
  };

  if (!book.title || !Number.isFinite(book.price) || book.price < 0) {
    showMessage("تأكد من كتابة اسم الكتاب وسعر صحيح.");
    return;
  }

  const saveButton = $("saveBookButton");
  saveButton.disabled = true;
  saveButton.textContent = "جارٍ الحفظ...";

  try {
    // رفع الصورة الجديدة إذا تم اختيار واحدة
    if (state.selectedCoverFile) {
      saveButton.textContent = "جارٍ رفع صورة الغلاف...";

      const imageUrl = await uploadBookCover(state.selectedCoverFile);

      book.cover_url = imageUrl;
      $("bookCover").value = imageUrl;
    }

    saveButton.textContent = "جارٍ حفظ بيانات الكتاب...";

    const query = id
      ? supabaseClient.from("books").update(book).eq("id", id)
      : supabaseClient.from("books").insert(book);

    const { error } = await query;

    if (error) throw error;

    resetBookForm();

    await loadBooks();
    updateStatistics();

    showMessage("تم حفظ الكتاب وصورة الغلاف بنجاح.", "success");

  } catch (error) {
    console.error(error);

    showMessage(
      "تعذر حفظ الكتاب أو رفع الصورة: " + error.message
    );

  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "حفظ الكتاب";
  }
}

async function deleteBook(id) {
  if (!confirm("هل أنت متأكد من حذف هذا الكتاب؟")) return;

  const { error } = await supabaseClient
    .from("books")
    .delete()
    .eq("id", id);

  if (error) {
    showMessage("تعذر حذف الكتاب: " + error.message);
    return;
  }

  await loadBooks();
  updateStatistics();

  showMessage("تم حذف الكتاب.", "success");
}

/* ==================================
   إدارة التصنيفات
================================== */

async function addCategory(event) {
  event.preventDefault();

  const name = $("categoryName").value.trim();

  if (!name) {
    showMessage("اكتب اسم التصنيف أولاً.");
    return;
  }

  const { error } = await supabaseClient
    .from("categories")
    .insert({ name });

  if (error) {
    showMessage("تعذر إضافة التصنيف: " + error.message);
    return;
  }

  $("categoryForm").reset();

  await loadCategories();

  showMessage("تمت إضافة التصنيف بنجاح.", "success");
}

async function deleteCategory(id) {
  if (!confirm("هل تريد حذف هذا التصنيف؟")) return;

  const { error } = await supabaseClient
    .from("categories")
    .delete()
    .eq("id", id);

  if (error) {
    showMessage("تعذر حذف التصنيف. تأكد أنه غير مرتبط بكتب.");
    return;
  }

  await loadCategories();

  showMessage("تم حذف التصنيف.", "success");
}

/* ==================================
   إدارة الطلبات
================================== */

async function updateOrderStatus(id, status) {
  const { error } = await supabaseClient
    .from("orders")
    .update({ status })
    .eq("id", id);

  if (error) {
    showMessage("تعذر تحديث حالة الطلب: " + error.message);
    return;
  }

  await loadOrders();
  updateStatistics();

  showMessage("تم تحديث حالة الطلب.", "success");
}

/* ==================================
   إعدادات المتجر
================================== */

async function saveSettings(event) {
  event.preventDefault();

  if (!state.settings?.id) {
    showMessage("لم يتم العثور على إعدادات المتجر في قاعدة البيانات.");
    return;
  }

  const settings = {
    store_name: $("settingStoreName").value.trim(),
    whatsapp_number: $("settingWhatsapp").value.trim(),
    vodafone_cash: $("settingVodafone").value.trim(),
    facebook_url: $("settingFacebook").value.trim(),
    whatsapp_channel: $("settingChannel").value.trim()
  };

  const { error } = await supabaseClient
    .from("store_settings")
    .update(settings)
    .eq("id", state.settings.id);

  if (error) {
    showMessage("تعذر حفظ الإعدادات: " + error.message);
    return;
  }

  state.settings = { ...state.settings, ...settings };

  showMessage("تم حفظ إعدادات المتجر بنجاح.", "success");
}

/* ==================================
   ربط أحداث لوحة الإدارة
================================== */

function attachEvents() {
  $("loginForm").addEventListener("submit", handleLogin);
  $("logoutButton").addEventListener("click", logout);

  $("bookForm").addEventListener("submit", saveBook);

  $("showBookFormButton").addEventListener("click", () => {
    openBookForm();
  });

  $("cancelBookFormButton").addEventListener("click", resetBookForm);

  // فتح نافذة اختيار صورة من الجهاز
  $("chooseBookCoverButton").addEventListener("click", () => {
    $("bookCoverFile").click();
  });

  // استقبال الصورة المختارة وعرض المعاينة
  $("bookCoverFile").addEventListener("change", handleCoverSelection);

  $("categoryForm").addEventListener("submit", addCategory);
  $("settingsForm").addEventListener("submit", saveSettings);

  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      switchPage(button.dataset.page);
    });
  });

  $("booksTableContainer").addEventListener("click", event => {
    const editButton = event.target.closest("[data-edit-book]");
    const deleteButton = event.target.closest("[data-delete-book]");

    if (editButton) {
      const book = state.books.find(
        item => String(item.id) === editButton.dataset.editBook
      );

      if (book) openBookForm(book);
    }

    if (deleteButton) {
      deleteBook(deleteButton.dataset.deleteBook);
    }
  });

  $("categoriesListAdmin").addEventListener("click", event => {
    const button = event.target.closest("[data-delete-category]");

    if (button) {
      deleteCategory(button.dataset.deleteCategory);
    }
  });

  $("ordersContainer").addEventListener("change", event => {
    const select = event.target.closest("[data-order-status]");

    if (select) {
      updateOrderStatus(select.dataset.orderStatus, select.value);
    }
  });
}

/* ==================================
   تشغيل لوحة الإدارة
================================== */

document.addEventListener("DOMContentLoaded", async () => {
  if (!supabaseClient) {
    showLoginMessage(
      "تعذر الاتصال بـ Supabase. راجع ملف supabase-config.js."
    );
    return;
  }

  attachEvents();

  await checkSession();
});

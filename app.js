
/* =====================================
   SOTOOR STORE - MAIN APPLICATION
===================================== */

const supabaseClient = window.sotoorSupabase;

const WHATSAPP_NUMBER = "201225565753";

let allBooks = [];
let allCategories = [];

/* عناصر الصفحة */

const booksGrid = document.getElementById("booksGrid");
const categoriesList = document.getElementById("categoriesList");
const bookSearch = document.getElementById("bookSearch");
const categoryFilter = document.getElementById("categoryFilter");
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.querySelector(".main-nav");

/* القائمة الرئيسية للموبايل */

if (menuToggle && mainNav) {
  menuToggle.addEventListener("click", () => {
    mainNav.classList.toggle("open");
  });

  mainNav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      mainNav.classList.remove("open");
    });
  });
}

/* تنسيق السعر */

function formatPrice(price) {
  return `${Number(price || 0).toLocaleString("ar-EG")} جنيه`;
}

/* حماية النصوص عند عرضها داخل HTML */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

/* عرض رسالة داخل قسم الكتب */

function showBooksMessage(message) {
  if (!booksGrid) return;

  booksGrid.innerHTML = `
    <p class="empty-message">
      ${escapeHTML(message)}
    </p>
  `;
}

/* تحميل التصنيفات */

async function loadCategories() {
  const { data, error } = await supabaseClient
    .from("categories")
    .select("id, name")
    .order("name");

  if (error) {
    console.error("Categories error:", error);
    return;
  }

  allCategories = data || [];

  renderCategories();
  renderCategoryFilter();
}

/* عرض التصنيفات */

function renderCategories() {
  if (!categoriesList) return;

  if (allCategories.length === 0) {
    categoriesList.innerHTML = "<p>لا توجد تصنيفات حاليًا.</p>";
    return;
  }

  categoriesList.innerHTML = `
    <button class="category-item active" data-category="">
      كل الكتب
    </button>

    ${allCategories.map(category => `
      <button
        class="category-item"
        data-category="${escapeHTML(category.id)}"
      >
        ${escapeHTML(category.name)}
      </button>
    `).join("")}
  `;

  categoriesList.querySelectorAll(".category-item").forEach(button => {
    button.addEventListener("click", () => {
      const categoryId = button.dataset.category;

      if (categoryFilter) {
        categoryFilter.value = categoryId;
      }

      categoriesList.querySelectorAll(".category-item")
        .forEach(item => item.classList.remove("active"));

      button.classList.add("active");

      renderBooks();
    });
  });
}

/* قائمة تصفية التصنيفات */

function renderCategoryFilter() {
  if (!categoryFilter) return;

  categoryFilter.innerHTML = `
    <option value="">كل التصنيفات</option>
    ${allCategories.map(category => `
      <option value="${escapeHTML(category.id)}">
        ${escapeHTML(category.name)}
      </option>
    `).join("")}
  `;
}

/* تحميل الكتب */

async function loadBooks() {
  if (!booksGrid) return;

  showBooksMessage("جاري تحميل الكتب...");

  const { data, error } = await supabaseClient
    .from("books")
    .select(`
      id,
      title,
      author,
      description,
      price,
      cover_url,
      category_id,
      available,
      categories(name)
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Books error:", error);
    showBooksMessage("تعذر تحميل الكتب. حاول مرة أخرى لاحقًا.");
    return;
  }

  allBooks = data || [];

  renderBooks();
}

/* إنشاء رابط طلب واتساب */

function createWhatsAppLink(book) {
  const message = [
    "مرحبًا، أريد الاستفسار عن الكتاب التالي:",
    `اسم الكتاب: ${book.title}`,
    `السعر: ${formatPrice(book.price)}`,
    `رقم الكتاب: ${book.id}`
  ].join("\n");

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/* عرض الكتب */

function renderBooks() {
  if (!booksGrid) return;

  const searchText = bookSearch?.value.trim().toLowerCase() || "";
  const selectedCategory = categoryFilter?.value || "";

  const filteredBooks = allBooks.filter(book => {
    const title = (book.title || "").toLowerCase();
    const author = (book.author || "").toLowerCase();

    const matchesSearch =
      title.includes(searchText) ||
      author.includes(searchText);

    const matchesCategory =
      !selectedCategory ||
      String(book.category_id) === String(selectedCategory);

    return matchesSearch && matchesCategory;
  });

  if (filteredBooks.length === 0) {
    showBooksMessage("لا توجد كتب مطابقة لبحثك حاليًا.");
    return;
  }

  booksGrid.innerHTML = filteredBooks.map(book => {
    const available = book.available === true;
    const categoryName = book.categories?.name || "بدون تصنيف";

    const cover = book.cover_url
      ? escapeHTML(book.cover_url)
      : "";

    const imageHTML = cover
      ? `<img src="${cover}" alt="${escapeHTML(book.title)}" loading="lazy">`
      : `<span>📖</span>`;

    return `
      <article class="book-card">

        <div class="book-cover">
          ${imageHTML}
        </div>

        <div class="book-info">

          <h3>${escapeHTML(book.title)}</h3>

          <p class="book-category">
            ${escapeHTML(categoryName)}
          </p>

          ${
            book.author
              ? `<p class="book-category">المؤلف: ${escapeHTML(book.author)}</p>`
              : ""
          }

          <div class="book-price">
            ${formatPrice(book.price)}
          </div>

          <span class="book-status ${available ? "" : "unavailable"}">
            ${available ? "متوفر" : "غير متوفر"}
          </span>

          <a
            href="${available ? createWhatsAppLink(book) : "#"}"
            class="book-order ${available ? "" : "disabled"}"
            ${available ? 'target="_blank" rel="noopener noreferrer"' : 'aria-disabled="true"'}
          >
            ${available ? "اطلب عبر واتساب" : "غير متوفر حاليًا"}
          </a>

        </div>

      </article>
    `;
  }).join("");
}

/* البحث */

if (bookSearch) {
  bookSearch.addEventListener("input", renderBooks);
}

/* تغيير التصنيف */

if (categoryFilter) {
  categoryFilter.addEventListener("change", () => {
    if (categoriesList) {
      categoriesList.querySelectorAll(".category-item")
        .forEach(item => {
          item.classList.toggle(
            "active",
            item.dataset.category === categoryFilter.value
          );
        });
    }

    renderBooks();
  });
}

/* تشغيل المتجر */

async function initializeStore() {
  if (!supabaseClient) {
    showBooksMessage("تعذر الاتصال بقاعدة البيانات.");
    console.error("Supabase client is missing.");
    return;
  }

  try {
    await loadCategories();
    await loadBooks();
  } catch (error) {
    console.error("Store initialization error:", error);
    showBooksMessage("حدث خطأ أثناء تشغيل المتجر.");
  }
}

initializeStore();

/* تسجيل Service Worker لاحقًا */

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .catch(error => console.error("Service Worker:", error));
  });
}
/* SOTOOR SCROLL REVEAL */

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      revealObserver.unobserve(entry.target);
    }
  });
}, {
  threshold: 0.12
});

function activateReveal() {
  document.querySelectorAll(
    ".hero, .section-header, .category-item, .book-card, .contact-section"
  ).forEach(element => {
    if (!element.classList.contains("reveal-on-scroll")) {
      element.classList.add("reveal-on-scroll");
      revealObserver.observe(element);
    }
  });
}

activateReveal();

const revealMutationObserver = new MutationObserver(() => {
  activateReveal();
});

revealMutationObserver.observe(document.body, {
  childList: true,
  subtree: true
});
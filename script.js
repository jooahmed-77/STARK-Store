/* ===== DEFAULT CONTENT FALLBACK ===== */
const FIXED_HERO_TITLE = "WELCOME TO STARK";
const DEFAULT_SUPPORT_PHONE = "+20 120 219 9308";
const DEFAULT_PROMO_ITEMS = [
  "شحن مجاني للطلبات فوق 2000 جنيه",
  "معاينة وتجربة قبل الاستلام",
  "خصومات حصرية على أحدث دروب STARK"
];

const HERO_SLIDES = [
  {
    eyebrow: "STREETWEAR BY STARK",
    title: FIXED_HERO_TITLE,
    sub: "It's a lifestyle.",
    image: "",
    bg: "linear-gradient(135deg,#181818,#382222)"
  },
  {
    eyebrow: "NEW DROP",
    title: FIXED_HERO_TITLE,
    sub: "Heavyweight. Oversized.",
    image: "",
    bg: "linear-gradient(135deg,#111111,#1e2a3a)"
  },
  {
    eyebrow: "LIMITED RUN",
    title: FIXED_HERO_TITLE,
    sub: "Small batches only.",
    image: "",
    bg: "linear-gradient(135deg,#161616,#2c2c22)"
  }
];

const BANNER_IMAGE = "";
const CART_KEY = "stark_bag_v1";
const ORDERS_FALLBACK_KEY = "stark_orders_v1";
const ADMIN_PASS = "mahmoud2000admin";
const EGYPT_GOVERNORATES = [
  "Cairo",
  "Giza",
  "Alexandria",
  "Qalyubia",
  "Dakahlia",
  "Sharqia",
  "Gharbia",
  "Monufia",
  "Kafr El Sheikh",
  "Beheira",
  "Damietta",
  "Port Said",
  "Ismailia",
  "Suez",
  "Red Sea",
  "Fayoum",
  "Beni Suef",
  "Minya",
  "Assiut",
  "Sohag",
  "Qena",
  "Luxor",
  "Aswan",
  "New Valley",
  "Matruh",
  "North Sinai",
  "South Sinai"
];
/* ==================================== */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const pad = (n) => String(n).padStart(2, "0");
const fmt = (n) => Number(n || 0).toLocaleString("en-US") + " EGP";
const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function isProductSoldOut(product) {
  const inv = product?.inventory;
  if (!inv || typeof inv !== "object") return false;
  const entries = Object.values(inv);
  if (!entries.length) return false;
  return entries.every((qty) => Math.max(0, Number(qty ?? 0)) === 0);
}

function getVolumeEntry(product, sizeOrVol) {
  const map = product?.volumePricing || {};
  const target = String(sizeOrVol || "").trim().toUpperCase();
  if (!target) return null;
  for (const [k, v] of Object.entries(map)) {
    if (String(k).trim().toUpperCase() === target) {
      const price = typeof v === "object" ? Number(v.price || 0) : Number(v || 0);
      const oldPrice = typeof v === "object" ? Number(v.oldPrice || 0) : 0;
      if (price > 0) return { price, oldPrice };
    }
  }
  return null;
}

function getEffectiveProductPricing(product, sizeOrVol = "") {
  const volEntry = getVolumeEntry(product, sizeOrVol);
  if (volEntry) {
    return {
      price: volEntry.price,
      oldPrice: volEntry.oldPrice > volEntry.price ? volEntry.oldPrice : 0
    };
  }
  const volList = Object.values(product?.volumePricing || {})
    .map((v) => (typeof v === "object" ? Number(v.price || 0) : Number(v || 0)))
    .filter((n) => n > 0);
  const price = Number(product?.price || 0) || (volList.length ? Math.min(...volList) : 0);
  const oldPrice = Number(product?.oldPrice || 0);
  return {
    price,
    oldPrice: oldPrice > price ? oldPrice : 0
  };
}

function getOfferDiscountPct(p, sizeOrVol = "") {
  const { price, oldPrice } = getEffectiveProductPricing(p, sizeOrVol);
  if (!price || !oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

const priceHTML = (p, sizeOrVol = "") => {
  const { price, oldPrice } = getEffectiveProductPricing(p, sizeOrVol);
  if (!price) return `<span class="soon">Price coming soon</span>`;
  const pct = getOfferDiscountPct(p, sizeOrVol);
  return `${fmt(price)}${oldPrice > price ? ` <s>${fmt(oldPrice)}</s>` : ""}${pct > 0 ? ` <span class="offer-tag">OFFER -${pct}%</span>` : ""}`;
};

function anyOverlayOpen() {
  return Boolean(
    $("#cartModal")?.classList.contains("open") ||
    $("#checkoutModal")?.classList.contains("open") ||
    $("#adminAuthModal")?.classList.contains("open") ||
    $("#drawer")?.classList.contains("open") ||
    $("#siteIntro")
  );
}

function syncBodyLock() {
  if (anyOverlayOpen()) {
    document.body.classList.add("lock");
  } else {
    document.body.classList.remove("lock");
  }
}

/* ---------- Mobile Drawer ---------- */
const drawer = $("#drawer");
function openDrawer() {
  drawer?.classList.add("open");
  drawer?.setAttribute("aria-hidden", "false");
  syncBodyLock();
}
function closeDrawer() {
  drawer?.classList.remove("open");
  drawer?.setAttribute("aria-hidden", "true");
  syncBodyLock();
}
$("#menuBtn")?.addEventListener("click", openDrawer);
$("#closeDrawer")?.addEventListener("click", closeDrawer);
drawer?.addEventListener("click", (e) => {
  if (e.target === drawer) closeDrawer();
});
$$(".drawer-link").forEach((link) => {
  link.addEventListener("click", closeDrawer);
});

/* ---------- Intro Video (Works even in Low Power Mode) ---------- */
const siteIntro = $("#siteIntro");
const introVideo = $("#introVideo");
const introCanvas = $("#introCanvas");
const skipIntroBtn = $("#skipIntroBtn");
let introClosed = false;
let introRaf = null;
let fallbackTimer = null;
let isSeekingFrame = false;

function resizeIntroCanvas() {
  if (!introCanvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  introCanvas.width = Math.floor(window.innerWidth * dpr);
  introCanvas.height = Math.floor(window.innerHeight * dpr);
}

function renderCurrentCanvasFrame() {
  if (introClosed || !introCanvas || !introVideo) return;
  const ctx = introCanvas.getContext("2d");
  if (ctx && introVideo.readyState >= 2 && introVideo.videoWidth && introVideo.videoHeight) {
    const cw = introCanvas.width;
    const ch = introCanvas.height;
    const vw = introVideo.videoWidth;
    const vh = introVideo.videoHeight;
    const scale = Math.max(cw / vw, ch / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;
    ctx.drawImage(introVideo, dx, dy, dw, dh);
  }
}

function stepFrameInLowPowerMode() {
  if (introClosed || !introVideo) return;
  if (!introVideo.paused && !introVideo.ended) return;

  const duration = Number(introVideo.duration || 0);
  if (!duration || !isFinite(duration)) return;

  if (introVideo.currentTime >= duration - 0.04 || introVideo.ended) {
    closeIntro();
    return;
  }

  if (!isSeekingFrame && introVideo.readyState >= 2) {
    isSeekingFrame = true;
    const nextTime = Math.min(duration, introVideo.currentTime + 0.045);
    try {
      introVideo.currentTime = nextTime;
    } catch {
      isSeekingFrame = false;
    }
  }
}

function drawIntroLoop() {
  if (introClosed) return;
  renderCurrentCanvasFrame();
  introRaf = requestAnimationFrame(drawIntroLoop);
}

function closeIntro() {
  if (introClosed || !siteIntro) return;
  introClosed = true;
  if (introRaf) cancelAnimationFrame(introRaf);
  if (fallbackTimer) clearInterval(fallbackTimer);
  window.removeEventListener("resize", resizeIntroCanvas);
  siteIntro.classList.add("hide");
  setTimeout(() => {
    try { introVideo?.pause(); } catch {}
    siteIntro.remove();
    syncBodyLock();
    window.dispatchEvent(new Event("stark:introClosed"));
  }, 450);
}

function attemptIntroPlay() {
  if (!introVideo || introClosed) return;
  introVideo.muted = true;
  introVideo.defaultMuted = true;
  const p = introVideo.play();
  if (p && typeof p.catch === "function") {
    p.catch(() => {
      stepFrameInLowPowerMode();
    });
  }
}

if (siteIntro && introVideo && introCanvas) {
  document.body.classList.add("lock");
  resizeIntroCanvas();
  window.addEventListener("resize", resizeIntroCanvas, { passive: true });

  introVideo.controls = false;
  introVideo.muted = true;
  introVideo.defaultMuted = true;
  introVideo.setAttribute("playsinline", "");
  introVideo.setAttribute("webkit-playsinline", "");

  introVideo.addEventListener("ended", closeIntro);
  introVideo.addEventListener("seeked", () => {
    isSeekingFrame = false;
    renderCurrentCanvasFrame();
  });
  introVideo.addEventListener("loadedmetadata", () => {
    attemptIntroPlay();
  }, { once: true });
  introVideo.addEventListener("loadeddata", () => {
    renderCurrentCanvasFrame();
    attemptIntroPlay();
  }, { once: true });
  introVideo.addEventListener("canplay", attemptIntroPlay, { once: true });
  skipIntroBtn?.addEventListener("click", closeIntro);

  introVideo.addEventListener("error", () => {
    setTimeout(closeIntro, 500);
  });

  introRaf = requestAnimationFrame(drawIntroLoop);
  attemptIntroPlay();

  fallbackTimer = setInterval(() => {
    if (introClosed) return;
    if (introVideo.paused) {
      stepFrameInLowPowerMode();
    }
  }, 45);

  const resumeOnInteraction = () => {
    attemptIntroPlay();
  };
  document.addEventListener("touchstart", resumeOnInteraction, { passive: true, once: true });
  document.addEventListener("click", resumeOnInteraction, { once: true });
}

/* ---------- Admin Password Gate ---------- */
const adminAuthModal = $("#adminAuthModal");
const adminAuthForm = $("#adminAuthForm");
const adminPassInput = $("#adminPassInput");
const adminAuthErr = $("#adminAuthErr");
let pendingAdminHref = "admin.html";

function openAdminAuth(targetHref) {
  pendingAdminHref = targetHref || "admin.html";
  closeDrawer();
  if (!adminAuthModal) {
    window.location.href = pendingAdminHref;
    return;
  }
  if (adminAuthErr) adminAuthErr.textContent = "";
  if (adminPassInput) adminPassInput.value = "";
  adminAuthModal.classList.add("open");
  adminAuthModal.setAttribute("aria-hidden", "false");
  syncBodyLock();
  setTimeout(() => adminPassInput?.focus(), 60);
}

function closeAdminAuth() {
  if (!adminAuthModal) return;
  adminAuthModal.classList.remove("open");
  adminAuthModal.setAttribute("aria-hidden", "true");
  syncBodyLock();
}

$$(".admin-gate").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    const href = el.getAttribute("href") || "admin.html";
    openAdminAuth(href);
  });
});

$("#closeAdminAuth")?.addEventListener("click", closeAdminAuth);
adminAuthModal?.addEventListener("click", (e) => {
  if (e.target === adminAuthModal) closeAdminAuth();
});

adminAuthForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const entered = adminPassInput?.value ?? "";
  if (entered === ADMIN_PASS) {
    if (adminAuthErr) adminAuthErr.textContent = "";
    closeAdminAuth();
    window.location.href = pendingAdminHref;
  } else if (adminAuthErr) {
    adminAuthErr.textContent = "Incorrect password.";
    adminPassInput?.select();
  }
});

/* ---------- Moving Promo Bar under Hero ---------- */
function getPromoItems() {
  try {
    const st = window.STARK_DB?.getSettings ? window.STARK_DB.getSettings() : null;
    if (Array.isArray(st?.promoBar) && st.promoBar.length) {
      return st.promoBar.map((x) => String(x || "").trim()).filter(Boolean);
    }
    const raw = localStorage.getItem("stark_settings_v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      const list = parsed?.promoBar || parsed?.promo_bar;
      if (Array.isArray(list) && list.length) {
        return list.map((x) => String(x || "").trim()).filter(Boolean);
      }
    }
  } catch {}
  return DEFAULT_PROMO_ITEMS;
}

function renderPromoBar() {
  const track = $("#promoTrack");
  if (!track) return;
  const items = getPromoItems();
  const singleChunk = items
    .map((txt) => `<span class="promo-item">${escHtml(txt)}</span><span class="promo-sep" aria-hidden="true">✦</span>`)
    .join("");
  track.innerHTML = `<div class="promo-group">${singleChunk}</div><div class="promo-group" aria-hidden="true">${singleChunk}</div>`;
}

/* ---------- Search & Categories ---------- */
let products = [];
let activeCategory = "ALL";
let searchQuery = "";
const searchBar = $("#searchBar");
const searchInput = $("#searchInput");

function getAvailableCategories() {
  const dbCats = window.STARK_DB?.getCategories ? window.STARK_DB.getCategories() : [];
  const prodCats = products
    .map((p) => String(p.category || p.tag || "").trim().toUpperCase())
    .filter(Boolean);
  return [...new Set([...dbCats, ...prodCats])];
}

function getCategoryImagesMap() {
  try {
    if (window.STARK_DB?.getCategoryImages) {
      return window.STARK_DB.getCategoryImages() || {};
    }
    const raw = localStorage.getItem("stark_settings_v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.categoryImages || parsed?.category_images || {};
    }
  } catch {}
  return {};
}

function getCategoryFallbackImg(cat, map) {
  const upper = String(cat || "").trim().toUpperCase();
  if (map[upper]) return map[upper];
  const matchedProd = products.find(
    (p) => String(p.category || p.tag || "").trim().toUpperCase() === upper && (p.image || p.images?.[0])
  );
  return matchedProd ? (matchedProd.image || matchedProd.images?.[0] || "") : "";
}

function renderCategoriesBar() {
  const bar = $("#categoryBar");
  if (!bar) return;
  const cats = getAvailableCategories();
  const catImgMap = getCategoryImagesMap();
  const list = ["ALL", ...cats];

  bar.innerHTML = list
    .map((cat) => {
      const isActive = activeCategory === cat;
      const isAll = cat === "ALL";
      const label = isAll ? "ALL" : cat;
      const imgSrc = isAll ? "" : getCategoryFallbackImg(cat, catImgMap);
      const safeLabel = escHtml(label);
      const mediaHTML = isAll
        ? `<span class="cat-card-fallback">ALL</span>`
        : imgSrc
          ? `<img src="${escHtml(imgSrc)}" alt="${safeLabel}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="cat-card-fallback" style="display:none;">${safeLabel.slice(0, 2)}</span>`
          : `<span class="cat-card-fallback">${safeLabel.slice(0, 2)}</span>`;

      return `
        <button type="button" class="cat-card ${isActive ? "on" : ""}" data-cat="${safeLabel}" aria-pressed="${isActive}">
          <span class="cat-card-media">${mediaHTML}</span>
          <span class="cat-card-label">${label}</span>
        </button>
      `;
    })
    .join("");

  $$(".cat-card", bar).forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.cat || "ALL";
      renderCategoriesBar();
      renderProducts();
    });
  });
}

$("#searchToggleBtn")?.addEventListener("click", () => {
  searchBar?.classList.toggle("open");
  if (searchBar?.classList.contains("open")) {
    searchInput?.focus();
  }
});

searchInput?.addEventListener("input", (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  renderProducts();
});

$("#clearSearchBtn")?.addEventListener("click", () => {
  searchQuery = "";
  if (searchInput) searchInput.value = "";
  renderProducts();
});

$("#viewAllBtn")?.addEventListener("click", () => {
  activeCategory = "ALL";
  searchQuery = "";
  if (searchInput) searchInput.value = "";
  renderCategoriesBar();
  renderProducts();
  $("#trending")?.scrollIntoView({ behavior: "smooth" });
});

/* ---------- Hero slider (3 Slides + Custom Image & Title per Slide) ---------- */
let slideIndex = 0;
let heroTimer = null;
let slideRenderToken = 0;

function readStoredHeroSlidesFallback() {
  try {
    const raw = localStorage.getItem("stark_settings_v1");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.heroSlides) ? parsed.heroSlides : [];
  } catch {
    return [];
  }
}

function getSlideConfig(idx) {
  const baseSlide = HERO_SLIDES[idx] || HERO_SLIDES[0];
  const settings = window.STARK_DB?.getSettings ? window.STARK_DB.getSettings() : {};
  const dbSlides = Array.isArray(settings?.heroSlides) ? settings.heroSlides : [];
  const localSlides = readStoredHeroSlidesFallback();

  const dbItem = dbSlides[idx] || {};
  const localItem = localSlides[idx] || {};

  const customImg = String(
    dbItem.image ||
    dbItem.img ||
    dbItem.url ||
    localItem.image ||
    localItem.img ||
    localItem.url ||
    (idx === 0 ? (settings?.heroImage || "") : "")
  ).trim();

  const customText = String(
    dbItem.text ||
    localItem.text ||
    ""
  ).trim();

  return {
    eyebrow: baseSlide.eyebrow,
    title: customText || FIXED_HERO_TITLE,
    sub: baseSlide.sub,
    image: customImg || baseSlide.image,
    bg: baseSlide.bg
  };
}

const totEl = $("#tot");
if (totEl) totEl.textContent = pad(HERO_SLIDES.length);

function applyHeroBackground(bgEl, slide, token) {
  if (!bgEl) return;
  const imgUrl = String(slide.image || "").trim();
  if (!imgUrl) {
    bgEl.style.background = slide.bg;
    bgEl.style.opacity = "1";
    return;
  }

  const probe = new Image();
  probe.onload = () => {
    if (token !== slideRenderToken) return;
    bgEl.style.background = `url("${imgUrl.replace(/"/g, "%22")}") center 22%/cover no-repeat`;
    bgEl.style.opacity = "1";
  };
  probe.onerror = () => {
    if (token !== slideRenderToken) return;
    bgEl.style.background = slide.bg;
    bgEl.style.opacity = "1";
  };
  bgEl.style.opacity = "1";
  probe.src = imgUrl;
}

function showSlide(n) {
  if (!HERO_SLIDES.length) return;
  slideIndex = (n + HERO_SLIDES.length) % HERO_SLIDES.length;
  const slide = getSlideConfig(slideIndex);
  const bg = $("#heroBg");
  const token = ++slideRenderToken;

  applyHeroBackground(bg, slide, token);

  const eyebrow = $("#heroEyebrow");
  const title = $("#heroTitle");
  const sub = $("#heroSub");
  const cur = $("#cur");

  if (eyebrow) eyebrow.textContent = slide.eyebrow;
  if (title) title.textContent = slide.title;
  if (sub) sub.textContent = slide.sub;
  if (cur) cur.textContent = pad(slideIndex + 1);
}

function startHeroAuto() {
  clearInterval(heroTimer);
  heroTimer = setInterval(() => showSlide(slideIndex + 1), 6000);
}

$("#next")?.addEventListener("click", () => {
  showSlide(slideIndex + 1);
  startHeroAuto();
});

$("#prev")?.addEventListener("click", () => {
  showSlide(slideIndex - 1);
  startHeroAuto();
});

window.addEventListener("storage", (e) => {
  if (e.key === "stark_settings_v1") {
    showSlide(slideIndex);
    renderPromoBar();
    renderCategoriesBar();
    renderProductVideos();
  }
});

showSlide(0);
startHeroAuto();

const bannerBg = $("#bannerBg");
if (bannerBg) {
  bannerBg.style.backgroundImage = BANNER_IMAGE
    ? `url("${BANNER_IMAGE}")`
    : "linear-gradient(120deg,#111111,#2c2c2c)";
}

/* ---------- Product slider ---------- */
function getProductImages(product) {
  if (Array.isArray(product.images) && product.images.length) {
    return product.images;
  }
  const colorImgs = (product.colors || []).map((c) => c.img).filter(Boolean);
  if (colorImgs.length) return [...new Set(colorImgs)];
  return product.image ? [product.image] : [];
}

function sliderHTML(product) {
  const imgs = getProductImages(product);
  const slides = imgs.map(
    (src) => `<div class="slide"><img src="${escHtml(src)}" alt="${escHtml(product.title || product.name)}" loading="lazy"></div>`
  );
  if (product.video) {
    slides.push(
      `<div class="slide"><video src="${escHtml(product.video)}" controls playsinline preload="metadata"></video></div>`
    );
  }
  const hasMultiple = slides.length > 1;
  const pct = getOfferDiscountPct(product);
  const soldOut = isProductSoldOut(product);

  return `
    <div class="slider ${soldOut ? "is-sold-out" : ""}">
      <div class="track">${slides.join("")}</div>
      ${soldOut ? `<span class="sold-out-ribbon">SOLD OUT</span>` : ""}
      ${pct > 0 && !soldOut ? `<span class="card-offer-badge">-${pct}%</span>` : ""}
      ${
        hasMultiple
          ? `
            <button class="sl prev" type="button" aria-label="Previous">‹</button>
            <button class="sl next" type="button" aria-label="Next">›</button>
            <div class="dots">${slides.map((_, k) => `<i class="${k ? "" : "on"}"></i>`).join("")}</div>
          `
          : ""
      }
    </div>
  `;
}

function wireSlider(root) {
  const track = $(".track", root);
  const dots = $$(".dots i", root);
  if (!track) return;

  const step = (direction) => {
    track.scrollBy({ left: direction * track.clientWidth, behavior: "smooth" });
  };

  $(".prev", root)?.addEventListener("click", (e) => {
    e.stopPropagation();
    step(-1);
  });

  $(".next", root)?.addEventListener("click", (e) => {
    e.stopPropagation();
    step(1);
  });

  track.addEventListener(
    "scroll",
    () => {
      if (!track.clientWidth) return;
      const activeIndex = Math.round(track.scrollLeft / track.clientWidth);
      dots.forEach((dot, idx) => dot.classList.toggle("on", idx === activeIndex));
    },
    { passive: true }
  );
}

/* ---------- Bag State, Slide-Over Drawer & Checkout ---------- */
function readBag() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || "[]");
  } catch {
    return [];
  }
}
function writeBag(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
}

function updateCartBadge() {
  const items = readBag();
  const count = items.reduce((sum, item) => sum + Number(item.qty || 1), 0);
  const badge = $("#cartCount");
  if (badge) badge.textContent = count;
}

const cartModal = $("#cartModal");
const cartBox = $("#cartBox");
const checkoutModal = $("#checkoutModal");
const checkoutBox = $("#checkoutBox");

function generateOrderNumber() {
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  const timePart = Date.now().toString().slice(-4);
  return `ORD-${timePart}${randomPart}`;
}

function saveFallbackOrder(orderRecord) {
  try {
    const existing = JSON.parse(localStorage.getItem(ORDERS_FALLBACK_KEY) || "[]");
    existing.unshift(orderRecord);
    localStorage.setItem(ORDERS_FALLBACK_KEY, JSON.stringify(existing));
  } catch {}
}

async function persistOrderToAdmin(orderPayload) {
  saveFallbackOrder(orderPayload);

  if (window.STARK_DB?.createDemoOrder) {
    try {
      await window.STARK_DB.createDemoOrder(orderPayload);
    } catch {
      try {
        await window.STARK_DB.createDemoOrder({
          ...orderPayload.items[0],
          orderNumber: orderPayload.orderNumber,
          customerName: orderPayload.customerName,
          phone: orderPayload.phone,
          address: orderPayload.address,
          governorate: orderPayload.governorate,
          items: orderPayload.items,
          total: orderPayload.total
        });
      } catch {}
    }
  }
}

function openCheckoutModal() {
  const items = readBag();
  if (!items.length || !checkoutModal || !checkoutBox) return;

  const subtotal = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1), 0);

  checkoutBox.innerHTML = `
    <button class="x" type="button" id="closeCheckoutX" aria-label="Close checkout">×</button>
    <h3 style="margin-bottom:4px;">Complete Your Order</h3>
    <p class="muted">Enter your details to place your order.</p>

    <form id="checkoutForm" class="checkout-form">
      <div class="field-group">
        <label for="custName">الاسم / Full Name *</label>
        <input type="text" id="custName" name="customerName" placeholder="Enter your full name" required>
      </div>

      <div class="field-group">
        <label for="custPhone">رقم التلفون / Phone Number *</label>
        <input type="tel" id="custPhone" name="phone" placeholder="01xxxxxxxxx" required>
      </div>

      <div class="field-group">
        <label for="custGov">المحافظة / Governorate *</label>
        <select id="custGov" name="governorate" required>
          <option value="">Select Governorate</option>
          ${EGYPT_GOVERNORATES.map((gov) => `<option value="${gov}">${gov}</option>`).join("")}
        </select>
      </div>

      <div class="field-group">
        <label for="custAddress">العنوان / Address *</label>
        <input type="text" id="custAddress" name="address" placeholder="Street, building, floor, apartment..." required>
      </div>

      <div class="checkout-summary">
        <div style="font-weight:700;margin-bottom:6px;">Order Items (${items.length})</div>
        ${items
          .map(
            (item) => `
              <div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;">
                <span>${escHtml(item.title || item.name || "Item")} (${escHtml(item.colorName || "-")} · ${escHtml(item.size || "-")} × ${item.qty || 1})${item.oldPrice && Number(item.oldPrice) > Number(item.price) ? ` <span class="offer-tag">OFFER</span>` : ""}</span>
                <b>${fmt(Number(item.price || 0) * Number(item.qty || 1))}</b>
              </div>`
          )
          .join("")}
        <div class="cart-total">
          <span>Total</span>
          <span>${fmt(subtotal)}</span>
        </div>
      </div>

      <p id="checkoutErr" style="color:#b91c1c;font-size:14px;font-weight:700;min-height:18px;"></p>

      <button type="submit" class="btn btn-dark" id="confirmOrderBtn" style="width:100%;">CONFIRM ORDER</button>
    </form>
  `;

  $("#closeCheckoutX", checkoutBox)?.addEventListener("click", closeCheckoutModal);

  $("#checkoutForm", checkoutBox)?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const customerName = $("#custName", checkoutBox)?.value.trim() || "";
    const phone = $("#custPhone", checkoutBox)?.value.trim() || "";
    const governorate = $("#custGov", checkoutBox)?.value.trim() || "";
    const address = $("#custAddress", checkoutBox)?.value.trim() || "";
    const errEl = $("#checkoutErr", checkoutBox);
    const submitBtn = $("#confirmOrderBtn", checkoutBox);

    if (!customerName || !phone || !governorate || !address) {
      if (errEl) errEl.textContent = "Please fill in Name, Phone, Governorate, and Address.";
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "PLACING ORDER...";
    }

    const orderNumber = generateOrderNumber();
    const orderRecord = {
      orderNumber,
      customerName,
      phone,
      governorate,
      address,
      items: items.map((it) => ({
        id: it.id || "",
        title: it.title || it.name || "Product",
        colorName: it.colorName || "",
        size: it.size || "",
        qty: Number(it.qty || 1),
        price: Number(it.price || 0),
        img: it.img || it.image || ""
      })),
      total: subtotal,
      status: "New",
      createdAt: new Date().toISOString()
    };

    await persistOrderToAdmin(orderRecord);
    writeBag([]);
    updateCartBadge();

    checkoutBox.innerHTML = `
      <button class="x" type="button" id="closeOrderDoneX" aria-label="Close">×</button>
      <h3 style="margin-bottom:6px;">Order Confirmed</h3>
      <p class="muted">Your order has been sent to the store dashboard.</p>

      <div class="order-badge-box">
        <div class="muted" style="font-size:13px;font-weight:700;text-transform:uppercase;">Order Number</div>
        <div class="order-code" id="confirmedOrderNum">${orderNumber}</div>
      </div>

      <div class="checkout-summary">
        <div><b>Name:</b> ${escHtml(customerName)}</div>
        <div><b>Phone:</b> ${escHtml(phone)}</div>
        <div><b>Governorate:</b> ${escHtml(governorate)}</div>
        <div><b>Address:</b> ${escHtml(address)}</div>
        <div style="margin-top:6px;"><b>Total:</b> ${fmt(subtotal)}</div>
      </div>

      <button type="button" class="btn btn-dark" id="doneOrderBtn" style="margin-top:14px;width:100%;">DONE</button>
    `;

    $("#closeOrderDoneX", checkoutBox)?.addEventListener("click", closeCheckoutModal);
    $("#doneOrderBtn", checkoutBox)?.addEventListener("click", closeCheckoutModal);
  });

  checkoutModal.classList.add("open");
  checkoutModal.setAttribute("aria-hidden", "false");
  syncBodyLock();
}

function closeCheckoutModal() {
  if (!checkoutModal) return;
  checkoutModal.classList.remove("open");
  checkoutModal.setAttribute("aria-hidden", "true");
  syncBodyLock();
}

function openCartModal() {
  if (!cartModal || !cartBox) return;
  const items = readBag();
  const total = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1), 0);

  cartBox.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;border-bottom:1px solid var(--border);">
      <h3>Your Bag (${items.reduce((s, i) => s + Number(i.qty || 1), 0)})</h3>
      <button class="x" type="button" id="closeCartX" aria-label="Close bag" style="position:static;">×</button>
    </div>

    ${
      items.length
        ? `
          <div class="bag-items">
            ${items
              .map((item, index) => {
                const thumbSrc = item.img || item.image || "";
                const hasOffer = Boolean(item.oldPrice && Number(item.oldPrice) > Number(item.price));
                return `
                  <div class="bag-card">
                    ${thumbSrc ? `<img class="bag-thumb" src="${escHtml(thumbSrc)}" alt="${escHtml(item.title || "Product")}">` : `<div class="bag-thumb"></div>`}
                    <div>
                      <b style="display:block;font-size:15px;">${escHtml(item.title || item.name || "Product")}${hasOffer ? ` <span class="offer-tag">OFFER</span>` : ""}</b>
                      <div class="muted" style="font-size:13px;margin:2px 0 6px;">${escHtml(item.colorName || "-")} · ${escHtml(item.size || "-")} × ${item.qty || 1}</div>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                        <b style="font-size:15px;">${fmt(Number(item.price || 0) * Number(item.qty || 1))}</b>
                        <button type="button" class="btn btn-dark small rm-cart" data-idx="${index}">Remove</button>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>

          <div class="bag-footer">
            <div class="cart-total"><span>Total</span><span>${fmt(total)}</span></div>
            <button type="button" class="btn btn-dark" id="openCheckoutBtn" style="margin-top:14px;width:100%;">BUY / CHECKOUT</button>
          </div>
        `
        : `<p class="muted" style="margin-top:18px;">Your bag is empty.</p>`
    }
  `;

  $("#closeCartX", cartBox)?.addEventListener("click", closeCartModal);
  $$(".rm-cart", cartBox).forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextItems = readBag();
      nextItems.splice(Number(btn.dataset.idx), 1);
      writeBag(nextItems);
      updateCartBadge();
      openCartModal();
    });
  });

  $("#openCheckoutBtn", cartBox)?.addEventListener("click", () => {
    closeCartModal();
    openCheckoutModal();
  });

  cartModal.classList.add("open");
  cartModal.setAttribute("aria-hidden", "false");
  syncBodyLock();
}

function closeCartModal() {
  if (!cartModal) return;
  cartModal.classList.remove("open");
  cartModal.setAttribute("aria-hidden", "true");
  syncBodyLock();
}

$("#cartBtn")?.addEventListener("click", openCartModal);
cartModal?.addEventListener("click", (e) => {
  if (e.target === cartModal) closeCartModal();
});
checkoutModal?.addEventListener("click", (e) => {
  if (e.target === checkoutModal) closeCheckoutModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeCheckoutModal();
    closeCartModal();
    closeDrawer();
    closeAdminAuth();
    closeIntro();
  }
});

/* ---------- Products Grid (opens dedicated product page) ---------- */
function productUrl(product, fallbackIdx) {
  const idParam = encodeURIComponent(product.id || String(fallbackIdx));
  return `product.html?id=${idParam}`;
}

function renderProducts() {
  const grid = $("#productGrid");
  if (!grid) return;

  const filtered = products.filter((p) => {
    const pCat = String(p.category || p.tag || "").trim().toUpperCase();
    const matchesCat = activeCategory === "ALL" || pCat === activeCategory;
    const matchesSearch =
      !searchQuery ||
      [p.title || p.name || "", p.category || "", p.tag || ""].join(" ").toLowerCase().includes(searchQuery);
    return matchesCat && matchesSearch;
  });

  if (!filtered.length) {
    grid.innerHTML = '<p class="empty">No matching products found.</p>';
    return;
  }

  grid.innerHTML = "";
  filtered.forEach((product) => {
    const realIndex = products.findIndex((item) => item === product);
    const title = product.title || product.name || "Product";
    const href = productUrl(product, realIndex);
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="thumb" data-href="${escHtml(href)}">
        ${sliderHTML(product)}
        <button class="heart" type="button" aria-label="Add to wishlist">
          <svg viewBox="0 0 24 24"><path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11z"/></svg>
        </button>
      </div>
      <h4 data-href="${escHtml(href)}">${escHtml(title)}</h4>
      <div class="price">${priceHTML(product)}</div>
      <div class="more"><a class="card-btn" href="${escHtml(href)}">View details</a></div>
    `;

    wireSlider(card);
    $(".heart", card)?.addEventListener("click", (e) => {
      e.stopPropagation();
      e.currentTarget.classList.toggle("on");
    });
    $(".thumb", card)?.addEventListener("click", () => {
      window.location.href = href;
    });
    $("h4", card)?.addEventListener("click", () => {
      window.location.href = href;
    });
    grid.appendChild(card);
  });
}

/* ---------- Large Product Videos Section ---------- */
function getProductVideosList() {
  try {
    const st = window.STARK_DB?.getSettings ? window.STARK_DB.getSettings() : null;
    if (Array.isArray(st?.productVideos)) return st.productVideos;
    const raw = localStorage.getItem("stark_settings_v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      const list = parsed?.productVideos || parsed?.product_videos;
      if (Array.isArray(list)) return list;
    }
  } catch {}
  return [];
}

function renderProductVideos() {
  const sec = $("#videoReels");
  const scroller = $("#reelsScroller");
  if (!sec || !scroller) return;

  const videos = getProductVideosList().filter((v) => v && String(v.videoUrl || "").trim());
  if (!videos.length) {
    sec.style.display = "none";
    scroller.innerHTML = "";
    return;
  }

  sec.style.display = "block";
  scroller.innerHTML = videos
    .map((v, idx) => {
      const linkedProd = products.find((p) => String(p.id) === String(v.productId || ""));
      const title = String(v.title || linkedProd?.title || `Product Video ${idx + 1}`).trim();
      const pricing = linkedProd ? getEffectiveProductPricing(linkedProd) : {
        price: Number(v.price || 0),
        oldPrice: Number(v.oldPrice || 0)
      };
      const pct = pricing.price && pricing.oldPrice && pricing.oldPrice > pricing.price
        ? Math.round(((pricing.oldPrice - pricing.price) / pricing.oldPrice) * 100)
        : 0;
      const thumbSrc = String(v.thumb || linkedProd?.image || linkedProd?.images?.[0] || "").trim();
      const targetHref = linkedProd
        ? productUrl(linkedProd, products.indexOf(linkedProd))
        : (v.productId ? `product.html?id=${encodeURIComponent(v.productId)}` : "#trending");

      return `
        <article class="reel-card">
          <div class="reel-media">
            <video src="${escHtml(v.videoUrl)}" autoplay loop muted playsinline preload="metadata"></video>
            <button type="button" class="reel-mute-btn" aria-label="Toggle sound" data-muted="true">🔇</button>
          </div>
          <div class="reel-overlay">
            <div class="reel-overlay-top">
              <div class="reel-info">
                <div class="reel-title">${escHtml(title)}</div>
                <div class="reel-prices">
                  ${pricing.price > 0 ? `<span class="reel-price">${fmt(pricing.price)}</span>` : ""}
                  ${pricing.oldPrice > pricing.price ? `<span class="reel-old">${fmt(pricing.oldPrice)}</span>` : ""}
                  ${pct > 0 ? `<span class="reel-disc">-${pct}%</span>` : ""}
                </div>
              </div>
              ${thumbSrc ? `<img class="reel-mini-thumb" src="${escHtml(thumbSrc)}" alt="${escHtml(title)}">` : ""}
            </div>
            <a class="reel-cta" href="${escHtml(targetHref)}">شوف المنتج</a>
          </div>
        </article>
      `;
    })
    .join("");

  $$(".reel-card", scroller).forEach((card) => {
    const vid = $("video", card);
    const muteBtn = $(".reel-mute-btn", card);
    muteBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!vid) return;
      vid.muted = !vid.muted;
      if (!vid.muted) {
        vid.play().catch(() => {});
      }
      muteBtn.textContent = vid.muted ? "🔇" : "🔊";
    });
  });
}

/* ---------- Floating WhatsApp Support Widget + Bubble ---------- */
function getSupportPhone() {
  try {
    const dbPhone = window.STARK_DB?.getSettings ? window.STARK_DB.getSettings()?.supportPhone : "";
    if (dbPhone && String(dbPhone).trim()) return String(dbPhone).trim();
  } catch {}
  try {
    const raw = localStorage.getItem("stark_settings_v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      const p = parsed?.supportPhone || parsed?.support_phone || "";
      if (String(p).trim()) return String(p).trim();
    }
  } catch {}
  return DEFAULT_SUPPORT_PHONE;
}

function toWhatsAppDigits(phone) {
  let digits = String(phone || "").replace(/\D+/g, "");
  if (!digits) digits = "201202199308";
  if (digits.startsWith("01") && digits.length === 11) {
    digits = "20" + digits.slice(1);
  }
  return digits;
}

function initWhatsAppSupportWidget() {
  const bubble = $("#starkWaBubble");
  const link = $("#starkWaLink");
  if (!bubble || !link) return;
  let hideTimer = null;

  const syncSupportPhoneLink = () => {
    link.href = `https://wa.me/${toWhatsAppDigits(getSupportPhone())}`;
  };

  const triggerBubbleFor3s = () => {
    if ($("#siteIntro")) return;
    clearTimeout(hideTimer);
    bubble.classList.add("show");
    hideTimer = setTimeout(() => {
      bubble.classList.remove("show");
    }, 3000);
  };

  syncSupportPhoneLink();
  if (!$("#siteIntro")) {
    triggerBubbleFor3s();
  }

  window.addEventListener("stark:introClosed", triggerBubbleFor3s);
  link.addEventListener("mouseenter", triggerBubbleFor3s);
  window.addEventListener("storage", (e) => {
    if (e.key === "stark_settings_v1") syncSupportPhoneLink();
  });
  setInterval(syncSupportPhoneLink, 1500);
}

/* ---------- Newsletter ---------- */
$("#nlForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const msg = $("#nlMsg");
  if (msg) msg.textContent = "Subscribed. Check your inbox for the next drop.";
  e.target.reset();
});

/* ---------- Boot ---------- */
(async () => {
  updateCartBadge();
  initWhatsAppSupportWidget();
  showSlide(slideIndex);
  renderPromoBar();
  renderCategoriesBar();
  renderProductVideos();
  if (window.STARK_DB) {
    await window.STARK_DB.init([]);
    products = window.STARK_DB.getProducts();
  }
  initWhatsAppSupportWidget();
  showSlide(slideIndex);
  renderPromoBar();
  renderCategoriesBar();
  renderProducts();
  renderProductVideos();
})();

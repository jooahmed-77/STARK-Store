window.STARK_DB = (() => {
  // حط رابط المشروع ومفتاح anon public من Supabase هنا
  const RAW_SUPABASE_URL = "https://qvtndcwtawnskuhhojzm.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_lmzdir_e0M_caIFC8Pvuzg_FmY4OkOl";
  const STORAGE_BUCKET = "stark-media";

  const SUPABASE_URL = String(RAW_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const ANON_KEY = String(SUPABASE_ANON_KEY || "").trim();

  const DEFAULT_CATEGORIES = ["HOODIES", "WATCHES", "PERFUMES"];
  const DEFAULT_SUPPORT_PHONE = "+20 120 219 9308";
  const DEFAULT_PROMO_BAR = [
    "شحن مجاني للطلبات فوق 2000 جنيه",
    "معاينة وتجربة قبل الاستلام",
    "خصومات حصرية على أحدث دروب STARK"
  ];

  const DEFAULT_HERO_SLIDES = [
    { image: "", text: "" },
    { image: "", text: "" },
    { image: "", text: "" }
  ];

  const LOCAL_KEYS = {
    products: "stark_products_v1",
    orders: "stark_orders_v1",
    users: "stark_users_v1",
    settings: "stark_settings_v1"
  };

  const DEFAULT_SETTINGS = {
    heroImage: "",
    heroSlides: clone(DEFAULT_HERO_SLIDES),
    promoBar: [...DEFAULT_PROMO_BAR],
    productVideos: [],
    categories: [...DEFAULT_CATEGORIES],
    categoryImages: {},
    supportPhone: DEFAULT_SUPPORT_PHONE,
    payments: [
      { id: "cod", label: "Cash on Delivery (COD)", enabled: true },
      { id: "card", label: "Credit / Debit Card", enabled: false },
      { id: "wallet", label: "Mobile Wallet", enabled: false }
    ],
    shipping: {
      defaultFee: 60,
      freeFrom: 2000,
      areas: {
        Cairo: 60,
        Giza: 70,
        Alexandria: 90,
        Other: 100
      }
    },
    discounts: [
      { code: "STARK10", type: "percent", value: 10, minSubtotal: 1000, active: true }
    ]
  };

  let state = {
    products: [],
    orders: [],
    users: [],
    settings: clone(DEFAULT_SETTINGS),
    lastError: ""
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function normalizeHeroSlides(rawSlides, fallbackSingleImage = "") {
    const arr = Array.isArray(rawSlides) ? rawSlides : [];
    const slides = [];
    for (let i = 0; i < 3; i++) {
      const item = arr[i];
      if (typeof item === "string") {
        slides.push({
          image: i === 0 ? String(item || fallbackSingleImage || "").trim() : String(item || "").trim(),
          text: ""
        });
      } else if (item && typeof item === "object") {
        const rawImg = String(item.image ?? item.img ?? item.url ?? "").trim();
        const rawTxt = String(item.text ?? item.title ?? item.sub ?? item.eyebrow ?? "").trim();
        slides.push({
          image: rawImg || (i === 0 ? String(fallbackSingleImage || "").trim() : ""),
          text: rawTxt
        });
      } else {
        slides.push({
          image: i === 0 ? String(fallbackSingleImage || "").trim() : "",
          text: ""
        });
      }
    }
    return slides;
  }

  function hasAnySlideData(slides) {
    return Array.isArray(slides) && slides.some((s) => Boolean((s?.image || "").trim() || (s?.text || "").trim()));
  }

  function normalizePromoBar(rawPromo) {
    if (Array.isArray(rawPromo)) {
      const cleaned = rawPromo.map((x) => String(x || "").trim()).filter(Boolean);
      return cleaned.length ? cleaned : [...DEFAULT_PROMO_BAR];
    }
    if (typeof rawPromo === "string") {
      const parts = rawPromo.split(/\r?\n|\|/).map((x) => x.trim()).filter(Boolean);
      return parts.length ? parts : [...DEFAULT_PROMO_BAR];
    }
    return [...DEFAULT_PROMO_BAR];
  }

  function normalizeProductVideos(rawVideos) {
    if (!Array.isArray(rawVideos)) return [];
    return rawVideos
      .filter((v) => v && typeof v === "object" && String(v.videoUrl || v.url || v.video || "").trim())
      .map((v, idx) => ({
        id: String(v.id || `vid_${idx + 1}`),
        title: String(v.title || "").trim(),
        videoUrl: String(v.videoUrl || v.url || v.video || "").trim(),
        productId: String(v.productId || v.product_id || "").trim(),
        price: Number(v.price || 0),
        oldPrice: Number(v.oldPrice || v.old_price || 0),
        thumb: String(v.thumb || v.image || "").trim()
      }));
  }

  function normalizeCategories(rawCats) {
    const list = Array.isArray(rawCats) ? rawCats : [];
    const cleaned = [];
    for (const item of list) {
      const val = String(item || "").trim().toUpperCase();
      if (val && !cleaned.includes(val)) {
        cleaned.push(val);
      }
    }
    return cleaned.length ? cleaned : [...DEFAULT_CATEGORIES];
  }

  function normalizeCategoryImages(rawMap) {
    const map = {};
    if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) return map;
    for (const [k, v] of Object.entries(rawMap)) {
      const key = String(k || "").trim().toUpperCase();
      const val = String(v || "").trim();
      if (key && val) {
        map[key] = val;
      }
    }
    return map;
  }

  function normalizeSupportPhone(rawPhone) {
    const cleaned = String(rawPhone || "").trim();
    return cleaned || DEFAULT_SUPPORT_PHONE;
  }

  function isConfigured() {
    return (
      SUPABASE_URL.startsWith("https://") &&
      !SUPABASE_URL.includes("YOUR_PROJECT_ID") &&
      ANON_KEY.length > 20 &&
      !ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY")
    );
  }

  function readLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : clone(fallback);
    } catch {
      return clone(fallback);
    }
  }

  function writeLocal(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function getLastError() {
    return state.lastError;
  }

  async function restRequest(endpoint, options = {}) {
    if (!isConfigured()) {
      throw new Error("Supabase credentials are not set in store.js yet.");
    }
    const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    const url = `${SUPABASE_URL}/rest/v1${cleanEndpoint}`;
    const res = await fetch(url, {
      ...options,
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(`Supabase (${res.status}): ${bodyText || res.statusText}`);
    }

    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  function fromDbProduct(row) {
    const oldVal =
      row.old_price !== null && row.old_price !== undefined && Number(row.old_price) > 0
        ? Number(row.old_price)
        : undefined;
    const priceVal = Number(row.price || 0);
    const hasOffer = Boolean(oldVal && oldVal > priceVal && priceVal > 0);
    const offerDesc = String(row.offer_description ?? row.offerDescription ?? "").trim();
    const volPricing =
      row.volume_pricing && typeof row.volume_pricing === "object" && !Array.isArray(row.volume_pricing)
        ? row.volume_pricing
        : (row.volumePricing && typeof row.volumePricing === "object" && !Array.isArray(row.volumePricing)
            ? row.volumePricing
            : {});

    return {
      id: String(row.id),
      title: String(row.title || ""),
      category: String(row.category || ""),
      tag: String(row.tag || row.category || ""),
      price: priceVal,
      oldPrice: hasOffer ? oldVal : undefined,
      offerActive: hasOffer,
      offerDescription: offerDesc,
      volumePricing: volPricing,
      description: String(row.description || ""),
      sizes: Array.isArray(row.sizes) ? row.sizes : ["S", "M", "L", "XL"],
      colors: Array.isArray(row.colors) ? row.colors : [],
      images: Array.isArray(row.images) ? row.images : [],
      image: String(row.image || ""),
      inventory: row.inventory && typeof row.inventory === "object" && !Array.isArray(row.inventory) ? row.inventory : {}
    };
  }

  function toDbProduct(p, includeExtraCols = true) {
    const cleanColors = Array.isArray(p.colors) ? p.colors : [];
    const cleanImages = Array.isArray(p.images) && p.images.length
      ? p.images
      : [...new Set(cleanColors.map((c) => c && c.img).filter(Boolean))];
    const mainImg = String(p.image || cleanImages[0] || "");
    const priceNum = Number(p.price || 0);
    const oldNum = p.oldPrice !== undefined && p.oldPrice !== null && p.oldPrice !== "" ? Number(p.oldPrice) : null;

    const payload = {
      id: String(p.id || uid("p")),
      title: String(p.title || "").trim(),
      category: String(p.category || "").trim().toUpperCase(),
      tag: String(p.tag || p.category || "").trim().toUpperCase(),
      price: priceNum,
      old_price: oldNum && oldNum > priceNum ? oldNum : null,
      description: String(p.description || "").trim(),
      sizes: Array.isArray(p.sizes) && p.sizes.length ? p.sizes : ["S", "M", "L", "XL"],
      colors: cleanColors,
      images: cleanImages,
      image: mainImg,
      inventory: p.inventory && typeof p.inventory === "object" && !Array.isArray(p.inventory) ? p.inventory : {}
    };

    if (includeExtraCols) {
      payload.offer_description = String(p.offerDescription ?? p.offer_description ?? "").trim();
      payload.volume_pricing =
        p.volumePricing && typeof p.volumePricing === "object" && !Array.isArray(p.volumePricing)
          ? p.volumePricing
          : {};
    }

    return payload;
  }

  function fromDbOrder(row) {
    return {
      id: String(row.id),
      code: String(row.code),
      at: row.created_at || new Date().toISOString(),
      status: String(row.status || "new"),
      name: String(row.name || ""),
      phone: String(row.phone || ""),
      email: String(row.email || ""),
      address: String(row.address || ""),
      payment: String(row.payment || "Cash on Delivery (COD)"),
      total: Number(row.total || 0),
      items: Array.isArray(row.items) ? row.items : []
    };
  }

  function normalizeSettings(raw) {
    const s = raw || {};
    const rawCats = s.categories ?? s.shipping?.categories;
    const rawCatImgs = s.category_images ?? s.categoryImages;
    const singleHero = String(s.hero_image ?? s.heroImage ?? "").trim();
    const rawSlides = s.hero_slides ?? s.heroSlides;
    const heroSlides = normalizeHeroSlides(rawSlides, singleHero);
    const resolvedHero = singleHero || heroSlides[0]?.image || "";
    const supportPhone = normalizeSupportPhone(s.support_phone ?? s.supportPhone);
    const rawPromo = s.promo_bar ?? s.promoBar;
    const rawVideos = s.product_videos ?? s.productVideos;

    return {
      heroImage: resolvedHero,
      heroSlides,
      promoBar: normalizePromoBar(rawPromo),
      productVideos: normalizeProductVideos(rawVideos),
      categories: normalizeCategories(rawCats),
      categoryImages: normalizeCategoryImages(rawCatImgs),
      supportPhone,
      payments: Array.isArray(s.payments) && s.payments.length ? s.payments : clone(DEFAULT_SETTINGS.payments),
      shipping: {
        defaultFee: Number(s.shipping?.defaultFee ?? DEFAULT_SETTINGS.shipping.defaultFee),
        freeFrom: Number(s.shipping?.freeFrom ?? DEFAULT_SETTINGS.shipping.freeFrom),
        areas: {
          Cairo: Number(s.shipping?.areas?.Cairo ?? DEFAULT_SETTINGS.shipping.areas.Cairo),
          Giza: Number(s.shipping?.areas?.Giza ?? DEFAULT_SETTINGS.shipping.areas.Giza),
          Alexandria: Number(s.shipping?.areas?.Alexandria ?? DEFAULT_SETTINGS.shipping.areas.Alexandria),
          Other: Number(s.shipping?.areas?.Other ?? DEFAULT_SETTINGS.shipping.areas.Other)
        }
      },
      discounts: Array.isArray(s.discounts) ? s.discounts : clone(DEFAULT_SETTINGS.discounts)
    };
  }

  async function init(seedProducts = []) {
    state.lastError = "";
    const localProds = readLocal(LOCAL_KEYS.products, seedProducts || []);
    state.products = localProds;
    state.orders = readLocal(LOCAL_KEYS.orders, []);
    state.users = readLocal(LOCAL_KEYS.users, []);
    const localSettings = readLocal(LOCAL_KEYS.settings, DEFAULT_SETTINGS);
    state.settings = normalizeSettings(localSettings);

    if (!isConfigured()) return true;

    try {
      const [dbProds, dbOrders, dbSettings] = await Promise.all([
        restRequest("/products?select=*&order=created_at.asc"),
        restRequest("/orders?select=*&order=created_at.desc"),
        restRequest("/settings?id=eq.main&select=*")
      ]);

      if (Array.isArray(dbProds)) {
        const localById = new Map(localProds.map((lp) => [String(lp.id), lp]));
        state.products = dbProds.map((row) => {
          const mapped = fromDbProduct(row);
          const localMatch = localById.get(String(mapped.id));
          if (!mapped.offerDescription && localMatch?.offerDescription) {
            mapped.offerDescription = String(localMatch.offerDescription).trim();
          }
          const hasDbVol = mapped.volumePricing && Object.keys(mapped.volumePricing).length > 0;
          const hasLocalVol = localMatch?.volumePricing && Object.keys(localMatch.volumePricing).length > 0;
          if (!hasDbVol && hasLocalVol) {
            mapped.volumePricing = clone(localMatch.volumePricing);
          }
          return mapped;
        });
        writeLocal(LOCAL_KEYS.products, state.products);
      }

      state.orders = Array.isArray(dbOrders) ? dbOrders.map(fromDbOrder) : [];
      writeLocal(LOCAL_KEYS.orders, state.orders);

      if (Array.isArray(dbSettings) && dbSettings[0]) {
        const row = dbSettings[0];
        const localSavedCats = localSettings?.categories;
        const localCatImgs = normalizeCategoryImages(localSettings?.categoryImages);
        const dbCatImgs = normalizeCategoryImages(row.category_images ?? row.categoryImages);
        const mergedCatImgs = { ...localCatImgs, ...dbCatImgs };

        const localSlides = normalizeHeroSlides(localSettings?.heroSlides, localSettings?.heroImage || "");
        const dbSlidesRaw = row.hero_slides ?? row.heroSlides;
        const hasExplicitDbSlides = Array.isArray(dbSlidesRaw);
        const dbSlides = normalizeHeroSlides(dbSlidesRaw, row.hero_image || "");
        const mergedSlides = hasExplicitDbSlides
          ? (hasAnySlideData(dbSlides) ? dbSlides : (hasAnySlideData(localSlides) ? localSlides : dbSlides))
          : (hasAnySlideData(localSlides) ? localSlides : dbSlides);

        const hasDbPromo = Array.isArray(row.promo_bar ?? row.promoBar) && (row.promo_bar ?? row.promoBar).length > 0;
        const mergedPromo = hasDbPromo
          ? (row.promo_bar ?? row.promoBar)
          : (localSettings?.promoBar || DEFAULT_PROMO_BAR);

        const hasDbVideos = Array.isArray(row.product_videos ?? row.productVideos) && (row.product_videos ?? row.productVideos).length > 0;
        const mergedVideos = hasDbVideos
          ? (row.product_videos ?? row.productVideos)
          : (localSettings?.productVideos || []);

        const mergedRaw = {
          ...row,
          heroSlides: mergedSlides,
          promoBar: mergedPromo,
          productVideos: mergedVideos,
          categories: Array.isArray(row.categories) && row.categories.length
            ? row.categories
            : (Array.isArray(localSavedCats) && localSavedCats.length ? localSavedCats : DEFAULT_CATEGORIES),
          categoryImages: mergedCatImgs,
          supportPhone: row.support_phone || row.supportPhone || localSettings?.supportPhone || DEFAULT_SUPPORT_PHONE
        };
        state.settings = normalizeSettings(mergedRaw);
        writeLocal(LOCAL_KEYS.settings, state.settings);
      }
    } catch (err) {
      state.lastError = err && err.message ? err.message : "Failed to sync with Supabase.";
    }
    return true;
  }

  function getProducts() {
    return state.products;
  }

  async function saveProducts(list) {
    state.lastError = "";
    const cleanList = Array.isArray(list) ? list : [];
    state.products = cleanList;
    writeLocal(LOCAL_KEYS.products, cleanList);

    if (!isConfigured()) return true;

    const remoteRows = await restRequest("/products?select=id");
    const remoteIds = new Set((remoteRows || []).map((r) => String(r.id)));
    const localIds = new Set(cleanList.map((p) => String(p.id)));

    for (const id of remoteIds) {
      if (!localIds.has(id)) {
        await restRequest(`/products?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      }
    }

    if (cleanList.length) {
      try {
        await restRequest("/products?on_conflict=id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: JSON.stringify(cleanList.map((p) => toDbProduct(p, true)))
        });
      } catch {
        await restRequest("/products?on_conflict=id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: JSON.stringify(cleanList.map((p) => toDbProduct(p, false)))
        });
      }
    }
    return true;
  }

  function getCategories() {
    return normalizeCategories(state.settings?.categories);
  }

  function getCategoryImages() {
    return normalizeCategoryImages(state.settings?.categoryImages);
  }

  async function saveCategories(nextCats, nextCatImages = null) {
    const cleanCats = normalizeCategories(nextCats);
    const mergedCatImgs = {
      ...normalizeCategoryImages(state.settings?.categoryImages),
      ...(nextCatImages && typeof nextCatImages === "object" ? normalizeCategoryImages(nextCatImages) : {})
    };
    const prunedCatImgs = {};
    for (const cat of cleanCats) {
      if (mergedCatImgs[cat]) prunedCatImgs[cat] = mergedCatImgs[cat];
    }
    return saveSettings({
      ...state.settings,
      categories: cleanCats,
      categoryImages: prunedCatImgs
    });
  }

  function getSettings() {
    return state.settings;
  }

  async function saveSettings(nextSettings) {
    state.lastError = "";
    const merged = normalizeSettings({
      ...state.settings,
      ...(nextSettings || {})
    });
    state.settings = merged;
    writeLocal(LOCAL_KEYS.settings, merged);

    if (!isConfigured()) return true;

    const fullPayload = {
      id: "main",
      hero_image: merged.heroImage || merged.heroSlides?.[0]?.image || "",
      hero_slides: merged.heroSlides,
      promo_bar: merged.promoBar,
      product_videos: merged.productVideos,
      categories: merged.categories,
      category_images: merged.categoryImages,
      support_phone: merged.supportPhone,
      payments: merged.payments,
      shipping: merged.shipping,
      discounts: merged.discounts,
      updated_at: new Date().toISOString()
    };

    const tryPost = async (payloadObj) => {
      await restRequest("/settings?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify([payloadObj])
      });
    };

    try {
      await tryPost(fullPayload);
      return true;
    } catch (err) {
      const msg = err && err.message ? err.message : "";
      const stripped = { ...fullPayload };
      if (msg.includes("support_phone")) delete stripped.support_phone;
      if (msg.includes("category_images")) delete stripped.category_images;
      if (msg.includes("promo_bar")) delete stripped.promo_bar;
      if (msg.includes("product_videos")) delete stripped.product_videos;
      if (Object.keys(stripped).length !== Object.keys(fullPayload).length) {
        try {
          await tryPost(stripped);
          return true;
        } catch (fallbackErr) {
          const fbMsg = fallbackErr && fallbackErr.message ? fallbackErr.message : "Failed to save settings to Supabase.";
          state.lastError = fbMsg;
          throw new Error(fbMsg);
        }
      }
      const errMsg = msg || "Failed to save settings to Supabase.";
      state.lastError = errMsg;
      throw new Error(errMsg);
    }
  }

  async function uploadImage(input, folder = "products") {
    if (!input) return "";
    if (!isConfigured()) return typeof input === "string" ? input : "";

    let blob;
    let ext = "jpg";

    if (typeof input === "string" && input.startsWith("data:")) {
      const commaIdx = input.indexOf(",");
      const meta = input.slice(0, commaIdx);
      const b64 = input.slice(commaIdx + 1);
      const mimeMatch = /data:(.*?);/.exec(meta);
      const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
      ext = (mime.split("/")[1] || "jpg").replace("jpeg", "jpg");
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      blob = new Blob([bytes], { type: mime });
    } else if (input instanceof File || input instanceof Blob) {
      blob = input;
      if (input.name && input.name.includes(".")) {
        ext = input.name.split(".").pop().toLowerCase();
      } else if (input.type && input.type.includes("/")) {
        ext = input.type.split("/")[1].replace("jpeg", "jpg");
      }
    } else {
      return String(input);
    }

    const safeFolder = String(folder || "uploads").replace(/[^a-zA-Z0-9_-]/g, "");
    const objectPath = `${safeFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`;

    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "Content-Type": blob.type || "image/jpeg",
        "x-upsert": "true"
      },
      body: blob
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`Storage upload (${res.status}): ${errBody || res.statusText}`);
    }

    return `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/${objectPath}`;
  }

  async function uploadVideo(fileOrBlob, folder = "videos") {
    if (!fileOrBlob) return "";
    if (!isConfigured()) {
      return fileOrBlob instanceof Blob ? URL.createObjectURL(fileOrBlob) : String(fileOrBlob);
    }
    const blob = fileOrBlob;
    let ext = "mp4";
    if (blob.name && blob.name.includes(".")) {
      ext = blob.name.split(".").pop().toLowerCase();
    } else if (blob.type && blob.type.includes("/")) {
      ext = blob.type.split("/")[1];
    }
    const safeFolder = String(folder || "videos").replace(/[^a-zA-Z0-9_-]/g, "");
    const objectPath = `${safeFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`;

    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "Content-Type": blob.type || "video/mp4",
        "x-upsert": "true"
      },
      body: blob
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`Video upload (${res.status}): ${errBody || res.statusText}`);
    }

    return `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/${objectPath}`;
  }

  async function getAdminData() {
    if (isConfigured()) await init(state.products);
    return {
      products: state.products,
      orders: state.orders,
      users: state.users,
      settings: state.settings,
      categories: getCategories(),
      categoryImages: getCategoryImages(),
      lastError: state.lastError
    };
  }

  async function createDemoOrder(payload = {}) {
    const hasFullOrder = Boolean(
      payload && (payload.customerName || payload.phone || payload.address || payload.governorate || Array.isArray(payload.items))
    );

    let itemsList = [];
    if (Array.isArray(payload.items) && payload.items.length) {
      itemsList = payload.items.map((it) => ({
        title: it.title || it.name || "Product",
        colorName: it.colorName || "Default",
        size: it.size || "ONE SIZE",
        qty: Math.max(1, Number(it.qty || 1)),
        price: Number(it.price || 0),
        img: it.img || it.image || ""
      }));
    } else {
      const qty = Math.max(1, Number(payload.qty || 1));
      const price = Number(payload.price || 0);
      itemsList = [
        {
          title: payload.title || payload.name || "Product",
          colorName: payload.colorName || "Default",
          size: payload.size || "ONE SIZE",
          qty,
          price,
          img: payload.img || payload.image || ""
        }
      ];
    }

    const computedTotal =
      payload.total !== undefined && payload.total !== null
        ? Number(payload.total || 0)
        : itemsList.reduce((sum, it) => sum + Number(it.price || 0) * Number(it.qty || 1), 0);

    const govPart = String(payload.governorate || "").trim();
    const addrPart = String(payload.address || "").trim();
    const combinedAddress =
      govPart && addrPart
        ? `${govPart} - ${addrPart}`
        : govPart || addrPart || (hasFullOrder ? "" : "Maadi, Cairo");

    const order = {
      id: uid("ord"),
      code: String(payload.orderNumber || payload.code || ("ORD-" + Math.floor(100000 + Math.random() * 900000))),
      at: payload.createdAt || new Date().toISOString(),
      status: String(payload.status || "new"),
      name: String(payload.customerName || payload.name || (hasFullOrder ? "" : "Demo Customer")).trim(),
      phone: String(payload.phone || (hasFullOrder ? "" : "01000000000")).trim(),
      email: String(payload.email || "").trim(),
      address: combinedAddress,
      payment: String(payload.payment || "Cash on Delivery (COD)").trim(),
      total: computedTotal,
      items: itemsList
    };

    const filteredExisting = state.orders.filter((o) => o.code !== order.code);
    state.orders = [order, ...filteredExisting];
    writeLocal(LOCAL_KEYS.orders, state.orders);

    if (isConfigured()) {
      try {
        await restRequest("/orders", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify([
            {
              id: order.id,
              code: order.code,
              status: order.status,
              name: order.name,
              phone: order.phone,
              email: order.email,
              address: order.address,
              payment: order.payment,
              total: order.total,
              items: order.items,
              created_at: order.at
            }
          ])
        });
      } catch (err) {
        state.lastError = err && err.message ? err.message : "Failed to save order to Supabase.";
      }
    }
    return order;
  }

  async function updateOrder(code, patch) {
    state.orders = state.orders.map((o) => (o.code === code ? { ...o, ...(patch || {}) } : o));
    writeLocal(LOCAL_KEYS.orders, state.orders);

    if (isConfigured() && patch && patch.status) {
      await restRequest(`/orders?code=eq.${encodeURIComponent(code)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: patch.status })
      });
    }
    return true;
  }

  async function deleteOrder(code) {
    state.orders = state.orders.filter((o) => o.code !== code);
    writeLocal(LOCAL_KEYS.orders, state.orders);

    if (isConfigured()) {
      await restRequest(`/orders?code=eq.${encodeURIComponent(code)}`, { method: "DELETE" });
    }
    return true;
  }

  async function exportAll() {
    return JSON.stringify(
      {
        products: state.products,
        orders: state.orders,
        settings: state.settings,
        exportedAt: new Date().toISOString()
      },
      null,
      2
    );
  }

  return {
    init,
    uid,
    getLastError,
    uploadImage,
    uploadVideo,
    getProducts,
    saveProducts,
    getCategories,
    getCategoryImages,
    saveCategories,
    getSettings,
    saveSettings,
    getAdminData,
    createDemoOrder,
    updateOrder,
    deleteOrder,
    exportAll
  };
})();

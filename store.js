window.STARK_DB = (() => {
  // حط رابط المشروع ومفتاح anon public من Supabase هنا
  const RAW_SUPABASE_URL = "https://qvtndcwtawnskuhhojzm.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_lmzdir_e0M_caIFC8Pvuzg_FmY4OkOl";
  const STORAGE_BUCKET = "stark-media";

  const SUPABASE_URL = String(RAW_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const ANON_KEY = String(SUPABASE_ANON_KEY || "").trim();

  const LOCAL_KEYS = {
    products: "stark_products_v1",
    orders: "stark_orders_v1",
    users: "stark_users_v1",
    settings: "stark_settings_v1"
  };

  const DEFAULT_SETTINGS = {
    heroImage: "",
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
    const oldVal = row.old_price !== null && row.old_price !== undefined && Number(row.old_price) > 0
      ? Number(row.old_price)
      : undefined;
    const priceVal = Number(row.price || 0);
    const hasOffer = Boolean(oldVal && oldVal > priceVal && priceVal > 0);

    return {
      id: String(row.id),
      title: String(row.title || ""),
      category: String(row.category || ""),
      tag: String(row.tag || row.category || ""),
      price: priceVal,
      oldPrice: hasOffer ? oldVal : undefined,
      offerActive: hasOffer,
      description: String(row.description || ""),
      sizes: Array.isArray(row.sizes) ? row.sizes : ["S", "M", "L", "XL"],
      colors: Array.isArray(row.colors) ? row.colors : [],
      images: Array.isArray(row.images) ? row.images : [],
      image: String(row.image || ""),
      inventory: row.inventory && typeof row.inventory === "object" && !Array.isArray(row.inventory) ? row.inventory : {}
    };
  }

  function toDbProduct(p) {
    const cleanColors = Array.isArray(p.colors) ? p.colors : [];
    const cleanImages = Array.isArray(p.images) && p.images.length
      ? p.images
      : [...new Set(cleanColors.map((c) => c && c.img).filter(Boolean))];
    const mainImg = String(p.image || cleanImages[0] || "");
    const priceNum = Number(p.price || 0);
    const oldNum = p.oldPrice !== undefined && p.oldPrice !== null && p.oldPrice !== "" ? Number(p.oldPrice) : null;

    return {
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
    return {
      heroImage: String(s.hero_image ?? s.heroImage ?? ""),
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
    state.products = readLocal(LOCAL_KEYS.products, seedProducts || []);
    state.orders = readLocal(LOCAL_KEYS.orders, []);
    state.users = readLocal(LOCAL_KEYS.users, []);
    state.settings = normalizeSettings(readLocal(LOCAL_KEYS.settings, DEFAULT_SETTINGS));

    if (!isConfigured()) return true;

    try {
      const [dbProds, dbOrders, dbSettings] = await Promise.all([
        restRequest("/products?select=*&order=created_at.asc"),
        restRequest("/orders?select=*&order=created_at.desc"),
        restRequest("/settings?id=eq.main&select=*")
      ]);

      state.products = Array.isArray(dbProds) ? dbProds.map(fromDbProduct) : [];
      writeLocal(LOCAL_KEYS.products, state.products);

      state.orders = Array.isArray(dbOrders) ? dbOrders.map(fromDbOrder) : [];
      writeLocal(LOCAL_KEYS.orders, state.orders);

      if (Array.isArray(dbSettings) && dbSettings[0]) {
        state.settings = normalizeSettings(dbSettings[0]);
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
      await restRequest("/products?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify(cleanList.map(toDbProduct))
      });
    }
    return true;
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

    await restRequest("/settings?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify([
        {
          id: "main",
          hero_image: merged.heroImage || "",
          payments: merged.payments,
          shipping: merged.shipping,
          discounts: merged.discounts,
          updated_at: new Date().toISOString()
        }
      ])
    });
    return true;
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

  async function getAdminData() {
    if (isConfigured()) await init(state.products);
    return {
      products: state.products,
      orders: state.orders,
      users: state.users,
      settings: state.settings,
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
    getProducts,
    saveProducts,
    getSettings,
    saveSettings,
    getAdminData,
    createDemoOrder,
    updateOrder,
    deleteOrder,
    exportAll
  };
})();
```[cite: 9]

---

### 2. `admin.html`

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Admin — STARK</title>
  <meta name="robots" content="noindex,nofollow" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font: 14px/1.45 system-ui, Arial, sans-serif; background: #ffffff; color: #111111; }
    header { background: #111111; color: #ffffff; padding: 12px 16px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    header b { font-size: 16px; }
    nav { display: flex; gap: 6px; flex-wrap: wrap; flex: 1; }
    nav button { background: #262626; color: #e5e5e5; border: 0; padding: 8px 13px; border-radius: 8px; cursor: pointer; font: inherit; }
    nav button.on { background: #ffffff; color: #111111; font-weight: 600; }
    main { max-width: 1150px; margin: 0 auto; padding: 16px; }
    .card { background: #ffffff; border: 1px solid #e2e2de; border-radius: 12px; padding: 16px; margin-bottom: 14px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
    .stat b { display: block; font-size: 24px; }
    .stat span { color: #666666; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 8px; border-bottom: 1px solid #eeeeee; vertical-align: middle; font-size: 13px; }
    th { font-size: 11px; text-transform: uppercase; color: #666666; }
    input, select, textarea { padding: 8px 10px; border: 1px solid #cccccc; border-radius: 8px; font: inherit; background: #ffffff; color: #111111; max-width: 100%; }
    textarea { width: 100%; }
    button.b { background: #111111; color: #ffffff; border: 0; padding: 8px 14px; border-radius: 8px; cursor: pointer; font: inherit; font-weight: 600; }
    button.b.alt { background: #ffffff; color: #111111; border: 1px solid #bbbbbb; }
    button.b.red { background: #b91c1c; color: #ffffff; }
    button.b.grn { background: #15803d; color: #ffffff; }
    button.b.sm { padding: 6px 10px; font-size: 12px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; }
    .grid label { display: block; font-size: 11px; color: #666666; text-transform: uppercase; margin-bottom: 3px; }
    .grid input, .grid select { width: 100%; }
    .offer-box { border: 1px solid #e2e2de; border-radius: 10px; padding: 12px; background: #fafaf8; margin-top: 10px; }
    .offer-toggle-lbl { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .offer-badge-adm { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; margin-left: 6px; }
    .pill { display: inline-block; padding: 2px 9px; border-radius: 99px; font-size: 11px; font-weight: 700; background: #eeeeee; }
    .s-new { background: #fef3c7; }
    .s-confirmed { background: #dbeafe; }
    .s-shipped { background: #e9d5ff; }
    .s-delivered { background: #dcfce7; }
    .s-cancelled { background: #fee2e2; }
    .crow { display: flex; gap: 8px; align-items: center; margin: 8px 0; flex-wrap: wrap; }
    .crow img { width: 44px; height: 44px; object-fit: cover; border-radius: 6px; border: 1px solid #dddddd; background: #f4f4f2; }
    .thumb { width: 46px; height: 46px; object-fit: cover; border-radius: 6px; background: #f4f4f2; }
    .hero-preview { width: 100%; max-width: 420px; height: 150px; object-fit: cover; border-radius: 8px; border: 1px solid #dddddd; background: #f4f4f2; display: block; margin-top: 8px; }
    .stock-box { border: 1px solid #e2e2de; border-radius: 10px; padding: 12px; background: #fafaf8; margin-top: 12px; }
    .stock-input { width: 72px; text-align: center; padding: 6px 8px; }
    .ord { border: 1px solid #e2e2de; border-radius: 10px; padding: 12px; margin-bottom: 10px; background: #ffffff; }
    .ord-h { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
    .hide { display: none; }
    .msg { color: #b91c1c; font-size: 13px; font-weight: 600; min-height: 18px; margin-top: 10px; }
    .ok { color: #15803d; font-size: 13px; font-weight: 600; min-height: 18px; margin-top: 8px; }
    .warn { background: #f0fdf4; border: 1px solid #86efac; padding: 10px; border-radius: 8px; font-size: 12px; color: #14532d; }
  </style>
</head>
<body>
<div id="app">
  <header>
    <b>STARK · Admin</b>
    <nav id="nav">
      <button data-t="products" class="on">Products</button>
      <button data-t="orders">Orders</button>
      <button data-t="dash">Overview</button>
      <button data-t="customers">Customers</button>
      <button data-t="settings">Settings</button>
    </nav>
    <a href="index.html" style="color: #dddddd; text-decoration: none;">View store</a>
  </header>

  <main>
    <section id="t-dash" class="hide"></section>

    <section id="t-orders" class="hide">
      <div class="card">
        <div class="crow">
          <select id="oFilter">
            <option value="all">All orders</option>
            <option value="new">New</option>
            <option value="confirmed">Confirmed</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <input id="oSearch" placeholder="Search code, name, phone, address…" style="flex: 1" />
        </div>
      </div>
      <div id="oList"></div>
    </section>

    <section id="t-products">
      <div class="card">
        <div class="crow">
          <b>Products</b>
          <button class="b" id="newProd" type="button">+ Add product</button>
        </div>
        <div class="ok" id="pOk"></div>
        <div class="msg" id="pSyncErr"></div>
        <div style="overflow: auto"><table id="pTable"></table></div>
      </div>

      <div id="pForm" class="card hide">
        <h3 id="pFormTitle">Add product</h3>
        <div class="grid">
          <div><label>Name</label><input id="pTitle" /></div>
          <div><label>Category</label><input id="pCat" list="cats" placeholder="HOODIES" /><datalist id="cats"></datalist></div>
          <div><label>Price (EGP)</label><input id="pPrice" type="number" min="0" /></div>
          <div><label>Sizes (comma separated)</label><input id="pSizes" placeholder="S, M, L, XL" /></div>
        </div>

        <div class="offer-box">
          <div class="crow" style="margin: 0 0 8px;">
            <label class="offer-toggle-lbl">
              <input type="checkbox" id="pOfferActive" />
              <span>Offer Active (تفعيل العرض / الخصم)</span>
            </label>
          </div>
          <div class="grid">
            <div>
              <label>Offer Price (EGP — سعر العرض بعد الخصم)</label>
              <input id="pOfferPrice" type="number" min="0" placeholder="e.g. 450" />
            </div>
          </div>
        </div>

        <label style="font-size: 11px; color: #666; text-transform: uppercase; display: block; margin-top: 10px;">Description</label>
        <textarea id="pDesc" rows="3"></textarea>

        <div style="margin-top: 10px;">
          <b>Colors &amp; photos</b> <span style="color: #666; font-size: 12px;">(first color is the main photo — uploads to Supabase Storage)</span>
          <div id="pColors"></div>
          <button class="b alt sm" id="addColor" type="button">+ Add color</button>
        </div>

        <div class="stock-box">
          <b>Stock by color &amp; size</b> <span style="color: #666; font-size: 12px;">(enter available pieces per size)</span>
          <div class="crow">
            <input type="number" id="bulkQty" min="0" value="10" style="width: 90px;" />
            <button class="b alt sm" id="fillAllBtn" type="button">Fill all</button>
            <button class="b alt sm" id="refreshMatrixBtn" type="button">Update stock grid</button>
          </div>
          <div style="overflow: auto;" id="stockMatrixWrap"></div>
        </div>

        <div class="msg" id="pErr"></div>
        <div class="crow">
          <button class="b grn" id="pSave" type="button">Save product</button>
          <button class="b alt" id="pCancel" type="button">Cancel</button>
        </div>
      </div>
    </section>

    <section id="t-customers" class="hide">
      <div class="card" style="overflow: auto"><table id="cTable"></table></div>
    </section>

    <section id="t-settings" class="hide">
      <div class="card">
        <h3>Hero Banner Image</h3>
        <p style="color: #666; margin-top: 0;">Choose a path/URL or upload an image to Supabase Storage for the main hero banner.</p>
        <div class="crow">
          <input id="heroImgUrl" placeholder="e.g. images/hero.jpg or https://..." style="flex: 1; min-width: 220px;" />
          <input id="heroImgFile" type="file" accept="image/*" />
          <button class="b alt" id="heroImgClear" type="button">Use default gradient</button>
        </div>
        <div class="msg" id="heroErr"></div>
        <img id="heroPreview" class="hero-preview" alt="Hero preview" onerror="this.style.display='none'" />
      </div>

      <div class="card">
        <h3>Payment methods</h3>
        <div id="payList"></div>
        <div class="crow">
          <input id="payNew" placeholder="New method name" />
          <button class="b alt" id="payAdd" type="button">Add</button>
        </div>
      </div>

      <div class="card">
        <h3>Shipping</h3>
        <div class="grid">
          <div><label>Default fee (EGP)</label><input id="shipDefault" type="number" min="0"></div>
          <div><label>Free shipping from subtotal (EGP; 0 disables)</label><input id="shipFree" type="number" min="0"></div>
          <div><label>Cairo fee</label><input id="shipCairo" type="number" min="0"></div>
          <div><label>Giza fee</label><input id="shipGiza" type="number" min="0"></div>
          <div><label>Alexandria fee</label><input id="shipAlex" type="number" min="0"></div>
          <div><label>Other areas fee</label><input id="shipOther" type="number" min="0"></div>
        </div>
      </div>

      <div class="card">
        <h3>Discount codes</h3>
        <p>One code per line: CODE,TYPE,VALUE,MIN_SUBTOTAL,ACTIVE. TYPE is percent or fixed; ACTIVE is true/false.</p>
        <textarea id="discountsText" rows="5" placeholder="STARK10,percent,10,1000,true"></textarea>
      </div>

      <div class="card">
        <div class="crow"><button class="b grn" id="saveAllSettings" type="button">Save all settings</button></div>
      </div>

      <div class="card">
        <h3>Backup</h3>
        <p class="warn">Connected to Supabase database &amp; storage with local cache fallback.</p>
        <div class="crow"><button class="b alt" id="exp" type="button">Export JSON</button></div>
      </div>
    </section>
  </main>
</div>

<script src="store.js"></script>
<script>
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const EGP = (n) => Number(n || 0).toLocaleString() + " EGP";

let products = [], orders = [], users = [], editingId = null, colors = [], payments = [], heroImage = "", currentInv = {};

async function refresh() {
  const d = await STARK_DB.getAdminData();
  products = d.products || [];
  orders = d.orders || [];
  users = d.users || [];
  $("pSyncErr").textContent = d.lastError ? ("Supabase notice: " + d.lastError) : "";
  render();
}

function render() {
  dash();
  ordersView();
  prodTable();
  customers();
  loadSettingsUI();
}

function dash() {
  const live = orders.filter((x) => x.status !== "cancelled");
  const count = (s) => orders.filter((x) => x.status === s).length;
  $("t-dash").innerHTML = `
    <div class="stats">
      <div class="card stat"><b>${count("new")}</b><span>New orders to handle</span></div>
      <div class="card stat"><b>${count("shipped")}</b><span>Shipped</span></div>
      <div class="card stat"><b>${orders.length}</b><span>Total orders</span></div>
      <div class="card stat"><b>${EGP(live.reduce((s, x) => s + Number(x.total || 0), 0))}</b><span>Revenue (excl. cancelled)</span></div>
      <div class="card stat"><b>${users.length}</b><span>Customers</span></div>
      <div class="card stat"><b>${products.length}</b><span>Products</span></div>
    </div>
    <div class="card"><b>Latest orders</b><table>${
      orders.slice(0, 5).map((x) =>
        `<tr><td>${esc(x.code)}</td><td>${esc(x.name)}</td><td>${EGP(x.total)}</td><td><span class="pill s-${esc(x.status)}">${esc(x.status)}</span></td></tr>`
      ).join("") || "<tr><td>No orders yet.</td></tr>"
    }</table></div>`;
}

function ordersView() {
  const f = $("oFilter").value;
  const q = $("oSearch").value.trim().toLowerCase();
  const list = orders.filter((o) =>
    (f === "all" || o.status === f) &&
    (!q || [o.code, o.name, o.phone, o.email, o.address].join(" ").toLowerCase().includes(q))
  );
  $("oList").innerHTML = list.map((o) => `
    <div class="ord">
      <div class="ord-h"><div><b>${esc(o.code)}</b> · ${new Date(o.at).toLocaleString()}</div><span class="pill s-${esc(o.status)}">${esc(o.status)}</span></div>
      <div style="margin:8px 0"><b>${esc(o.name)}</b> · ${esc(o.phone)}${o.email ? " · " + esc(o.email) : ""}<br>${esc(o.address)}</div>
      <table>${(o.items || []).map((i) =>
        `<tr><td style="width:54px"><img class="thumb" src="${esc(i.img)}" onerror="this.style.visibility='hidden'"></td><td>${esc(i.title)}<br><span style="color:#666">${esc(i.colorName)} · ${esc(i.size)}</span></td><td>x${i.qty}</td><td>${EGP(i.price * i.qty)}</td></tr>`
      ).join("")}</table>
      <div class="ord-h" style="margin-top:8px">
        <div>Payment: <b>${esc(o.payment || "—")}</b> · Total: <b>${EGP(o.total)}</b></div>
        <div class="crow">
          ${o.status === "new" ? `<button class="b alt" data-st="confirmed" data-c="${esc(o.code)}">Confirm</button>` : ""}
          ${["new", "confirmed"].includes(o.status) ? `<button class="b grn" data-st="shipped" data-c="${esc(o.code)}">Ship</button>` : ""}
          ${o.status === "shipped" ? `<button class="b grn" data-st="delivered" data-c="${esc(o.code)}">Delivered</button>` : ""}
          ${!["delivered", "cancelled"].includes(o.status) ? `<button class="b red" data-st="cancelled" data-c="${esc(o.code)}">Cancel</button>` : ""}
          <button class="b alt" data-del="${esc(o.code)}">Delete</button>
        </div>
      </div>
    </div>`).join("") || '<div class="card">No orders.</div>';
}

function getPriceCellHTML(p) {
  const hasOffer = Boolean(p.oldPrice && Number(p.oldPrice) > Number(p.price));
  if (!hasOffer) return EGP(p.price);
  return `${EGP(p.price)} <s style="color:#888">${EGP(p.oldPrice)}</s><span class="offer-badge-adm">OFFER</span>`;
}

function prodTable() {
  $("cats").innerHTML = [...new Set(products.map((p) => p.category))].map((c) => `<option value="${esc(c)}">`).join("");
  $("pTable").innerHTML =
    "<tr><th></th><th>Name</th><th>Category</th><th>Price</th><th>Sizes</th><th>Colors</th><th></th></tr>" +
    products.map((p) =>
      `<tr><td><img class="thumb" src="${esc(p.image)}" onerror="this.style.visibility='hidden'"></td><td>${esc(p.title)}</td><td>${esc(p.category)}</td><td>${getPriceCellHTML(p)}</td><td>${esc((p.sizes || []).join(", "))}</td><td>${(p.colors || []).length}</td><td class="crow"><button class="b alt" data-e="${esc(p.id)}">Edit</button><button class="b red" data-d="${esc(p.id)}">Delete</button></td></tr>`
    ).join("");
}

function customers() {
  $("cTable").innerHTML =
    "<tr><th>Name</th><th>Email</th><th>Phone</th><th>Address</th><th>Orders</th><th>Joined</th></tr>" +
    users.map((u) =>
      `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.phone)}</td><td>${esc(u.address)}</td><td>${orders.filter((x) => x.userId === u.id).length}</td><td>${u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</td></tr>`
    ).join("");
}

function getParsedSizes() {
  return [...new Set($("pSizes").value.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean))];
}

function renderStockMatrix() {
  const sizes = getParsedSizes();
  const activeColors = colors.filter((c) => c.name && c.name.trim());
  const wrap = $("stockMatrixWrap");
  if (!wrap) return;

  if (!sizes.length || !activeColors.length) {
    wrap.innerHTML = `<p style="color:#666;font-size:12px;margin-top:8px;">Enter color names and sizes, then tap "Update stock grid" if needed.</p>`;
    return;
  }

  const headCells = `<th>Color</th>` + sizes.map((s) => `<th>${esc(s)}</th>`).join("") + `<th>Row Fill</th>`;
  const rows = activeColors.map((c, rIdx) => {
    const cname = c.name.trim();
    const cells = sizes.map((sz) => {
      const k = `${cname}::${sz}`;
      const val = Number(currentInv[k] ?? 0);
      return `<td><input type="number" min="0" class="stock-input" data-k="${esc(k)}" value="${val}"></td>`;
    }).join("");
    return `<tr><td><b>${esc(cname)}</b></td>${cells}<td><button type="button" class="b alt sm fill-row-btn" data-row="${rIdx}">Fill row</button></td></tr>`;
  }).join("");

  wrap.innerHTML = `<table><thead><tr>${headCells}</tr></thead><tbody>${rows}</tbody></table>`;

  wrap.querySelectorAll(".stock-input").forEach((inp) => {
    inp.addEventListener("input", () => {
      currentInv[inp.dataset.k] = Math.max(0, Number(inp.value || 0));
    });
  });

  wrap.querySelectorAll(".fill-row-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cname = activeColors[Number(btn.dataset.row)]?.name.trim();
      const qty = Math.max(0, Number($("bulkQty").value || 0));
      if (!cname) return;
      sizes.forEach((sz) => {
        currentInv[`${cname}::${sz}`] = qty;
      });
      renderStockMatrix();
    });
  });
}

function syncInventoryFromDOM() {
  const wrap = $("stockMatrixWrap");
  if (!wrap) return;
  wrap.querySelectorAll(".stock-input").forEach((inp) => {
    currentInv[inp.dataset.k] = Math.max(0, Number(inp.value || 0));
  });
}

$("fillAllBtn").onclick = () => {
  const qty = Math.max(0, Number($("bulkQty").value || 0));
  const sizes = getParsedSizes();
  const activeColors = colors.filter((c) => c.name && c.name.trim());
  activeColors.forEach((c) => {
    const cname = c.name.trim();
    sizes.forEach((sz) => {
      currentInv[`${cname}::${sz}`] = qty;
    });
  });
  renderStockMatrix();
};

$("refreshMatrixBtn").onclick = () => {
  syncInventoryFromDOM();
  renderStockMatrix();
};

function updateHeroPreview() {
  const prev = $("heroPreview");
  if (!prev) return;
  if (heroImage) {
    prev.src = heroImage;
    prev.style.display = "block";
  } else {
    prev.removeAttribute("src");
    prev.style.display = "none";
  }
}

function loadSettingsUI() {
  const st = STARK_DB.getSettings();
  heroImage = st.heroImage || "";
  $("heroImgUrl").value = heroImage.startsWith("data:") ? "" : heroImage;
  updateHeroPreview();

  payments = (st.payments || []).map((p) => ({ ...p }));
  drawPays();

  const sh = st.shipping || {};
  $("shipDefault").value = sh.defaultFee ?? 60;
  $("shipFree").value = sh.freeFrom ?? 2000;
  $("shipCairo").value = sh.areas?.Cairo ?? 60;
  $("shipGiza").value = sh.areas?.Giza ?? 70;
  $("shipAlex").value = sh.areas?.Alexandria ?? 90;
  $("shipOther").value = sh.areas?.Other ?? 100;
  $("discountsText").value = (st.discounts || []).map((d) => [d.code, d.type, d.value, d.minSubtotal || 0, !!d.active].join(",")).join("\n");
}

function drawPays() {
  $("payList").innerHTML = payments.map((p, i) =>
    `<div class="crow"><label><input type="checkbox" data-pi="${i}" ${p.enabled ? "checked" : ""}> ${esc(p.label)}</label></div>`
  ).join("");
}

function compressImage(file, maxDim, quality, cb) {
  const rd = new FileReader();
  rd.onload = () => {
    const im = new Image();
    im.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(im.width, im.height));
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(im.width * scale));
      cv.height = Math.max(1, Math.round(im.height * scale));
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      cb(cv.toDataURL("image/jpeg", quality));
    };
    im.src = rd.result;
  };
  rd.readAsDataURL(file);
}

function editP(id) {
  editingId = id;
  $("pOk").textContent = "";
  const p = products.find((x) => x.id === id) || {
    title: "",
    category: "",
    price: "",
    oldPrice: "",
    description: "",
    sizes: ["S", "M", "L", "XL"],
    colors: [{ name: "", hex: "#111111", img: "" }],
    inventory: {}
  };
  const hasOffer = Boolean(p.oldPrice && Number(p.oldPrice) > Number(p.price) && Number(p.price) > 0);

  $("pFormTitle").textContent = id ? "Edit product" : "Add product";
  $("pTitle").value = p.title || "";
  $("pCat").value = p.category || "";
  $("pPrice").value = hasOffer ? Number(p.oldPrice) : (p.price || "");
  $("pOfferActive").checked = hasOffer;
  $("pOfferPrice").value = hasOffer ? Number(p.price) : "";
  $("pDesc").value = p.description || "";
  $("pSizes").value = (p.sizes || []).join(", ");
  currentInv = { ...(p.inventory || {}) };
  colors = (p.colors || []).map((c) => ({ ...c }));
  drawColors();
  renderStockMatrix();
  $("pErr").textContent = "";
  $("pForm").classList.remove("hide");
  $("pForm").scrollIntoView({ behavior: "smooth" });
}

function drawColors() {
  $("pColors").innerHTML = colors.map((c, i) => {
    const isData = typeof c.img === "string" && c.img.startsWith("data:");
    const urlVal = isData ? "" : (c.img || "");
    const placeholderText = isData ? "Uploaded image saved" : "Image URL or path";
    return `
      <div class="crow" data-i="${i}">
        <img src="${esc(c.img)}" onerror="this.style.visibility='hidden'">
        <input data-f="name" value="${esc(c.name)}" placeholder="Color name">
        <input data-f="hex" type="color" value="${esc(c.hex || "#111111")}">
        <input data-f="img" value="${esc(urlVal)}" placeholder="${esc(placeholderText)}" style="flex:1;min-width:140px">
        <input type="file" data-f="file" accept="image/*">
        <button class="b red" data-rm="${i}" type="button">×</button>
      </div>`;
  }).join("");
}

$("nav").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  document.querySelectorAll("#nav button").forEach((x) => x.classList.toggle("on", x === b));
  document.querySelectorAll("main>section").forEach((s) => s.classList.toggle("hide", s.id !== "t-" + b.dataset.t));
};

$("oFilter").onchange = $("oSearch").oninput = ordersView;
$("oList").onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  try {
    if (b.dataset.st) await STARK_DB.updateOrder(b.dataset.c, { status: b.dataset.st });
    else if (b.dataset.del && confirm("Delete this order permanently?")) await STARK_DB.deleteOrder(b.dataset.del);
    await refresh();
  } catch (x) {
    alert(x.message);
  }
};

$("newProd").onclick = () => editP(null);
$("pTable").onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.e) editP(b.dataset.e);
  if (b.dataset.d && confirm("Delete this product?")) {
    try {
      await STARK_DB.saveProducts(products.filter((p) => p.id !== b.dataset.d));
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  }
};

$("addColor").onclick = () => {
  colors.push({ name: "", hex: "#111111", img: "" });
  drawColors();
};

$("pColors").addEventListener("input", (e) => {
  const r = e.target.closest(".crow");
  if (!r) return;
  const idx = +r.dataset.i;
  const c = colors[idx];
  if (!c) return;
  const f = e.target.dataset.f;
  if (f === "name") {
    c.name = e.target.value;
  } else if (f === "hex") {
    c.hex = e.target.value;
  } else if (f === "img") {
    const val = e.target.value.trim();
    c.img = val;
    const prev = r.querySelector("img");
    if (prev) {
      prev.src = val;
      prev.style.visibility = val ? "visible" : "hidden";
    }
  }
});

$("pColors").addEventListener("change", (e) => {
  if (e.target.dataset.f !== "file" || !e.target.files || !e.target.files[0]) return;
  const i = +e.target.closest(".crow").dataset.i;
  $("pErr").textContent = "Uploading image to Supabase Storage...";
  compressImage(e.target.files[0], 900, 0.72, async (dataUrl) => {
    try {
      const publicUrl = await STARK_DB.uploadImage(dataUrl, "products");
      colors[i].img = publicUrl;
      $("pErr").textContent = "";
      drawColors();
    } catch (err) {
      $("pErr").textContent = err && err.message ? err.message : "Image upload failed.";
    }
  });
});

$("pColors").addEventListener("click", (e) => {
  const b = e.target.closest("[data-rm]");
  if (b && colors.length > 1) {
    colors.splice(+b.dataset.rm, 1);
    drawColors();
  }
});

$("pCancel").onclick = () => {
  $("pErr").textContent = "";
  $("pForm").classList.add("hide");
};

$("pSave").onclick = async () => {
  const er = $("pErr");
  const ok = $("pOk");
  er.textContent = "";
  ok.textContent = "";

  try {
    syncInventoryFromDOM();

    const title = $("pTitle").value.trim();
    const cat = $("pCat").value.trim().toUpperCase();
    const basePrice = Number($("pPrice").value);
    const offerActive = Boolean($("pOfferActive").checked);
    const offerPrice = Number($("pOfferPrice").value);
    const sizes = getParsedSizes();
    const cs = colors.filter((c) => (c.name && c.name.trim()) || c.img);

    if (!title || !cat) {
      er.textContent = "Name and category are required.";
      return;
    }
    if (!(basePrice > 0)) {
      er.textContent = "Enter a valid price greater than 0.";
      return;
    }
    if (offerActive && (!(offerPrice > 0) || offerPrice >= basePrice)) {
      er.textContent = "Offer price must be greater than 0 and lower than the original price.";
      return;
    }
    if (!sizes.length) {
      er.textContent = "Add at least one size.";
      return;
    }
    if (!cs.length || cs.some((c) => !c.name || !c.name.trim() || !c.img)) {
      er.textContent = "Every color needs a name and a photo URL or uploaded file.";
      return;
    }

    const finalPrice = offerActive ? offerPrice : basePrice;
    const finalOldPrice = offerActive ? basePrice : undefined;

    const uploadedColors = [];
    for (const c of cs) {
      let imgUrl = c.img;
      if (typeof imgUrl === "string" && imgUrl.startsWith("data:")) {
        imgUrl = await STARK_DB.uploadImage(imgUrl, "products");
      }
      uploadedColors.push({
        name: c.name.trim(),
        hex: c.hex || "#111111",
        img: imgUrl
      });
    }

    const p = {
      id: editingId || STARK_DB.uid("p"),
      title,
      category: cat,
      tag: cat,
      price: finalPrice,
      oldPrice: finalOldPrice,
      offerActive,
      description: $("pDesc").value.trim(),
      sizes,
      image: uploadedColors[0].img,
      images: [...new Set(uploadedColors.map((c) => c.img))],
      colors: uploadedColors,
      inventory: { ...currentInv }
    };

    const list = editingId ? products.map((x) => (x.id === editingId ? p : x)) : [...products, p];
    await STARK_DB.saveProducts(list);
    editingId = null;
    $("pForm").classList.add("hide");
    await refresh();
    ok.textContent = "Product and stock saved to Supabase successfully.";
  } catch (err) {
    er.textContent = err && err.message ? err.message : "Failed to save product.";
  }
};

$("heroImgUrl").oninput = () => {
  heroImage = $("heroImgUrl").value.trim();
  $("heroErr").textContent = "";
  updateHeroPreview();
};

$("heroImgFile").onchange = (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  $("heroErr").textContent = "Uploading hero image to Supabase Storage...";
  compressImage(file, 1400, 0.78, async (dataUrl) => {
    try {
      const publicUrl = await STARK_DB.uploadImage(dataUrl, "hero");
      heroImage = publicUrl;
      $("heroImgUrl").value = publicUrl;
      $("heroErr").textContent = "";
      updateHeroPreview();
    } catch (err) {
      $("heroErr").textContent = err && err.message ? err.message : "Hero upload failed.";
    }
  });
};

$("heroImgClear").onclick = () => {
  heroImage = "";
  $("heroImgUrl").value = "";
  $("heroImgFile").value = "";
  $("heroErr").textContent = "";
  updateHeroPreview();
};

$("payList").onchange = (e) => {
  if (e.target.dataset.pi !== undefined) payments[+e.target.dataset.pi].enabled = e.target.checked;
};

$("payAdd").onclick = () => {
  const label = $("payNew").value.trim();
  if (!label) return;
  payments.push({ id: STARK_DB.uid("pm"), label, enabled: false });
  $("payNew").value = "";
  drawPays();
};

$("saveAllSettings").onclick = async () => {
  try {
    const discounts = $("discountsText").value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).map((line) => {
      const [code, type, value, minSubtotal = 0, active = "true"] = line.split(",").map((x) => x.trim());
      return { code, type, value: Number(value), minSubtotal: Number(minSubtotal), active: active.toLowerCase() === "true" };
    });
    const settings = {
      heroImage,
      payments,
      shipping: {
        defaultFee: Number($("shipDefault").value),
        freeFrom: Number($("shipFree").value),
        areas: {
          Cairo: Number($("shipCairo").value),
          Giza: Number($("shipGiza").value),
          Alexandria: Number($("shipAlex").value),
          Other: Number($("shipOther").value)
        }
      },
      discounts
    };
    await STARK_DB.saveSettings(settings);
    alert("Settings saved to Supabase.");
  } catch (x) {
    alert(x.message);
  }
};

$("exp").onclick = async () => {
  const data = await STARK_DB.exportAll();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  a.download = "stark-backup.json";
  a.click();
  URL.revokeObjectURL(a.href);
};

(async () => {
  await STARK_DB.init([]);
  await refresh();
})();
</script>
</body>
</html>
```[cite: 5, 9]

---

### 3. `index.html`

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <title>STARK — More than clothes</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700;900&family=Permanent+Marker&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="style.css">
</head>
<body>

  <div class="site-intro" id="siteIntro" aria-label="Intro video">
    <video id="introVideo" src="intro.mp4" autoplay muted playsinline webkit-playsinline preload="auto"></video>
    <canvas id="introCanvas" aria-hidden="true"></canvas>
    <button type="button" class="intro-skip" id="skipIntroBtn">Skip Intro →</button>
  </div>

  <div class="topbar">
    <span>Free Shipping Over 2000 EGP</span>
    <span class="topbar-links">
      <a href="#trending">Shop</a>
      <i></i>
      <a href="#collection">Collection</a>
      <i></i>
      <a href="admin.html" class="admin-gate">Admin</a>
    </span>
  </div>

  <header class="header">
    <button class="icon-btn menu-btn" id="menuBtn" type="button" aria-label="Menu">
      <svg viewBox="0 0 24 24"><path d="M3 7h18M3 12h12M3 17h18"/></svg>
    </button>

    <nav class="nav nav-left" aria-label="Primary navigation">
      <a href="#hero" class="active">Home</a>
      <a href="#trending">Shop</a>
      <a href="#collection">Collections</a>
    </nav>

    <a href="#hero" class="logo">
      <img src="logo.png" alt="STARK" class="brand-logo-img" onload="this.nextElementSibling.style.display='none'" onerror="this.style.display='none'">
      <span class="brand-logo-text">STARK</span>
    </a>

    <nav class="nav nav-right" aria-label="Secondary navigation">
      <a href="#collection">About</a>
      <a href="admin.html" class="admin-gate">Admin</a>
    </nav>

    <div class="header-icons">
      <button class="icon-btn" id="searchToggleBtn" type="button" aria-label="Search">
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
      </button>
      <a class="icon-btn admin-gate" href="admin.html" aria-label="Admin Dashboard">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>
      </a>
      <button class="icon-btn cart" id="cartBtn" type="button" aria-label="Bag">
        <svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>
        <b id="cartCount">0</b>
      </button>
    </div>
  </header>

  <div class="search-bar" id="searchBar">
    <input type="search" id="searchInput" placeholder="Search products (STARK, Hublot, Hoodie)..." aria-label="Search products">
    <button type="button" id="clearSearchBtn" class="btn btn-dark small">Clear</button>
  </div>

  <aside class="drawer" id="drawer" aria-hidden="true">
    <div class="drawer-panel">
      <div class="drawer-head">
        <span class="logo drawer-logo">
          <img src="logo.png" alt="STARK" class="brand-logo-img" onload="this.nextElementSibling.style.display='none'" onerror="this.style.display='none'">
          <span class="brand-logo-text">STARK</span>
        </span>
        <button type="button" id="closeDrawer" aria-label="Close menu">×</button>
      </div>
      <a href="#hero" class="drawer-link">Home</a>
      <a href="#trending" class="drawer-link">Trending Now</a>
      <a href="#collection" class="drawer-link">Fall / Winter Collection</a>
      <a href="#newsletter" class="drawer-link">Newsletter</a>
      <a href="admin.html" class="drawer-link admin-gate">Admin Dashboard</a>
    </div>
  </aside>

  <section class="hero" id="hero">
    <div class="hero-bg" id="heroBg"></div>
    <div class="hero-content">
      <p class="eyebrow" id="heroEyebrow"></p>
      <h1 id="heroTitle"></h1>
      <p class="hero-sub" id="heroSub"></p>
      <a href="#trending" class="btn btn-light">
        SHOP NOW
        <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
      </a>
    </div>
    <a href="#trending" class="scroll-down">
      <span>Scroll Down ↓</span>
    </a>
    <div class="hero-controls">
      <button id="prev" type="button" aria-label="Previous slide">
        <svg viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>
      </button>
      <span class="counter"><b id="cur">01</b> / <span id="tot">03</span></span>
      <button id="next" type="button" aria-label="Next slide">
        <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
      </button>
    </div>
  </section>

  <section class="trending" id="trending">
    <div class="section-head">
      <div>
        <p class="eyebrow dark">BEST SELLERS</p>
        <h2>TRENDING NOW</h2>
      </div>
      <button type="button" class="view-all" id="viewAllBtn">View All →</button>
    </div>
    <div class="grid" id="productGrid"></div>
  </section>

  <section class="banner" id="collection">
    <div class="banner-bg" id="bannerBg"></div>
    <div class="banner-content">
      <p class="eyebrow">NEW COLLECTION</p>
      <h2>FALL / WINTER<br>COLLECTION</h2>
      <p>Upgrade your wardrobe with STARK.</p>
      <a href="#trending" class="btn btn-light small">EXPLORE COLLECTION →</a>
    </div>
  </section>

  <section class="features">
    <div>
      <svg viewBox="0 0 24 24"><path d="M2 6h12v10H2zM14 9h4l3 3v4h-7z"/><circle cx="6" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/></svg>
      <p><b>Free Shipping</b><span>Over 2000 EGP</span></p>
    </div>
    <div>
      <svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>
      <p><b>Secure Payment</b><span>100% Secure</span></p>
    </div>
    <div>
      <svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0116 0v2"/><rect x="3" y="14" width="4" height="6" rx="1"/><rect x="17" y="14" width="4" height="6" rx="1"/></svg>
      <p><b>24/7 Support</b><span>Always Here</span></p>
    </div>
    <div>
      <svg viewBox="0 0 24 24"><path d="M20 8a8 8 0 00-14-2M4 4v4h4M4 16a8 8 0 0014 2M20 20v-4h-4"/></svg>
      <p><b>Easy Returns</b><span>Within 7 Days</span></p>
    </div>
  </section>

  <section class="newsletter" id="newsletter">
    <p class="eyebrow">JOIN OUR NEWSLETTER</p>
    <h2>STAY IN THE LOOP</h2>
    <p class="nl-sub">Get exclusive offers and the latest drops.</p>
    <form id="nlForm">
      <input type="email" id="nlEmail" placeholder="Your Email Address" required>
      <button class="btn btn-light" type="submit">SUBSCRIBE</button>
    </form>
    <p class="nl-msg" id="nlMsg"></p>
  </section>

  <footer class="footer">
    <div class="footer-top">
      <div class="f-brand">
        <a href="#hero" class="logo big">
          <img src="logo.png" alt="STARK" class="brand-logo-img big-img" onload="this.nextElementSibling.style.display='none'" onerror="this.style.display='none'">
          <span class="brand-logo-text">STARK</span>
        </a>
        <p>More than clothes.</p>
        <div class="socials">
          <a href="#newsletter" aria-label="Instagram"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/></svg></a>
          <a href="#newsletter" aria-label="TikTok"><svg viewBox="0 0 24 24"><path d="M14 3v11a4 4 0 11-4-4M14 3c0 3 2 5 5 5"/></svg></a>
          <a href="#newsletter" aria-label="Facebook"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg></a>
          <a href="#newsletter" aria-label="YouTube"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="4"/><path d="M10 9.5v5l4-2.5z"/></svg></a>
        </div>
      </div>
      <div class="f-col">
        <h4>Shop</h4>
        <a href="#trending">All Products</a>
        <a href="#trending">Hoodies</a>
        <a href="#trending">Perfumes</a>
        <a href="#collection">Collections</a>
      </div>
      <div class="f-col">
        <h4>Support</h4>
        <a href="#collection">FAQs</a>
        <a href="#trending">Shipping</a>
        <a href="#trending">Returns</a>
        <a href="#newsletter">Contact Us</a>
      </div>
      <div class="f-col">
        <h4>About</h4>
        <a href="#collection">Our Story</a>
        <a href="admin.html" class="admin-gate">Admin Demo</a>
        <a href="#newsletter">Careers</a>
        <a href="#collection">Terms &amp; Conditions</a>
      </div>
      <div class="pay">
        <span class="visa">VISA</span>
        <span class="mc"><i></i><i></i></span>
        <span>Pay</span>
        <span>G Pay</span>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© 2026 STARK. All rights reserved.</span>
      <span>Built with <em>♥</em> for the culture.</span>
    </div>
  </footer>

  <!-- Right Slide-Over Bag Drawer -->
  <aside class="bag-drawer" id="cartModal" aria-hidden="true">
    <div class="bag-panel" id="cartBox" role="dialog" aria-modal="true" aria-label="Your Bag"></div>
  </aside>

  <!-- Checkout Form Modal -->
  <div class="modal" id="checkoutModal" aria-hidden="true">
    <div class="cart-box checkout-box" id="checkoutBox" role="dialog" aria-modal="true" aria-label="Order Checkout"></div>
  </div>

  <!-- Admin Password Gate Modal -->
  <div class="modal" id="adminAuthModal" aria-hidden="true">
    <div class="cart-box" id="adminAuthBox" role="dialog" aria-modal="true" aria-label="Admin Password">
      <button class="x" type="button" id="closeAdminAuth" aria-label="Close">×</button>
      <h3 style="margin-bottom:8px;">Admin Access</h3>
      <p class="muted" style="margin-bottom:14px;">Enter the admin password to continue.</p>
      <form id="adminAuthForm" style="display:flex;flex-direction:column;gap:10px;">
        <input type="password" id="adminPassInput" placeholder="Admin password" autocomplete="current-password" required style="height:44px;padding:0 12px;border:1px solid #cccccc;border-radius:8px;font-size:16px;">
        <p id="adminAuthErr" style="color:#b91c1c;font-size:14px;font-weight:700;min-height:18px;"></p>
        <button type="submit" class="btn btn-dark" style="width:100%;">UNLOCK ADMIN</button>
      </form>
    </div>
  </div>

  <script src="store.js"></script>
  <script src="script.js"></script>
</body>
</html>
```[cite: 6]

---

### 4. `product.html`

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <title>Product Details — STARK</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700;900&family=Permanent+Marker&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="style.css">
</head>
<body>

  <header class="header">
    <a href="index.html" class="logo">
      <img src="logo.png" alt="STARK" class="brand-logo-img" onload="this.nextElementSibling.style.display='none'" onerror="this.style.display='none'">
      <span class="brand-logo-text">STARK</span>
    </a>
    <div class="header-icons">
      <a class="icon-btn" href="admin.html" aria-label="Admin Dashboard">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>
      </a>
      <button class="icon-btn cart" id="bagOpenBtn" type="button" aria-label="Bag">
        <svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>
        <b id="bagCount">0</b>
      </button>
    </div>
  </header>

  <main class="pdp-wrap">
    <a href="index.html#trending" class="pdp-back">← Back to Store</a>
    <div id="pdpContent"></div>

    <section class="related-sec">
      <h2>You May Also Like</h2>
      <div class="grid" id="relatedGrid"></div>
    </section>
  </main>

  <!-- Right Slide-Over Bag Drawer -->
  <aside class="bag-drawer" id="bagModal" aria-hidden="true">
    <div class="bag-panel" id="bagBox" role="dialog" aria-modal="true" aria-label="Your Bag"></div>
  </aside>

  <!-- Checkout Form Modal -->
  <div class="modal" id="checkoutModal" aria-hidden="true">
    <div class="cart-box checkout-box" id="checkoutBox" role="dialog" aria-modal="true" aria-label="Order Checkout"></div>
  </div>

  <script src="store.js"></script>
  <script>
    const BAG_KEY = "stark_bag_v1";
    const ORDERS_FALLBACK_KEY = "stark_orders_v1";
    const EGYPT_GOVERNORATES = [
      "Cairo", "Giza", "Alexandria", "Qalyubia", "Dakahlia", "Sharqia",
      "Gharbia", "Monufia", "Kafr El Sheikh", "Beheira", "Damietta",
      "Port Said", "Ismailia", "Suez", "Red Sea", "Fayoum", "Beni Suef",
      "Minya", "Assiut", "Sohag", "Qena", "Luxor", "Aswan", "New Valley",
      "Matruh", "North Sinai", "South Sinai"
    ];

    const fmt = (n) => Number(n || 0).toLocaleString("en-US") + " EGP";
    function getOfferDiscountPct(p) {
      const price = Number(p?.price || 0);
      const oldPrice = Number(p?.oldPrice || 0);
      if (!price || !oldPrice || oldPrice <= price) return 0;
      return Math.round(((oldPrice - price) / oldPrice) * 100);
    }
    const priceHTML = (p) => {
      if (!p.price) return `<span class="soon">Price coming soon</span>`;
      const pct = getOfferDiscountPct(p);
      return `${fmt(p.price)}${p.oldPrice && Number(p.oldPrice) > Number(p.price) ? ` <s>${fmt(p.oldPrice)}</s>` : ""}${pct > 0 ? ` <span class="offer-tag">OFFER -${pct}%</span>` : ""}`;
    };

    function readBag() {
      try {
        return JSON.parse(localStorage.getItem(BAG_KEY) || "[]");
      } catch {
        return [];
      }
    }
    function writeBag(items) {
      localStorage.setItem(BAG_KEY, JSON.stringify(items));
    }
    function updateBagBadge() {
      const el = document.getElementById("bagCount");
      if (el) {
        el.textContent = readBag().reduce((s, i) => s + Number(i.qty || 1), 0);
      }
    }

    const bagModal = document.getElementById("bagModal");
    const bagBox = document.getElementById("bagBox");
    const checkoutModal = document.getElementById("checkoutModal");
    const checkoutBox = document.getElementById("checkoutBox");

    function syncLock() {
      const hasOpen = bagModal?.classList.contains("open") || checkoutModal?.classList.contains("open");
      document.body.classList.toggle("lock", Boolean(hasOpen));
    }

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

      const subtotal = items.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 1), 0);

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
                    <span>${item.title || item.name || "Item"} (${item.colorName || "-"} · ${item.size || "-"} × ${item.qty || 1})${item.oldPrice && Number(item.oldPrice) > Number(item.price) ? ` <span class="offer-tag">OFFER</span>` : ""}</span>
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

      document.getElementById("closeCheckoutX")?.addEventListener("click", closeCheckoutModal);

      document.getElementById("checkoutForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const customerName = document.getElementById("custName")?.value.trim() || "";
        const phone = document.getElementById("custPhone")?.value.trim() || "";
        const governorate = document.getElementById("custGov")?.value.trim() || "";
        const address = document.getElementById("custAddress")?.value.trim() || "";
        const errEl = document.getElementById("checkoutErr");
        const submitBtn = document.getElementById("confirmOrderBtn");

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
        updateBagBadge();

        checkoutBox.innerHTML = `
          <button class="x" type="button" id="closeOrderDoneX" aria-label="Close">×</button>
          <h3 style="margin-bottom:6px;">Order Confirmed</h3>
          <p class="muted">Your order has been sent to the store dashboard.</p>

          <div class="order-badge-box">
            <div class="muted" style="font-size:13px;font-weight:700;text-transform:uppercase;">Order Number</div>
            <div class="order-code">${orderNumber}</div>
          </div>

          <div class="checkout-summary">
            <div><b>Name:</b> ${customerName}</div>
            <div><b>Phone:</b> ${phone}</div>
            <div><b>Governorate:</b> ${governorate}</div>
            <div><b>Address:</b> ${address}</div>
            <div style="margin-top:6px;"><b>Total:</b> ${fmt(subtotal)}</div>
          </div>

          <button type="button" class="btn btn-dark" id="doneOrderBtn" style="margin-top:14px;width:100%;">DONE</button>
        `;

        document.getElementById("closeOrderDoneX")?.addEventListener("click", closeCheckoutModal);
        document.getElementById("doneOrderBtn")?.addEventListener("click", closeCheckoutModal);
      });

      checkoutModal.classList.add("open");
      checkoutModal.setAttribute("aria-hidden", "false");
      syncLock();
    }

    function closeCheckoutModal() {
      if (!checkoutModal) return;
      checkoutModal.classList.remove("open");
      checkoutModal.setAttribute("aria-hidden", "true");
      syncLock();
    }

    function openBag(goToCheckout = false) {
      if (goToCheckout) {
        closeBag();
        openCheckoutModal();
        return;
      }

      const items = readBag();
      const total = items.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 1), 0);
      bagBox.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;border-bottom:1px solid var(--border);">
          <h3>Your Bag (${items.reduce((s, i) => s + Number(i.qty || 1), 0)})</h3>
          <button class="x" type="button" id="closeBagX" aria-label="Close bag" style="position:static;">×</button>
        </div>
        ${
          items.length
            ? `
              <div class="bag-items">
                ${items
                  .map((item, idx) => {
                    const thumbSrc = item.img || item.image || "";
                    const hasOffer = Boolean(item.oldPrice && Number(item.oldPrice) > Number(item.price));
                    return `
                      <div class="bag-card">
                        ${thumbSrc ? `<img class="bag-thumb" src="${thumbSrc}" alt="${item.title || "Product"}">` : `<div class="bag-thumb"></div>`}
                        <div>
                          <b style="display:block;font-size:15px;">${item.title || item.name || "Product"}${hasOffer ? ` <span class="offer-tag">OFFER</span>` : ""}</b>
                          <div class="muted" style="font-size:13px;margin:2px 0 6px;">${item.colorName || "-"} · ${item.size || "-"} × ${item.qty || 1}</div>
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                            <b style="font-size:15px;">${fmt(Number(item.price || 0) * Number(item.qty || 1))}</b>
                            <button type="button" class="btn btn-dark small rm-item" data-idx="${idx}">Remove</button>
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>
              <div class="bag-footer">
                <div class="cart-total"><span>Total</span><span>${fmt(total)}</span></div>
                <button type="button" class="btn btn-dark" id="openCheckoutFromBagBtn" style="margin-top:14px;width:100%;">BUY / CHECKOUT</button>
              </div>
            `
            : `<p class="muted" style="margin-top:18px;">Your bag is empty.</p>`
        }
      `;

      document.getElementById("closeBagX")?.addEventListener("click", closeBag);
      bagBox.querySelectorAll(".rm-item").forEach((b) => {
        b.addEventListener("click", () => {
          const next = readBag();
          next.splice(Number(b.dataset.idx), 1);
          writeBag(next);
          updateBagBadge();
          openBag(false);
        });
      });

      document.getElementById("openCheckoutFromBagBtn")?.addEventListener("click", () => {
        closeBag();
        openCheckoutModal();
      });

      bagModal.classList.add("open");
      bagModal.setAttribute("aria-hidden", "false");
      syncLock();
    }

    function closeBag() {
      bagModal.classList.remove("open");
      bagModal.setAttribute("aria-hidden", "true");
      syncLock();
    }

    document.getElementById("bagOpenBtn")?.addEventListener("click", () => openBag(false));
    bagModal?.addEventListener("click", (e) => {
      if (e.target === bagModal) closeBag();
    });
    checkoutModal?.addEventListener("click", (e) => {
      if (e.target === checkoutModal) closeCheckoutModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeCheckoutModal();
        closeBag();
      }
    });

    function getImages(p) {
      if (Array.isArray(p.images) && p.images.length) return p.images;
      const cImgs = (p.colors || []).map((c) => c.img).filter(Boolean);
      if (cImgs.length) return [...new Set(cImgs)];
      return p.image ? [p.image] : [];
    }

    (async () => {
      updateBagBadge();
      const all = window.STARK_DB ? (await window.STARK_DB.init([]), window.STARK_DB.getProducts()) : [];
      const params = new URLSearchParams(window.location.search);
      const idParam = params.get("id");
      let product = all.find((x) => String(x.id) === String(idParam));
      if (!product && idParam !== null && !Number.isNaN(Number(idParam))) {
        product = all[Number(idParam)];
      }
      if (!product) product = all[0];

      const container = document.getElementById("pdpContent");
      if (!product || !container) {
        if (container) container.innerHTML = `<p class="muted">Product not found.</p>`;
        return;
      }

      const imgs = getImages(product);
      const colors = Array.isArray(product.colors) && product.colors.length ? product.colors : [{ name: "Default", hex: "#111111", img: imgs[0] || "" }];
      const sizes = Array.isArray(product.sizes) && product.sizes.length ? product.sizes : ["ONE SIZE"];
      let activeColor = colors[0].name;
      let activeSize = sizes[0];
      let mainIdx = 0;

      function updateStockText() {
        const el = document.getElementById("pdpStock");
        if (!el) return;
        const inv = product.inventory || {};
        const key = `${activeColor}::${activeSize}`;
        if (Object.prototype.hasOwnProperty.call(inv, key)) {
          const qty = Number(inv[key] || 0);
          el.textContent = qty > 0 ? `Stock (${activeColor} · ${activeSize}): ${qty} available` : `Out of stock (${activeColor} · ${activeSize})`;
        } else {
          el.textContent = "";
        }
      }

      function renderGallery() {
        const gal = document.getElementById("pdpGallery");
        if (!gal) return;
        const src = imgs[mainIdx] || imgs[0] || "";
        const pct = getOfferDiscountPct(product);
        gal.innerHTML = `
          ${src ? `<img src="${src}" alt="${product.title}" style="width:100%;height:100%;object-fit:cover;display:block;">` : ""}
          ${pct > 0 ? `<span class="card-offer-badge">OFFER -${pct}%</span>` : ""}
        `;
      }

      container.innerHTML = `
        <div class="pdp-main">
          <div class="pdp-gallery" id="pdpGallery"></div>
          <div class="pdp-details">
            <p class="tag">${product.category || product.tag || "STARK"}</p>
            <h1>${product.title || product.name}</h1>
            <div class="pdp-price">${priceHTML(product)}</div>
            <p class="pdp-desc">${product.description || "Designed with STARK street standards."}</p>

            <div class="opt">
              <b>Color: <span id="pdpColName">${activeColor}</span></b>
              <div class="opts">
                ${colors
                  .map(
                    (c, idx) =>
                      `<button type="button" class="sw ${idx === 0 ? "on" : ""}" data-color="${c.name}" data-img="${c.img || ""}" style="background:${c.hex || "#111111"}" aria-label="${c.name}"></button>`
                  )
                  .join("")}
              </div>
            </div>

            <div class="opt">
              <b>Size</b>
              <div class="opts">
                ${sizes
                  .map((sz, idx) => `<button type="button" class="sz ${idx === 0 ? "on" : ""}" data-size="${sz}">${sz}</button>`)
                  .join("")}
              </div>
            </div>

            <p class="stock-info" id="pdpStock"></p>

            <div class="pdp-actions">
              <button type="button" class="btn btn-outline" id="addToBagBtn">ADD TO BAG</button>
              <button type="button" class="btn btn-dark" id="buyNowBtn">BUY NOW</button>
            </div>
          </div>
        </div>
      `;

      renderGallery();
      updateStockText();

      container.querySelectorAll(".sw").forEach((btn) => {
        btn.addEventListener("click", () => {
          container.querySelectorAll(".sw").forEach((b) => b.classList.remove("on"));
          btn.classList.add("on");
          activeColor = btn.dataset.color;
          document.getElementById("pdpColName").textContent = activeColor;
          if (btn.dataset.img) {
            const found = imgs.indexOf(btn.dataset.img);
            if (found >= 0) {
              mainIdx = found;
              renderGallery();
            }
          }
          updateStockText();
        });
      });

      container.querySelectorAll(".sz").forEach((btn) => {
        btn.addEventListener("click", () => {
          container.querySelectorAll(".sz").forEach((b) => b.classList.remove("on"));
          btn.classList.add("on");
          activeSize = btn.dataset.size;
          updateStockText();
        });
      });

      function pushCurrentToBag() {
        const bag = readBag();
        const title = product.title || product.name;
        const hasOffer = Boolean(product.oldPrice && Number(product.oldPrice) > Number(product.price));
        const found = bag.find((i) => i.title === title && i.colorName === activeColor && i.size === activeSize);
        if (found) {
          found.qty += 1;
          found.price = product.price || 0;
          found.oldPrice = hasOffer ? Number(product.oldPrice) : undefined;
        } else {
          bag.push({
            id: product.id || "",
            title,
            colorName: activeColor,
            size: activeSize,
            qty: 1,
            price: product.price || 0,
            oldPrice: hasOffer ? Number(product.oldPrice) : undefined,
            img: imgs[0] || ""
          });
        }
        writeBag(bag);
        updateBagBadge();
      }

      document.getElementById("addToBagBtn")?.addEventListener("click", (e) => {
        pushCurrentToBag();
        const b = e.currentTarget;
        b.textContent = "ADDED TO BAG ✓";
        setTimeout(() => {
          b.textContent = "ADD TO BAG";
        }, 1100);
      });

      document.getElementById("buyNowBtn")?.addEventListener("click", () => {
        pushCurrentToBag();
        openBag(true);
      });

      const relGrid = document.getElementById("relatedGrid");
      const others = all.filter((x) => x !== product).slice(0, 4);
      if (relGrid && others.length) {
        relGrid.innerHTML = others
          .map((item) => {
            const img = getImages(item)[0] || "";
            const link = `product.html?id=${encodeURIComponent(item.id || "")}`;
            const relPct = getOfferDiscountPct(item);
            return `
              <article class="card">
                <a class="thumb" href="${link}">
                  ${img ? `<img src="${img}" alt="${item.title}" style="width:100%;height:100%;object-fit:cover;display:block;">` : ""}
                  ${relPct > 0 ? `<span class="card-offer-badge">-${relPct}%</span>` : ""}
                </a>
                <h4><a href="${link}">${item.title || item.name}</a></h4>
                <div class="price">${priceHTML(item)}</div>
                <div class="more"><a class="card-btn" href="${link}">View details</a></div>
              </article>
            `;
          })
          .join("");
      }
    })();
  </script>
</body>
</html>
```[cite: 7]

---

### 5. `script.js`

```javascript
/* ===== DEFAULT CONTENT FALLBACK ===== */
const HERO_SLIDES = [
  {
    eyebrow: "STREETWEAR BY STARK",
    title: "MORE THAN<br>CLOTHES.",
    sub: "It's a lifestyle.",
    image: "",
    bg: "linear-gradient(135deg,#181818,#382222)"
  },
  {
    eyebrow: "NEW DROP",
    title: "BUILT FOR<br>THE CITY.",
    sub: "Heavyweight. Oversized.",
    image: "",
    bg: "linear-gradient(135deg,#111111,#1e2a3a)"
  },
  {
    eyebrow: "LIMITED RUN",
    title: "WEAR YOUR<br>STORY.",
    sub: "Small batches only.",
    image: "",
    bg: "linear-gradient(135deg,#161616,#2c2c22)"
  }
];

const BANNER_IMAGE = "";
const CART_KEY = "stark_bag_v1";
const ORDERS_FALLBACK_KEY = "stark_orders_v1";
const ADMIN_PASS = "Joo74123admin";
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
function getOfferDiscountPct(p) {
  const price = Number(p?.price || 0);
  const oldPrice = Number(p?.oldPrice || 0);
  if (!price || !oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}
const priceHTML = (p) => {
  if (!p.price) return `<span class="soon">Price coming soon</span>`;
  const pct = getOfferDiscountPct(p);
  return `${fmt(p.price)}${p.oldPrice && Number(p.oldPrice) > Number(p.price) ? ` <s>${fmt(p.oldPrice)}</s>` : ""}${pct > 0 ? ` <span class="offer-tag">OFFER -${pct}%</span>` : ""}`;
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
  if (!link.classList.contains("admin-gate")) {
    link.addEventListener("click", closeDrawer);
  }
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

/* ---------- Search Bar ---------- */
let products = [];
let searchQuery = "";
const searchBar = $("#searchBar");
const searchInput = $("#searchInput");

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
  searchQuery = "";
  if (searchInput) searchInput.value = "";
  renderProducts();
  $("#trending")?.scrollIntoView({ behavior: "smooth" });
});

/* ---------- Hero slider + Admin Hero Image ---------- */
let slideIndex = 0;
let heroTimer = null;

function getCustomHeroImage() {
  const settings = window.STARK_DB ? window.STARK_DB.getSettings() : {};
  return String(settings?.heroImage || "").trim();
}

const totEl = $("#tot");
if (totEl) totEl.textContent = pad(HERO_SLIDES.length);

function showSlide(n) {
  if (!HERO_SLIDES.length) return;
  slideIndex = (n + HERO_SLIDES.length) % HERO_SLIDES.length;
  const slide = HERO_SLIDES[slideIndex];
  const bg = $("#heroBg");
  const customHeroImg = getCustomHeroImage();
  const activeImg = customHeroImg || slide.image;

  if (bg) {
    bg.style.opacity = 0;
    setTimeout(() => {
      bg.style.background = activeImg
        ? `url("${activeImg}") center 22%/cover no-repeat`
        : slide.bg;
      bg.style.opacity = 1;
    }, 90);
  }

  const eyebrow = $("#heroEyebrow");
  const title = $("#heroTitle");
  const sub = $("#heroSub");
  const cur = $("#cur");

  if (eyebrow) eyebrow.textContent = slide.eyebrow;
  if (title) title.innerHTML = slide.title;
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
    (src) => `<div class="slide"><img src="${src}" alt="${product.title || product.name}" loading="lazy"></div>`
  );
  if (product.video) {
    slides.push(
      `<div class="slide"><video src="${product.video}" controls playsinline preload="metadata"></video></div>`
    );
  }
  const hasMultiple = slides.length > 1;
  const pct = getOfferDiscountPct(product);
  return `
    <div class="slider">
      <div class="track">${slides.join("")}</div>
      ${pct > 0 ? `<span class="card-offer-badge">-${pct}%</span>` : ""}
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
                <span>${item.title || item.name || "Item"} (${item.colorName || "-"} · ${item.size || "-"} × ${item.qty || 1})${item.oldPrice && Number(item.oldPrice) > Number(item.price) ? ` <span class="offer-tag">OFFER</span>` : ""}</span>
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
        <div><b>Name:</b> ${customerName}</div>
        <div><b>Phone:</b> ${phone}</div>
        <div><b>Governorate:</b> ${governorate}</div>
        <div><b>Address:</b> ${address}</div>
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
                    ${thumbSrc ? `<img class="bag-thumb" src="${thumbSrc}" alt="${item.title || "Product"}">` : `<div class="bag-thumb"></div>`}
                    <div>
                      <b style="display:block;font-size:15px;">${item.title || item.name || "Product"}${hasOffer ? ` <span class="offer-tag">OFFER</span>` : ""}</b>
                      <div class="muted" style="font-size:13px;margin:2px 0 6px;">${item.colorName || "-"} · ${item.size || "-"} × ${item.qty || 1}</div>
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

  const filtered = searchQuery
    ? products.filter((p) =>
        [p.title || p.name || "", p.category || "", p.tag || ""].join(" ").toLowerCase().includes(searchQuery)
      )
    : products;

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
      <div class="thumb" data-href="${href}">
        ${sliderHTML(product)}
        <button class="heart" type="button" aria-label="Add to wishlist">
          <svg viewBox="0 0 24 24"><path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11z"/></svg>
        </button>
      </div>
      <h4 data-href="${href}">${title}</h4>
      <div class="price">${priceHTML(product)}</div>
      <div class="more"><a class="card-btn" href="${href}">View details</a></div>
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
  if (window.STARK_DB) {
    await window.STARK_DB.init([]);
    products = window.STARK_DB.getProducts();
  }
  showSlide(slideIndex);
  renderProducts();
})();
```[cite: 8]

---

### 6. `style.css`

```css
:root {
  --bg: #ffffff;
  --surface: #f5f5f3;
  --ink: #111111;
  --muted: #555555;
  --border: #e5e5e0;
  --dark-card: #121212;
  --pad: 14px;
  --font: 'Roboto', system-ui, -apple-system, sans-serif;
}

*, *::before, *::after {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
  font-size: 18px;
  -webkit-text-size-adjust: 100%;
}

body {
  font-family: var(--font);
  font-size: 18px;
  line-height: 1.45;
  color: var(--ink);
  background: var(--bg);
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
}

body.lock {
  overflow: hidden;
}

a {
  color: inherit;
  text-decoration: none;
}

button, input, select, textarea {
  font: inherit;
}

button {
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

/* Website Intro */
.site-intro {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  z-index: 9999;
  background: #0b0b0b;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  transition: opacity 0.4s ease, visibility 0.4s ease;
}

.site-intro video {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.site-intro canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.site-intro.hide {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}

.intro-skip {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 10000;
  background: rgba(17, 17, 17, 0.82);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.32);
  padding: 10px 16px;
  border-radius: 999px;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(6px);
}

.intro-skip:hover {
  background: #ffffff;
  color: #111111;
}

/* Top bar */
.topbar {
  background: var(--ink);
  color: #ffffff;
  font-size: 13px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 9px var(--pad);
}

.topbar-links {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-shrink: 0;
}

.topbar-links i {
  width: 1px;
  height: 12px;
  background: rgba(255, 255, 255, 0.28);
}

/* Header */
.header {
  position: sticky;
  top: 0;
  z-index: 40;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--pad);
  background: rgba(255, 255, 255, 0.98);
  border-bottom: 1px solid var(--border);
}

.icon-btn {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  position: relative;
  border-radius: 8px;
}

.icon-btn svg {
  width: 24px;
  height: 24px;
}

.nav {
  display: none;
  gap: 24px;
  font-size: 15px;
  font-weight: 500;
}

.nav a {
  padding: 4px 0;
}

.nav a.active {
  border-bottom: 2px solid var(--ink);
}

.logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: 'Permanent Marker', cursive;
  font-size: 34px;
  font-style: italic;
  letter-spacing: 1px;
  transform: skewX(-8deg);
  line-height: 1;
}

.logo.big {
  display: inline-flex;
  font-size: 40px;
}

.brand-logo-img {
  max-height: 40px;
  width: auto;
  max-width: 140px;
  object-fit: contain;
  display: block;
}

.brand-logo-img.big-img {
  max-height: 50px;
  max-width: 170px;
}

.header-icons {
  display: flex;
  gap: 2px;
  align-items: center;
}

.cart b {
  position: absolute;
  top: 2px;
  right: 1px;
  background: var(--ink);
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  min-width: 19px;
  height: 19px;
  padding: 0 4px;
  border-radius: 99px;
  display: grid;
  place-items: center;
}

/* Search bar */
.search-bar {
  display: none;
  gap: 8px;
  padding: 10px var(--pad);
  background: var(--surface);
  border-bottom: 1px solid var(--border);
}

.search-bar.open {
  display: flex;
}

.search-bar input {
  flex: 1;
  height: 44px;
  padding: 0 12px;
  border: 1px solid #cccccc;
  border-radius: 8px;
  background: var(--bg);
  color: var(--ink);
  font-size: 16px;
}

/* Mobile Drawer */
.drawer {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(0, 0, 0, 0.5);
  display: none;
}

.drawer.open {
  display: block;
}

.drawer-panel {
  width: min(84vw, 320px);
  height: 100%;
  background: var(--bg);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}

.drawer-head button {
  font-size: 30px;
  line-height: 1;
  width: 38px;
  height: 38px;
}

.drawer-link {
  padding: 14px 6px;
  font-size: 18px;
  font-weight: 500;
  border-bottom: 1px solid #f0f0ec;
}

/* Hero */
.hero {
  position: relative;
  height: 310px;
  color: #ffffff;
  background: var(--dark-card);
  overflow: hidden;
  display: flex;
  align-items: center;
}

.hero-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center 22%;
  background-repeat: no-repeat;
  transition: opacity 0.35s ease;
}

.hero::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(0, 0, 0, 0.8) 0%, rgba(0, 0, 0, 0.45) 64%, rgba(0, 0, 0, 0.16) 100%);
}

.hero-content {
  position: relative;
  z-index: 2;
  padding: 16px var(--pad);
  max-width: 84%;
}

.eyebrow {
  font-size: 13px;
  letter-spacing: 0.14em;
  font-weight: 700;
  text-transform: uppercase;
  margin-bottom: 6px;
}

.eyebrow.dark {
  color: var(--muted);
  margin-bottom: 4px;
}

.hero h1 {
  font-size: 38px;
  line-height: 1.04;
  font-weight: 900;
  letter-spacing: -0.01em;
}

.hero-sub {
  font-size: 18px;
  font-weight: 400;
  margin: 10px 0 14px;
  padding-top: 8px;
  position: relative;
}

.hero-sub::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  width: 56px;
  height: 1.5px;
  background: rgba(255, 255, 255, 0.72);
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-weight: 700;
  font-size: 15px;
  letter-spacing: 0.03em;
  padding: 0 18px;
  height: 44px;
  border-radius: 8px;
}

.btn svg {
  width: 17px;
  height: 17px;
}

.btn-light {
  background: #ffffff;
  color: var(--ink);
}

.btn-dark {
  background: var(--ink);
  color: #ffffff;
}

.btn-outline {
  border: 1.5px solid var(--ink);
  color: var(--ink);
  background: #ffffff;
}

.btn.small {
  height: 40px;
  font-size: 14px;
  padding: 0 15px;
}

.scroll-down {
  position: absolute;
  z-index: 2;
  left: var(--pad);
  bottom: 10px;
  font-size: 13px;
  font-weight: 600;
}

.hero-controls {
  position: absolute;
  z-index: 2;
  right: var(--pad);
  bottom: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.hero-controls button {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.52);
}

.hero-controls svg {
  width: 16px;
  height: 16px;
}

.counter {
  color: rgba(255, 255, 255, 0.8);
}

.counter b {
  color: #ffffff;
}

/* Trending & Product cards */
.trending {
  padding: 26px var(--pad) 0;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 10px;
  margin-bottom: 16px;
}

.section-head h2 {
  font-size: 29px;
  font-weight: 900;
  line-height: 1.1;
}

.view-all {
  font-size: 15px;
  font-weight: 700;
  padding: 6px 2px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.empty {
  grid-column: 1 / -1;
  font-size: 17px;
  color: var(--muted);
  padding: 36px 0;
  text-align: center;
}

.card {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 9px;
  display: flex;
  flex-direction: column;
}

.thumb {
  position: relative;
  aspect-ratio: 1 / 1.08;
  background: var(--surface);
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
}

.card-offer-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 4;
  background: #b91c1c;
  color: #ffffff;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.04em;
  padding: 3px 8px;
  border-radius: 999px;
  line-height: 1.2;
}

.offer-tag {
  display: inline-block;
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
  font-size: 11px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  vertical-align: middle;
  margin-left: 4px;
}

.slider {
  position: absolute;
  inset: 0;
}

.track {
  display: flex;
  height: 100%;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.track::-webkit-scrollbar {
  display: none;
}

.slide {
  flex: 0 0 100%;
  height: 100%;
  scroll-snap-align: center;
}

.slide img,
.slide video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sl {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: var(--ink);
  font-size: 18px;
  line-height: 1;
  display: grid;
  place-items: center;
  z-index: 3;
}

.sl.prev {
  left: 6px;
}

.sl.next {
  right: 6px;
}

.dots {
  position: absolute;
  bottom: 8px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 6px;
  z-index: 3;
  pointer-events: none;
}

.dots i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(0, 0, 0, 0.3);
}

.dots i.on {
  background: var(--ink);
}

.heart {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: var(--ink);
  z-index: 4;
  display: grid;
  place-items: center;
}

.heart svg {
  width: 17px;
  height: 17px;
}

.heart.on svg {
  fill: #c00;
  stroke: #c00;
}

.card h4 {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
  margin: 10px 2px 4px;
  cursor: pointer;
}

.price {
  font-size: 16px;
  font-weight: 700;
  margin: 0 2px;
}

.price s {
  color: #888;
  font-weight: 400;
  font-size: 14px;
  margin-left: 6px;
}

.price .soon {
  font-weight: 500;
  color: var(--muted);
}

.more {
  margin-top: auto;
  padding-top: 10px;
}

.more a.card-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.3px solid var(--ink);
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
  height: 40px;
  padding: 0 12px;
  border-radius: 8px;
  width: 100%;
  transition: background-color 0.2s, color 0.2s;
}

.more a.card-btn:hover {
  background: var(--ink);
  color: #ffffff;
}

/* Banner */
.banner {
  position: relative;
  margin: 26px var(--pad) 0;
  min-height: 210px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--dark-card);
  color: #ffffff;
  display: flex;
  align-items: center;
}

.banner-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
}

.banner::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(0, 0, 0, 0.82) 0%, rgba(0, 0, 0, 0.38) 75%);
}

.banner-content {
  position: relative;
  z-index: 2;
  padding: 22px 18px;
}

.banner h2 {
  font-size: 31px;
  line-height: 1.06;
  font-weight: 900;
  margin-bottom: 8px;
}

.banner p:not(.eyebrow) {
  font-size: 16px;
  margin-bottom: 14px;
}

/* Features */
.features {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  padding: 24px var(--pad);
  margin-top: 26px;
  background: var(--surface);
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}

.features > div {
  display: flex;
  align-items: center;
  gap: 10px;
}

.features svg {
  width: 26px;
  height: 26px;
  flex: none;
}

.features b {
  display: block;
  font-size: 15px;
  font-weight: 700;
}

.features span {
  display: block;
  font-size: 14px;
  color: var(--muted);
  margin-top: 2px;
}

/* Newsletter */
.newsletter {
  background: var(--surface);
  color: var(--ink);
  padding: 30px var(--pad);
  border-bottom: 1px solid var(--border);
}

.newsletter h2 {
  font-size: 29px;
  font-weight: 900;
}

.nl-sub {
  font-size: 16px;
  color: var(--muted);
  margin: 6px 0 16px;
}

.newsletter form {
  display: flex;
  gap: 8px;
  max-width: 480px;
  flex-wrap: wrap;
}

.newsletter input {
  flex: 1 1 200px;
  height: 44px;
  background: var(--bg);
  border: 1px solid #cfcfc9;
  color: var(--ink);
  font-size: 16px;
  padding: 0 12px;
  border-radius: 8px;
}

.newsletter .btn {
  height: 44px;
  background: var(--ink);
  color: #ffffff;
}

.nl-msg {
  font-size: 15px;
  margin-top: 10px;
  min-height: 18px;
  color: var(--ink);
  font-weight: 600;
}

/* Footer */
.footer {
  background: var(--bg);
  color: var(--ink);
  padding: 0 var(--pad) 22px;
}

.footer-top {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 22px 14px;
  padding: 26px 0;
}

.f-brand p {
  font-size: 16px;
  color: var(--muted);
  margin: 8px 0 12px;
}

.socials {
  display: flex;
  gap: 14px;
}

.socials svg {
  width: 22px;
  height: 22px;
}

.f-col h4 {
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 8px;
}

.f-col a {
  display: block;
  font-size: 15px;
  color: var(--muted);
  margin-bottom: 8px;
}

.pay {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 15px;
  font-weight: 700;
  flex-wrap: wrap;
}

.visa {
  font-style: italic;
  color: #1a4fb8;
  font-weight: 900;
}

.mc {
  display: inline-flex;
}

.mc i {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: #e33;
}

.mc i + i {
  background: #f9a21b;
  margin-left: -4px;
  opacity: 0.92;
}

.footer-bottom {
  border-top: 1px solid var(--border);
  padding-top: 14px;
  display: flex;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 14px;
  color: var(--muted);
}

.footer-bottom em {
  color: #c00;
  font-style: normal;
}

/* Right Slide-Over Bag Drawer */
.bag-drawer {
  position: fixed;
  inset: 0;
  z-index: 195;
  background: rgba(0, 0, 0, 0.45);
  display: none;
  justify-content: flex-end;
}

.bag-drawer.open {
  display: flex;
}

.bag-panel {
  position: relative;
  width: min(86vw, 440px);
  height: 100%;
  background: var(--bg);
  color: var(--ink);
  border-left: 1px solid var(--border);
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
  overflow: auto;
  box-shadow: -10px 0 30px rgba(0, 0, 0, 0.16);
}

.bag-items {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 8px;
}

.bag-card {
  display: grid;
  grid-template-columns: 64px 1fr;
  gap: 10px;
  align-items: center;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
}

.bag-thumb {
  width: 64px;
  height: 72px;
  border-radius: 8px;
  object-fit: cover;
  background: var(--bg);
  border: 1px solid var(--border);
}

.bag-footer {
  margin-top: auto;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}

/* Modals (Checkout & Admin) */
.modal {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(0, 0, 0, 0.55);
  display: none;
  align-items: center;
  justify-content: center;
  padding: 14px;
}

.modal.open {
  display: flex;
}

.cart-box {
  position: relative;
  background: var(--bg);
  color: var(--ink);
  border: 1px solid var(--border);
  border-radius: 12px;
  width: 100%;
  max-width: 540px;
  max-height: 90dvh;
  overflow: auto;
  padding: 20px;
}

.checkout-box {
  max-width: 580px;
}

.checkout-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field-group label {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}

.field-group input,
.field-group select {
  height: 44px;
  padding: 0 12px;
  border: 1px solid #cccccc;
  border-radius: 8px;
  background: var(--bg);
  color: var(--ink);
  font-size: 16px;
}

.checkout-summary {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  margin-top: 6px;
  font-size: 15px;
}

.order-badge-box {
  background: var(--surface);
  border: 1.5px solid var(--ink);
  border-radius: 10px;
  padding: 14px;
  margin: 14px 0;
}

.order-code {
  font-size: 20px;
  font-weight: 900;
  letter-spacing: 0.04em;
  color: var(--ink);
  margin-top: 4px;
  user-select: all;
}

.x {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 6;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid var(--border);
  color: var(--ink);
  font-size: 24px;
  line-height: 1;
  display: grid;
  place-items: center;
}

.muted {
  font-size: 15px;
  color: var(--muted);
}

.cart-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border);
}

.cart-total {
  display: flex;
  justify-content: space-between;
  font-weight: 800;
  font-size: 18px;
  margin-top: 12px;
}

/* Single Product Page (product.html) */
.pdp-wrap {
  max-width: 1120px;
  margin: 0 auto;
  padding: 16px var(--pad) 28px;
}

.pdp-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 14px;
  color: var(--ink);
}

.pdp-main {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
}

.pdp-gallery {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--surface);
  aspect-ratio: 1 / 1.08;
  position: relative;
}

.pdp-details .tag {
  font-size: 13px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  font-weight: 700;
  color: var(--muted);
}

.pdp-details h1 {
  font-size: 28px;
  font-weight: 900;
  line-height: 1.15;
  margin: 6px 0 10px;
}

.pdp-price {
  font-size: 22px;
  font-weight: 800;
  margin-bottom: 12px;
}

.pdp-price s {
  color: #888;
  font-weight: 400;
  font-size: 17px;
  margin-left: 8px;
}

.pdp-desc {
  font-size: 16px;
  line-height: 1.65;
  color: #222222;
  margin-top: 12px;
}

.opt {
  margin-top: 16px;
}

.opt b {
  font-size: 15px;
  color: var(--ink);
  font-weight: 700;
}

.opts {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.sw {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 2px solid #cccccc;
}

.sw.on {
  border-color: var(--ink);
  box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px var(--ink);
}

.sz {
  min-width: 48px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid #bbbbbb;
  font-size: 15px;
  font-weight: 700;
  border-radius: 8px;
}

.sz.on {
  background: var(--ink);
  color: #ffffff;
  border-color: var(--ink);
}

.stock-info {
  font-size: 15px;
  font-weight: 700;
  color: var(--muted);
  margin-top: 14px;
}

.pdp-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 18px;
}

.pdp-actions .btn {
  height: 46px;
  width: 100%;
  font-size: 15px;
}

.related-sec {
  margin-top: 36px;
  padding-top: 24px;
  border-top: 1px solid var(--border);
}

.related-sec h2 {
  font-size: 24px;
  font-weight: 900;
  margin-bottom: 14px;
}

@media (min-width: 760px) {
  :root {
    --pad: 5vw;
  }

  html, body {
    font-size: 16px;
  }

  .bag-panel {
    width: 50vw;
    max-width: 540px;
    padding: 24px;
  }

  .menu-btn {
    display: none;
  }

  .nav {
    display: flex;
  }

  .hero {
    height: min(60dvh, 520px);
  }

  .hero-content {
    max-width: 560px;
  }

  .hero h1 {
    font-size: clamp(38px, 5vw, 68px);
  }

  .grid {
    grid-template-columns: repeat(4, 1fr);
    gap: 18px;
  }

  .banner {
    min-height: 240px;
  }

  .features {
    grid-template-columns: repeat(4, 1fr);
  }

  .footer-top {
    grid-template-columns: 1.2fr 0.8fr 0.8fr 0.8fr 1fr;
  }

  .pdp-main {
    grid-template-columns: 1fr 1fr;
    gap: 32px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
```[cite: 10]

### خطوات التشغيل:
1. حط صورة اللوجو باسم `logo.png` في نفس فولدر المشروع (ولو اسمها مختلف عندك غير `logo.png` في `index.html` و`product.html` للاسم بتاعك).
2. ارفع الملفات على GitHub وراقب الـ deploy في Vercel.
3. من `admin.html` افتح أي منتج أو أضف منتج جديد، حط السعر الأساسي في `Price`، فعّل `Offer Active` واكتب سعر العرض الأقل في `Offer Price`، واعمل `Save product` وهتلاقي الأوفر والسعر المشطوب ونسبة الخصم ظهروا في الكروت وصفحة المنتج والسلة والشيك أوت.

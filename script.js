const HERO_SLIDES = [
  {
    eyebrow: "STREETWEAR BRAND",
    title: "STARK",
    sub: "WEAR THE ATTITUDE",
    img: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?auto=format&fit=crop&w=1600&q=80",
    cta: "SHOP NOW"
  },
  {
    eyebrow: "DROP 02 — LIMITED",
    title: "HEAVYWEIGHT",
    sub: "BUILT FOR THE STREETS",
    img: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=80",
    cta: "EXPLORE DROP"
  },
  {
    eyebrow: "MONO CAPSULE",
    title: "NIGHT SHIFT",
    sub: "ZERO COMPROMISE",
    img: "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1600&q=80",
    cta: "SHOP CAPSULE"
  }
];

const CATEGORIES = [
  { id: "all", label: "All", img: "" },
  { id: "hoodies", label: "Hoodies", img: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=400&q=75" },
  { id: "tees", label: "T-Shirts", img: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=400&q=75" },
  { id: "jackets", label: "Jackets", img: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=400&q=75" },
  { id: "cargo", label: "Cargo", img: "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=400&q=75" }
];

const PRODUCTS = [
  {
    id: "stark-hoodie",
    title: "STARK Hoodie",
    category: "hoodies",
    price: 1450,
    oldPrice: 1750,
    offer: "-17%",
    soldOut: false,
    duration: "0:15",
    video: "https://assets.mixkit.co/videos/preview/mixkit-man-in-a-black-hoodie-posing-in-the-city-42934-large.mp4",
    images: [
      "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1578768079292-49e7ef442de3?auto=format&fit=crop&w=900&q=80"
    ]
  },
  {
    id: "stark-tshirt",
    title: "STARK T-Shirt",
    category: "tees",
    price: 699,
    oldPrice: 0,
    offer: "",
    soldOut: false,
    duration: "0:12",
    video: "https://assets.mixkit.co/videos/preview/mixkit-young-man-in-a-white-t-shirt-posing-42932-large.mp4",
    images: [
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=900&q=80"
    ]
  },
  {
    id: "stark-track-jacket",
    title: "STARK Track Jacket",
    category: "jackets",
    price: 1399,
    oldPrice: 1650,
    offer: "HOT",
    soldOut: false,
    duration: "0:14",
    video: "https://assets.mixkit.co/videos/preview/mixkit-fashion-model-walking-in-urban-street-42930-large.mp4",
    images: [
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=80"
    ]
  },
  {
    id: "stark-cargo-pants",
    title: "STARK Cargo Pants",
    category: "cargo",
    price: 1299,
    oldPrice: 0,
    offer: "",
    soldOut: false,
    duration: "0:13",
    video: "https://assets.mixkit.co/videos/preview/mixkit-man-walking-in-streetwear-outfit-42928-large.mp4",
    images: [
      "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=80"
    ]
  }
];

const PROMOS = [
  "Free shipping on orders over 1,500 EGP",
  "New Heavyweight Drop Out Now",
  "Easy 14-Day Returns",
  "Cash On Delivery Available"
];

const STORAGE = {
  bag: "stark_bag_v1",
  saved: "stark_saved_v1"
};

let state = {
  heroIndex: 0,
  category: "all",
  query: "",
  bag: JSON.parse(localStorage.getItem(STORAGE.bag) || "[]"),
  saved: JSON.parse(localStorage.getItem(STORAGE.saved) || "[]")
};

const $ = (sel) => document.querySelector(sel);

function saveState() {
  localStorage.setItem(STORAGE.bag, JSON.stringify(state.bag));
  localStorage.setItem(STORAGE.saved, JSON.stringify(state.saved));
  updateBagBadge();
}

function updateBagBadge() {
  const count = state.bag.reduce((sum, item) => sum + item.qty, 0);
  $("#bagCount").textContent = count;
}

function renderHero() {
  const slide = HERO_SLIDES[state.heroIndex];
  $("#heroBg").style.backgroundImage = `url('${slide.img}')`;
  $("#heroEyebrow").textContent = slide.eyebrow;
  $("#heroTitle").textContent = slide.title;
  $("#heroSub").textContent = slide.sub;
  $("#heroCta span").textContent = slide.cta;
  $("#heroCurrent").textContent = String(state.heroIndex + 1).padStart(2, "0");
  $("#heroTotal").textContent = String(HERO_SLIDES.length).padStart(2, "0");
}

function renderPromos() {
  const group = PROMOS.map(
    (txt) => `<span class="promo-item">${txt}</span><span class="promo-sep">&bull;</span>`
  ).join("");
  $("#promoTrack").innerHTML = `<div class="promo-group">${group}</div><div class="promo-group">${group}</div>`;
}

function renderCategories() {
  const bar = $("#categoryBar");
  bar.innerHTML = CATEGORIES.map((cat) => {
    const active = state.category === cat.id ? "on" : "";
    const media = cat.img
      ? `<img src="${cat.img}" alt="${cat.label}" loading="lazy" />`
      : `<span class="cat-card-fallback">ALL</span>`;
    return `
      <button class="cat-card ${active}" data-cat="${cat.id}" type="button">
        <span class="cat-card-media">${media}</span>
        <span class="cat-card-label">${cat.label}</span>
      </button>
    `;
  }).join("");

  bar.querySelectorAll(".cat-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.category = btn.dataset.cat;
      renderCategories();
      renderProducts();
    });
  });
}

function renderProducts() {
  const grid = $("#productsGrid");
  const filtered = PRODUCTS.filter((p) => {
    const matchCat = state.category === "all" || p.category === state.category;
    const matchQuery = !state.query || p.title.toLowerCase().includes(state.query.toLowerCase());
    return matchCat && matchQuery;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty">No matching products found.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((p) => {
    const isSaved = state.saved.includes(p.id);
    const slides = p.images.map((img) => `<div class="slide"><img src="${img}" alt="${p.title}" loading="lazy" /></div>`).join("");
    const dots = p.images.map((_, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("");
    const badge = p.offer ? `<span class="card-offer-badge">${p.offer}</span>` : "";
    const oldPrice = p.oldPrice ? `<s>${p.oldPrice.toLocaleString()} EGP</s>` : "";
    const soldOutRibbon = p.soldOut ? `<div class="sold-out-ribbon">Sold Out</div>` : "";

    return `
      <article class="card" data-id="${p.id}">
        <div class="thumb ${p.soldOut ? "is-sold-out" : ""}" data-open="${p.id}">
          ${soldOutRibbon}
          ${badge}
          <div class="slider">
            <div class="track">${slides}</div>
            ${p.images.length > 1 ? `
              <button class="sl prev" type="button" aria-label="Previous image">&lsaquo;</button>
              <button class="sl next" type="button" aria-label="Next image">&rsaquo;</button>
              <div class="dots">${dots}</div>
            ` : ""}
          </div>
          <button class="heart ${isSaved ? "on" : ""}" data-save="${p.id}" type="button" aria-label="Save item">
            <svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" /></svg>
          </button>
        </div>
        <h4 data-open="${p.id}">${p.title}</h4>
        <div class="price">${p.price.toLocaleString()} EGP ${oldPrice}</div>
        <div class="more">
          <a class="card-btn" href="product.html?id=${encodeURIComponent(p.id)}">Quick Add</a>
        </div>
      </article>
    `;
  }).join("");

  grid.querySelectorAll(".card").forEach((card) => {
    const id = card.dataset.id;
    const track = card.querySelector(".track");
    const dots = [...card.querySelectorAll(".dots i")];
    const prev = card.querySelector(".sl.prev");
    const next = card.querySelector(".sl.next");

    const syncDots = () => {
      if (!track || !dots.length) return;
      const idx = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
      dots.forEach((d, i) => d.classList.toggle("on", i === idx));
    };

    prev?.addEventListener("click", (e) => {
      e.stopPropagation();
      track.scrollBy({ left: -track.clientWidth, behavior: "smooth" });
      setTimeout(syncDots, 250);
    });
    next?.addEventListener("click", (e) => {
      e.stopPropagation();
      track.scrollBy({ left: track.clientWidth, behavior: "smooth" });
      setTimeout(syncDots, 250);
    });

    card.querySelectorAll("[data-open]").forEach((el) => {
      el.addEventListener("click", () => {
        window.location.href = `product.html?id=${encodeURIComponent(id)}`;
      });
    });

    card.querySelector("[data-save]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (state.saved.includes(id)) {
        state.saved = state.saved.filter((x) => x !== id);
      } else {
        state.saved.push(id);
      }
      saveState();
      renderProducts();
    });
  });
}

function renderReels() {
  const scroller = $("#reelsScroller");
  scroller.innerHTML = PRODUCTS.map((p) => {
    const oldHtml = p.oldPrice ? `<span class="reel-old">${p.oldPrice.toLocaleString()} EGP</span>` : "";
    const discHtml = p.offer ? `<span class="reel-disc">${p.offer}</span>` : "";

    return `
      <div class="reel-card" data-duration="${p.duration}">
        <div class="reel-media">
          <video src="${p.video}" poster="${p.images[0]}" muted loop playsinline preload="metadata"></video>
        </div>
        <button class="reel-mute-btn" type="button" aria-label="Toggle sound">🔇</button>
        <div class="reel-overlay">
          <div class="reel-overlay-top">
            <div class="reel-info">
              <div class="reel-title">${p.title}</div>
              <div class="reel-prices">
                <span class="reel-price">${p.price.toLocaleString()} EGP</span>
                ${oldHtml}
                ${discHtml}
              </div>
            </div>
            <img class="reel-mini-thumb" src="${p.images[0]}" alt="${p.title}" />
          </div>
          <a class="reel-cta" href="product.html?id=${encodeURIComponent(p.id)}">Shop Ad</a>
        </div>
      </div>
    `;
  }).join("");

  scroller.querySelectorAll(".reel-card").forEach((card) => {
    const video = card.querySelector("video");
    const muteBtn = card.querySelector(".reel-mute-btn");

    card.addEventListener("click", (e) => {
      if (e.target.closest(".reel-mute-btn, .reel-cta")) return;
      if (video.paused) {
        video.play().catch(() => {});
        card.classList.add("playing");
      } else {
        video.pause();
        card.classList.remove("playing");
      }
    });

    muteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      video.muted = !video.muted;
      muteBtn.textContent = video.muted ? "🔇" : "🔊";
    });
  });
}

function renderBag() {
  const container = $("#bagItems");
  if (!state.bag.length) {
    container.innerHTML = `<p class="muted">Your bag is empty.</p>`;
    $("#bagTotal").textContent = "0 EGP";
    return;
  }

  let total = 0;
  container.innerHTML = state.bag.map((item, idx) => {
    const prod = PRODUCTS.find((p) => p.id === item.id) || PRODUCTS[0];
    total += prod.price * item.qty;
    return `
      <div class="bag-card">
        <img class="bag-thumb" src="${prod.images[0]}" alt="${prod.title}" />
        <div>
          <strong>${prod.title}</strong>
          <div class="muted">${prod.price.toLocaleString()} EGP &times; ${item.qty}</div>
          <button class="btn small outline" data-remove="${idx}" type="button" style="margin-top:6px;">Remove</button>
        </div>
      </div>
    `;
  }).join("");

  $("#bagTotal").textContent = `${total.toLocaleString()} EGP`;

  container.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.bag.splice(Number(btn.dataset.remove), 1);
      saveState();
      renderBag();
    });
  });
}

function bindEvents() {
  $("#heroPrev").addEventListener("click", () => {
    state.heroIndex = (state.heroIndex - 1 + HERO_SLIDES.length) % HERO_SLIDES.length;
    renderHero();
  });
  $("#heroNext").addEventListener("click", () => {
    state.heroIndex = (state.heroIndex + 1) % HERO_SLIDES.length;
    renderHero();
  });

  $("#searchToggle").addEventListener("click", () => {
    $("#searchBar").classList.toggle("open");
    $("#searchInput").focus();
  });
  $("#searchInput").addEventListener("input", (e) => {
    state.query = e.target.value.trim();
    renderProducts();
  });
  $("#searchClear").addEventListener("click", () => {
    $("#searchInput").value = "";
    state.query = "";
    renderProducts();
  });

  $("#menuBtn").addEventListener("click", () => {
    $("#mobileDrawer").classList.add("open");
    document.body.classList.add("lock");
  });
  $("#drawerClose").addEventListener("click", () => {
    $("#mobileDrawer").classList.remove("open");
    document.body.classList.remove("lock");
  });

  $("#bagBtn").addEventListener("click", () => {
    renderBag();
    $("#bagDrawer").classList.add("open");
    document.body.classList.add("lock");
  });
  $("#bagClose").addEventListener("click", () => {
    $("#bagDrawer").classList.remove("open");
    document.body.classList.remove("lock");
  });

  $("#savedBtn").addEventListener("click", () => {
    const list = $("#savedList");
    if (!state.saved.length) {
      list.innerHTML = `<p class="muted">No saved items yet.</p>`;
    } else {
      list.innerHTML = state.saved.map((id) => {
        const p = PRODUCTS.find((x) => x.id === id);
        if (!p) return "";
        return `
          <div class="cart-item">
            <div><strong>${p.title}</strong><div class="muted">${p.price.toLocaleString()} EGP</div></div>
            <a class="btn dark small" href="product.html?id=${encodeURIComponent(p.id)}">View</a>
          </div>
        `;
      }).join("");
    }
    $("#savedModal").classList.add("open");
  });
  $("#savedClose").addEventListener("click", () => $("#savedModal").classList.remove("open"));

  $("#openCheckoutBtn").addEventListener("click", () => {
    $("#bagDrawer").classList.remove("open");
    const total = state.bag.reduce((sum, item) => {
      const p = PRODUCTS.find((x) => x.id === item.id);
      return sum + (p ? p.price * item.qty : 0);
    }, 0);
    $("#checkoutSummary").textContent = `Items: ${state.bag.length} — Total: ${total.toLocaleString()} EGP`;
    $("#orderSuccessBox").style.display = "none";
    $("#checkoutModal").classList.add("open");
  });
  $("#checkoutClose").addEventListener("click", () => $("#checkoutModal").classList.remove("open"));

  $("#checkoutForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const code = "STK-" + Math.floor(100000 + Math.random() * 900000);
    $("#orderCode").textContent = code;
    $("#orderSuccessBox").style.display = "block";
    state.bag = [];
    saveState();
  });

  $("#newsletterForm").addEventListener("submit", (e) => {
    e.preventDefault();
    $("#newsletterMsg").textContent = "You're on the STARK drop list.";
    $("#newsletterEmail").value = "";
  });

  setTimeout(() => $("#waBubble")?.classList.add("show"), 1800);
}

// Seed one demo item if bag is empty only on first visit? Kept clean at 0.
renderHero();
renderPromos();
renderCategories();
renderProducts();
renderReels();
updateBagBadge();
bindEvents() 

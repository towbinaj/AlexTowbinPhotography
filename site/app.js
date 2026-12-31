(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isObj = (o) => !!o && typeof o === "object" && !Array.isArray(o);
  const pad2 = (n) => String(n).padStart(2, "0");
  const monthYear = (iso) => {
    const d = iso ? new Date(iso) : null;
    return d && !isNaN(d) ? d.toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "";
  };
  // Alt text: the title, or for untitled photos "Photograph by <name>, <place>, <month>"
  // (screen readers and image search get something useful). Same rule as alt_text() in build.py.
  let altHolder = "";
  const altText = (p) => p.caption ||
    [altHolder ? `Photograph by ${altHolder}` : "Photograph", window.PhotoMeta.placeLabel(p.place), monthYear(p.taken)].filter(Boolean).join(", ");

  // ---------------- pages ----------------
  // The same page template is built as home, highlights/, collections/ and about/
  // (body data-page / data-root); ROOT leads back to the site root.
  const PAGE = /^(home|highlights|collections|about)$/.test(document.body.dataset.page || "") ? document.body.dataset.page : "home";
  const ROOT = /^(\.\.\/)*$/.test(document.body.dataset.root || "") ? document.body.dataset.root || "" : "";
  // Old links to the one-page site (#photo-…, #collection-…) now live on Work.
  if (PAGE === "home" && /^#(photo|collection)-/.test(location.hash)) {
    location.replace(ROOT + "highlights/" + location.hash);
    return;
  }
  for (const a of document.querySelectorAll("[data-nav]")) if (a.dataset.nav === PAGE) a.setAttribute("aria-current", "page");

  // ---------------- visitor counts (GoatCounter, optional) ----------------
  // No cookies, no third-party script: each count is a tiny image request to
  // the site's GoatCounter (config "goatcounter"). Not counted: browsers that
  // ask not to be tracked, local previews, and browsers marked as the owner's
  // (visit the site with #nocount, or open the editor app in that browser).
  const counter = (() => {
    let url = "";
    const off = () => {
      try { if (localStorage.getItem("at-no-count") === "1") return true; } catch { /* ignore */ }
      return navigator.doNotTrack === "1" || window.doNotTrack === "1" || /^(localhost|127\.|\[::1\])/.test(location.hostname);
    };
    function send(path, title, event) {
      if (!url || off()) return;
      const q = new URLSearchParams({ p: path, t: title || "", s: `${screen.width},${screen.height},${devicePixelRatio || 1}`, rnd: Math.random().toString(36).slice(2) });
      if (event) q.set("e", "true"); else q.set("r", document.referrer || "");
      const img = new Image();
      img.referrerPolicy = "no-referrer-when-downgrade";
      img.src = `${url}?${q}`;
    }
    return {
      init(u) { url = typeof u === "string" && /^https:\/\/[a-z0-9-]+\.goatcounter\.com\/count$/.test(u) ? u : ""; },
      page() { send(location.pathname, document.title, false); },
      event(name, title) { send(name, title, true); },
    };
  })();
  if (location.hash === "#nocount") {
    try { localStorage.setItem("at-no-count", "1"); } catch { /* ignore */ }
    history.replaceState(null, "", location.pathname + location.search);
    alert("Visits from this browser won't be counted.");
  }

  let photos = [];      // what the gallery shows (all, or one collection)
  let allPhotos = [];  // every photo shown on the site (collections, highlights, share pages)
  let workPhotos = []; // the Highlights page (/highlights/): the ★ photos, in their order
  // ---------------- images ----------------
  const srcset = (p) => p.src.map((s) => `${s.url} ${s.w}w`).join(", ");
  // Smallest rendition at least `cssWidth` CSS px wide on this screen.
  function bestSrc(p, cssWidth) {
    const need = cssWidth * Math.min(window.devicePixelRatio || 1, 2.5);
    return (p.src.find((s) => s.w >= need) || p.src[p.src.length - 1]).url;
  }
  function makeImg(p, sizes, eager) {
    const img = new Image();
    img.decoding = "async";
    img.draggable = false;
    if (!eager) img.loading = "lazy";
    img.alt = altText(p);
    img.width = p.w; img.height = p.h;
    img.sizes = sizes;
    img.srcset = srcset(p);
    img.src = p.src[Math.min(1, p.src.length - 1)].url;
    const done = () => img.classList.add("loaded");
    img.addEventListener("load", done, { once: true });
    if (img.complete && img.naturalWidth) done();
    return img;
  }

  // The wall label under a print, the same everywhere: the title, then place
  // and date in small type. Text only. Returns false when there's nothing to say.
  function wallLabel(el, title, details) {
    const parts = [title, ...details].filter(Boolean);
    el.textContent = "";
    if (!parts.length) return false;
    const t = document.createElement("span"); t.className = "cap-t"; t.textContent = parts[0];
    el.append(t);
    if (parts.length > 1) {
      const d = document.createElement("span"); d.className = "cap-p"; d.textContent = parts.slice(1).join(" · ");
      el.append(" ", d); // the space keeps the two apart for screen readers and copied text
    }
    return true;
  }
  const fullLabel = (el, p) => wallLabel(el, p.caption, [window.PhotoMeta.placeLabel(p.place), monthYear(p.taken)]);
  const countOf = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  // ---------------- chrome ----------------
  function applyConfig(cfg) {
    const name = cfg.name || (cfg.title || "Photography").replace(/\s+Photography$/i, "");
    $("bar-name").textContent = name;
    const r = cfg.rights || { holder: name, notice: `© ${new Date().getFullYear()} ${name}. All rights reserved.`, terms: "" };
    $("rights-notice").textContent = r.notice;
    $("rights-terms").textContent = r.terms;
    $("lb-credit").textContent = `© ${r.holder}`;
    altHolder = r.holder || name;
    if (cfg.built) $("footer-updated").textContent = "Updated " + monthYear(cfg.built + "T12:00:00Z");

    const h1 = $("hero-name");
    h1.setAttribute("aria-label", name);
    for (const word of name.split(/\s+/)) {
      const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
      const s = document.createElement("span"); s.textContent = word;
      w.appendChild(s); h1.appendChild(w);
    }
    $("hero-tag").textContent = cfg.tagline || "";

    if (cfg.instagram) {
      const handle = cfg.instagram.replace(/^@/, "");
      const url = `https://www.instagram.com/${encodeURIComponent(handle)}/`;
      for (const a of [$("nav-insta"), $("foot-insta")]) { a.href = url; a.hidden = false; }
      $("foot-insta").textContent = `Instagram @${handle} ↗`;
      const contact = $("rights-contact");
      const email = validEmail(cfg.prints_email);
      contact.append("For licensing, prints, or permission to use an image, ");
      if (email) {
        const m = document.createElement("a"); m.href = "mailto:" + email; m.textContent = email;
        contact.append("email ", m, " or message ");
      } else contact.append("message ");
      const link = document.createElement("a");
      link.href = url; link.target = "_blank"; link.rel = "noopener"; link.textContent = "@" + handle;
      contact.append(link, " on Instagram.");
      contact.hidden = false;
    }

    if (cfg.about) {
      // Paragraphs split on blank lines. Text only.
      const box = $("about-text"); box.textContent = "";
      String(cfg.about).split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).forEach((t) => {
        const p = document.createElement("p"); p.textContent = t; box.appendChild(p);
      });
    }
    printsEmail = validEmail(cfg.prints_email);
    if (printsEmail) {
      const t = $("prints-text"); t.textContent = "";
      const m = document.createElement("a"); m.href = `mailto:${printsEmail}?subject=${encodeURIComponent("Print inquiry")}`; m.textContent = printsEmail;
      t.append("For a print, or to license a photograph, email ", m, " with the photo’s title or link.");
      $("prints").hidden = false;
      $("lb-inquire").hidden = false;
    }
  }

  function validEmail(v) { return typeof v === "string" && /^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(v.trim()) ? v.trim() : ""; }

  // ---------------- hero slideshow ----------------
  // The slideshow: highlight No. 1 first, then 11 others picked at random
  // from all the highlights (new on each visit). With none, it shows the
  // newest few, then a random sample.
  const MAX_SLIDES = 12;
  function highlightsFrom(raw) {
    // In the highlights' own order (set in the editor: ★ filter, then Order).
    const byId = new Map(allPhotos.map((p) => [p.id, p])), out = [];
    for (const id of Array.isArray(raw) ? raw.slice(0, 5000) : []) {
      const p = typeof id === "string" && byId.get(id);
      if (p && !out.includes(p)) out.push(p);
    }
    return out;
  }
  // The first highlight, then a random n - 1 of the rest.
  function firstThenRandom(list, n) {
    const rest = list.slice(1);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return list.slice(0, 1).concat(rest.slice(0, n - 1));
  }
  function hero(highlights) {
    const media = $("hero-media");
    const rest = allPhotos.slice(3).sort(() => Math.random() - 0.5);
    const picks = highlights.length ? firstThenRandom(highlights, MAX_SLIDES) : allPhotos.slice(0, 3).concat(rest).slice(0, 6);
    const slides = picks.map((p, i) => {
      // Each slide is a framed print with its wall label, one unit, sized in
      // style.css from the photo's shape (--r) so the label lines up with the print.
      const s = document.createElement("div"); s.className = "slide"; s.inert = i > 0;
      const fig = document.createElement("figure"); fig.style.setProperty("--r", String(p.w / p.h));
      const a = document.createElement("a");
      a.href = `${ROOT}highlights/#photo-${encodeURIComponent(p.id)}`;
      a.setAttribute("aria-label", `Open: ${altText(p)}`);
      const img = makeImg(p, "(max-width: 860px) 100vw, 45vw", i === 0);
      a.appendChild(img);
      a.addEventListener("click", (e) => { e.preventDefault(); openPhoto(photos.indexOf(p), img); });
      const cap = document.createElement("figcaption"); cap.className = "label-wall";
      fullLabel(cap, p);
      if (picks.length > 1) {
        const n = document.createElement("span"); n.className = "hero-index"; n.setAttribute("aria-hidden", "true");
        n.textContent = `${i + 1} / ${picks.length}`;
        cap.appendChild(n);
      }
      fig.append(a, cap); s.appendChild(fig); media.appendChild(s);
      return s;
    });
    let cur = 0;
    // Load the next print while this one shows, and only switch once it has
    // loaded, so the wipe never reveals an empty frame.
    const img = (i) => slides[i].querySelector("img");
    const warm = (i) => { if (slides.length > 1) img(i).loading = "eager"; };
    const ready = (i) => img(i).complete && img(i).naturalWidth > 0;
    const show = (i) => {
      slides.forEach((s) => s.classList.remove("was"));
      slides[cur].classList.replace("on", "was"); slides[cur].inert = true;
      cur = i;
      slides[cur].classList.add("on"); slides[cur].inert = false;
      warm((cur + 1) % slides.length);
    };
    slides[0].classList.add("on");
    warm(1 % slides.length);
    // Hold the print while someone points at it or has reached it by keyboard.
    const canHover = matchMedia("(hover: hover)").matches;
    const held = () => (canHover && slides[cur].firstChild.matches(":hover")) || !!slides[cur].querySelector(":focus-visible");
    if (slides.length > 1 && !reduceMotion) {
      setInterval(() => {
        const next = (cur + 1) % slides.length;
        if (!document.hidden && $("lightbox").hidden && !held() && ready(next)) show(next);
      }, 5200);
    }
  }

  // ---------------- gallery (Highlights, and an open collection) ----------------
  const masonry = $("masonry");
  const tiles = [];

  // The highlights hang like the Collections covers: equal columns (set in
  // style.css), one height per row. Up to square: a landscape photo is shorter
  // instead of shrinking its neighbors.
  function hang() {
    masonry.className = "masonry wall";
    masonry.replaceChildren(...tiles);
    const cols = getComputedStyle(masonry).gridTemplateColumns.split(" ");
    const r = photos.map((p) => p.w / p.h);
    tiles.forEach((t, i) => {
      const from = i - i % cols.length, rmax = Math.min(1, Math.max(...r.slice(from, from + cols.length)));
      const share = Math.min(1, r[i] / rmax);
      t.style.flex = "";
      t.style.setProperty("--share", String(share));
      t.querySelector("img").sizes = `${Math.ceil(parseFloat(cols[0]) * share)}px`;
    });
  }

  // An open collection (up to hundreds of photos) is denser.
  // Justified rows: fill each row until it would be shorter than the target
  // height; the last row keeps the target height instead of stretching.
  function rowHeight(w) { return w >= 1400 ? 340 : w >= 1000 ? 290 : w >= 640 ? 230 : 190; }
  function layout() {
    if (photos === workPhotos) return hang();
    const W = masonry.clientWidth, H = rowHeight(W);
    const gap = parseFloat(getComputedStyle(masonry).columnGap) || 0;
    masonry.className = "masonry rows";
    const rows = [];
    let row = [], sum = 0, prevH = H;
    const close = (last) => {
      const el = document.createElement("div"); el.className = "row" + (last ? " last" : "");
      const h = last ? Math.min(H, prevH) : (W - gap * (row.length - 1)) / sum;
      prevH = h;
      for (const { t, r } of row) {
        t.style.flex = last ? `0 0 ${h * r}px` : `${r} 1 0`;
        t.querySelector("img").sizes = `${Math.ceil(h * r)}px`;
        el.appendChild(t);
      }
      rows.push(el); row = []; sum = 0;
    };
    tiles.forEach((t, i) => {
      const p = photos[i], r = p.w / p.h;
      row.push({ t, r }); sum += r;
      if ((W - gap * (row.length - 1)) / sum <= H) close(false);
    });
    if (row.length) close(true);
    masonry.replaceChildren(...rows);
  }

  function buildTiles() {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -6% 0px" });
    photos.forEach((p, i) => {
      const a = document.createElement("a");
      a.className = "ph";
      a.href = `#photo-${p.id}`;
      a.setAttribute("aria-label", `Open: ${altText(p)}`);
      const frame = document.createElement("div");
      frame.className = "frame";
      frame.style.backgroundImage = `url("${p.lqip}")`;
      frame.style.aspectRatio = `${p.w} / ${p.h}`;
      frame.appendChild(makeImg(p, "33vw", false));
      const meta = document.createElement("div");
      meta.className = "meta label-wall";
      // Label: title (or month), then the place, if any.
      wallLabel(meta, p.caption || monthYear(p.taken), [window.PhotoMeta.placeLabel(p.place)]);
      a.append(frame, meta);
      a.addEventListener("click", (e) => { e.preventDefault(); openPhoto(i, frame.firstChild); });
      if (reduceMotion) a.classList.add("in"); else io.observe(a);
      tiles.push(a);
    });
  }

  // Run `fn` as a view transition. If another one interrupts it, the DOM update
  // still happens; the rejected animation promises are expected, so swallow them.
  function transition(fn) {
    const t = document.startViewTransition(fn);
    t.ready.catch(() => {}); t.finished.catch(() => {});
    return t;
  }

  // ---------------- lightbox ----------------
  const lb = $("lightbox"), lbImg = $("lb-img");
  let current = -1, lastFocus = null;

  function lbTargetWidth(p) {
    const stage = $("lb-stage").getBoundingClientRect();
    const w = stage.width || innerWidth, h = (stage.height || innerHeight) - 76;
    return Math.min(w, h * (p.w / p.h));
  }

  function setLbImage(p, placeholderSrc) {
    lbImg.alt = altText(p);
    lbImg.width = p.w; lbImg.height = p.h;
    if (placeholderSrc) lbImg.src = placeholderSrc;
    const want = bestSrc(p, lbTargetWidth(p));
    if (lbImg.src.endsWith(want)) return;
    const hi = new Image();
    hi.src = want;
    const idx = current;
    hi.decode().then(() => { if (current === idx) lbImg.src = want; }).catch(() => { if (current === idx) lbImg.src = want; });
  }

  function fillBar() {
    const p = photos[current];
    $("lb-count").textContent = `${pad2(current + 1)} / ${pad2(photos.length)}`;
    fullLabel($("lb-caption"), p);
    const label = fullLabel($("lb-info-text"), p); // phones: own line (the bar is too narrow)
    const inColl = collLink(p);
    $("lb-info").hidden = !label && !inColl;
    if (printsEmail) $("lb-inquire").href = inquireHref(p);
    counter.event(`photo/${p.id}`, p.caption || monthYear(p.taken));
    history.replaceState(null, "", `#photo-${p.id}`);
    for (const d of [1, -1]) { // warm the neighbours
      const n = photos[(current + d + photos.length) % photos.length];
      new Image().src = bestSrc(n, lbTargetWidth(n));
    }
  }

  // "Part of <collection> · 3 of 12" under the caption, linking to the series.
  // Viewing inside that collection already, it's just the name (no link).
  let photoColl = new Map(); // photo id -> its collection {name, slug, items}
  function collLink(p) {
    const c = photoColl.get(p.id);
    for (const a of [$("lb-coll"), $("lb-coll-m")]) {
      a.hidden = !c;
      if (!c) continue;
      const inside = PAGE === "highlights" && groups.hash() === "#collection-" + c.slug;
      const em = document.createElement("em"); em.textContent = c.name;
      a.replaceChildren(inside ? "" : "Part of ", em, inside ? "" : ` · ${c.items.indexOf(p) + 1} of ${c.items.length}`);
      if (inside) { a.removeAttribute("href"); a.removeAttribute("data-slug"); }
      else { a.href = `${ROOT}highlights/#collection-${c.slug}`; a.dataset.slug = c.slug; }
    }
    return !!c;
  }
  for (const a of [$("lb-coll"), $("lb-coll-m")]) {
    a.addEventListener("click", (e) => {
      const slug = a.dataset.slug;
      if (!slug) { e.preventDefault(); return; }
      if (PAGE !== "highlights") return; // other pages: a normal link to it on Highlights
      e.preventDefault();
      closePhoto(true); // no morph back: the gallery is about to change
      groups.select(slug, true);
    });
  }

  function openPhoto(i, fromImg) {
    if (i < 0) return;
    lastFocus = document.activeElement;
    current = i;
    const p = photos[i];
    const reveal = () => {
      if (fromImg) fromImg.style.viewTransitionName = "";
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      setLbImage(p, fromImg && fromImg.currentSrc ? fromImg.currentSrc : p.src[1] ? p.src[1].url : p.src[0].url);
      fillBar();
    };
    if (document.startViewTransition && fromImg && !reduceMotion) {
      fromImg.style.viewTransitionName = "active-photo";
      transition(reveal);
    } else {
      lb.classList.add("anim-in");
      reveal();
    }
    $("lb-close").focus({ preventScroll: true });
  }

  function step(d) {
    current = (current + d + photos.length) % photos.length;
    const p = photos[current];
    const go = () => { setLbImage(p, p.src[Math.min(1, p.src.length - 1)].url); fillBar(); };
    if (document.startViewTransition && !reduceMotion) transition(go); else go();
  }

  function closePhoto(instant) {
    if (lb.hidden) return;
    const target = instant === true ? null : tiles[current] && tiles[current].querySelector("img");
    const r = target && target.getBoundingClientRect();
    const visible = r && r.bottom > 0 && r.top < innerHeight;
    const hide = () => {
      lb.hidden = true;
      lb.classList.remove("anim-in");
      document.body.style.overflow = "";
      if (visible) target.style.viewTransitionName = "active-photo";
    };
    history.replaceState(null, "", location.pathname + location.search + groups.hash());
    if (document.startViewTransition && visible && !reduceMotion) {
      transition(hide).finished.finally(() => { target.style.viewTransitionName = ""; }).catch(() => {});
    } else {
      hide();
      if (target) target.style.viewTransitionName = "";
    }
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  $("lb-close").addEventListener("click", closePhoto);
  // Share: the photo's own page (p/<id>/, built for shown photos) so link
  // previews show this photo; photos released since the last build fall back
  // to the gallery link. Phones get the share sheet; computers copy the link.
  $("lb-share").addEventListener("click", async () => {
    const p = photos[current];
    if (!p) return;
    const url = new URL(p.page ? `${ROOT}p/${encodeURIComponent(p.id)}/` : `${ROOT}highlights/#photo-${encodeURIComponent(p.id)}`, location.href).href;
    counter.event(`share/${p.id}`, p.caption || "Share");
    const btn = $("lb-share"), say = (t) => { btn.textContent = t; setTimeout(() => { btn.textContent = "Share"; }, 1800); };
    if (navigator.share) {
      try { await navigator.share({ title: p.caption || document.title, url }); } catch { /* cancelled */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); say("Link copied"); } catch { prompt("Copy this link:", url); }
  });
  // Inquire: an email link to the prints address with the photo's title and
  // link filled in (kept up to date by fillBar for the photo on screen).
  let printsEmail = "";
  function inquireHref(p) {
    const title = p.caption || `Photo from ${monthYear(p.taken) || "the gallery"}`;
    const link = new URL(p.page ? `${ROOT}p/${encodeURIComponent(p.id)}/` : `${ROOT}highlights/#photo-${encodeURIComponent(p.id)}`, location.href).href;
    return `mailto:${printsEmail}?subject=${encodeURIComponent("Print inquiry: " + title)}&body=${encodeURIComponent(`Hi Alex,\n\nI'm interested in a print of "${title}".\n${link}\n\nSize / questions:\n`)}`;
  }
  $("lb-inquire").addEventListener("click", () => { const p = photos[current]; if (p) counter.event(`inquire/${p.id}`, p.caption || "Inquire"); });
  $("lb-prev").addEventListener("click", () => step(-1));
  $("lb-next").addEventListener("click", () => step(1));
  $("lb-stage").addEventListener("click", (e) => { if (e.target === e.currentTarget) closePhoto(); });
  const typing = (t) => t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (typing(e.target)) { if (e.key === "Escape") e.target.blur(); return; }
    if (e.key === "Escape") closePhoto();
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
  });
  let tx = null, ty = null;
  lb.addEventListener("touchstart", (e) => { if (e.touches.length === 1) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; } }, { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    tx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) step(dx < 0 ? 1 : -1);
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) closePhoto(); // swipe down to close
  });
  // Discourage casual saving: no right-click menu or dragging on photos.
  const guarded = (t) => t && t.closest && (t.tagName === "IMG" || t.closest(".ph, .hero-media, .ccard, .lb-stage"));
  document.addEventListener("contextmenu", (e) => { if (guarded(e.target)) e.preventDefault(); });
  document.addEventListener("dragstart", (e) => { if (guarded(e.target)) e.preventDefault(); });

  // Editing lives in the editor app (/edit/). The old #edit mode is gone; drop
  // what it left in this browser (its GitHub key and on/off flag).
  try { for (const k of ["at-data-key", "at-title-key", "at-title-edit"]) localStorage.removeItem(k); } catch { /* ignore */ }

  // ---------------- live titles & order (data repo) ----------------
  // photos.json has the titles/order baked in at the last build. The page also
  // reads curation.json from the public data repo, so edits show up within
  // minutes without a rebuild. That file is untrusted: only string titles for
  // known photo ids (cleaned like the build does), known ids in the order,
  // a size cap, and everything is rendered as text.
  const MAX_DATA = 512 * 1024;
  async function loadLive(url) {
    if (!/^https:\/\/raw\.githubusercontent\.com\/[\w.-]+\/[\w.-]+\/main\/curation\.json$/.test(url || "")) return null;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2500); // slow network: keep the baked copy
    try {
      const r = await fetch(url, { cache: "no-cache", credentials: "omit", referrerPolicy: "no-referrer", signal: ctl.signal });
      if (!r.ok) return null;
      const text = await r.text();
      return text.length > MAX_DATA ? null : JSON.parse(text);
    } catch { return null; } finally { clearTimeout(timer); }
  }
  function applyLive(list, data) {
    if (!isObj(data)) return list;
    const titles = isObj(data.titles) ? data.titles : {};
    for (const p of list) {
      const raw = Object.prototype.hasOwnProperty.call(titles, p.id) ? titles[p.id] : "";
      const t = typeof raw === "string" ? window.cleanTitle(raw) : "";
      const album = "album_caption" in p ? p.album_caption : p.caption;
      if (!("album_caption" in p)) p.album_caption = p.caption || "";
      p.caption = t || album || "";
    }
    // Tags (only names in the tag library) and city/region/country places.
    const M = window.PhotoMeta, lib = new Map();
    for (const t of Array.isArray(data.tags) ? data.tags.slice(0, 300) : []) {
      const n = typeof t === "string" ? M.cleanTag(t) : "";
      if (n && !lib.has(n.toLowerCase())) lib.set(n.toLowerCase(), n);
    }
    const ptags = isObj(data.photo_tags) ? data.photo_tags : {}, locs = isObj(data.locations) ? data.locations : {};
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const removed = M.noPlace(data);
    for (const p of list) {
      const names = own(ptags, p.id) && Array.isArray(ptags[p.id]) ? ptags[p.id].slice(0, 30) : [];
      const tags = [];
      for (const t of names) { const n = typeof t === "string" ? lib.get(M.cleanTag(t).toLowerCase()) : undefined; if (n && !tags.includes(n)) tags.push(n); }
      if (tags.length) p.tags = tags; else delete p.tags;
      const pl = M.placeFor(p.id, own(locs, p.id) ? locs[p.id] : null, removed, p.auto_place);
      if (pl) p.place = pl; else delete p.place;
    }
    if (!Array.isArray(data.order)) return list;
    const known = new Set(list.map((p) => p.id)), rank = new Map();
    for (const id of data.order.slice(0, 5000)) if (typeof id === "string" && known.has(id) && !rank.has(id)) rank.set(id, rank.size);
    if (!rank.size) return list;
    // Same rule as the build: photos not placed yet come first.
    return list.filter((p) => !rank.has(p.id))
      .concat(list.filter((p) => rank.has(p.id)).sort((a, b) => rank.get(a.id) - rank.get(b.id)));
  }

  // ---------------- collections ----------------
  // Named series from the data repo (set in the editor app). When there are
  // any, #collection-<name> on the Highlights address shows one, in its own
  // order, with a row of pills to switch between collections. Highlights
  // itself has no pills (owner, 2026-12-31): they lead away from it. The data is untrusted: names cleaned like
  // titles, only known photo ids, a photo in one collection at most.
  const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const groups = (() => {
    const nav = $("collections"), title = $("work-title");
    const allTitle = Array.from(title.childNodes, (n) => n.cloneNode(true));
    let list = [], active = null;

    function clean(raw) {
      const known = new Map(allPhotos.map((p) => [p.id, p])), used = new Set(), names = new Set(), slugs = new Set(), out = [];
      for (const c of Array.isArray(raw) ? raw.slice(0, 100) : []) {
        if (!isObj(c)) continue;
        const name = [...window.cleanTitle(String(c.name || ""))].slice(0, 60).join("").trim();
        if (!name || names.has(name.toLowerCase())) continue;
        const items = [];
        for (const id of Array.isArray(c.photos) ? c.photos.slice(0, 5000) : []) {
          if (typeof id === "string" && known.has(id) && !used.has(id)) { used.add(id); items.push(known.get(id)); }
        }
        if (!items.length) continue;
        names.add(name.toLowerCase());
        let slug = fold(name).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "series";
        for (let n = 2; slugs.has(slug); n++) slug = slug.replace(/-\d+$/, "") + "-" + n;
        slugs.add(slug);
        out.push({ name, slug, items });
      }
      return out;
    }
    function render() {
      nav.textContent = "";
      nav.hidden = active === null;
      $("empty").hidden = photos.length > 0;
      // An open collection belongs to Collections, in the menu and the link above its name.
      for (const a of document.querySelectorAll("[data-nav]")) {
        if (a.dataset.nav === (active === null ? "highlights" : "collections")) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      }
      const up = $("page-back");
      up.hidden = active === null; up.textContent = "";
      if (active === null) return;
      const back = document.createElement("a"); back.href = ROOT + "collections/"; back.textContent = "← All collections";
      up.appendChild(back);
      const add = (label, slug, n) => {
        const b = document.createElement("button");
        b.type = "button"; b.setAttribute("aria-pressed", String(active === slug));
        b.append(label);
        const c = document.createElement("span"); c.className = "n"; c.textContent = n; b.appendChild(c);
        b.addEventListener("click", () => api.select(slug, true));
        nav.appendChild(b);
      };
      for (const c of list) add(c.name, c.slug, c.items.length);
      // Phones: the pills scroll sideways; keep the chosen one in view.
      const on = nav.querySelector('[aria-pressed="true"]');
      if (on) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
    }
    const api = {
      init(raw) {
        list = clean(raw);
        const m = location.hash.match(/^#collection-(.+)$/);
        active = m && list.some((c) => c.slug === m[1]) ? m[1] : null;
        if (active) api.select(active, true); else render();
      },
      select(slug, scroll) {
        const c = list.find((x) => x.slug === slug) || null;
        if ((c ? c.slug : null) === active && photos === (c ? c.items : workPhotos)) return;
        active = c ? c.slug : null;
        photos = c ? c.items : workPhotos;
        if (c) counter.event(`collection/${c.slug}`, c.name);
        title.replaceChildren(...(c ? [document.createTextNode(c.name)] : allTitle.map((n) => n.cloneNode(true))));
        $("page-sub").textContent = countOf(photos.length, "photograph");
        tiles.length = 0;
        buildTiles();
        layout();
        render();
        if (!/^#photo-/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search + api.hash());
        if (scroll) $("page-head").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
      },
      hash: () => (active ? "#collection-" + active : ""),
      parse: (raw) => clean(raw), // [{name, slug, items}] for the header link and the Collections page
    };
    addEventListener("hashchange", () => {
      const m = location.hash.match(/^#collection-(.+)$/);
      if (m) api.select(m[1], true);
    });
    return api;
  })();

  // ---------------- boot ----------------
  let lastW = 0, rt;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => { if (masonry.clientWidth !== lastW) { lastW = masonry.clientWidth; layout(); } }, 150);
  });

  // Collections page: covers (each series' first photo, shown whole) under a
  // heading per year, newest first; within a year, the owner's order. The year
  // comes from the name ("Italy 2026"), else from when most of its photos were taken.
  const YEAR = /\b(?:19|20)\d\d\b/;
  function yearOf(c) {
    const named = c.name.match(YEAR);
    if (named) return named[0];
    const n = new Map();
    for (const p of c.items) { const y = String(p.taken || "").slice(0, 4); if (YEAR.test(y)) n.set(y, (n.get(y) || 0) + 1); }
    return [...n].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0])).map(([y]) => y)[0] || "";
  }
  function coverCard(c, year) {
    const p = c.items[0];
    const a = document.createElement("a"); a.className = "ccard"; a.href = `${ROOT}highlights/#collection-${c.slug}`;
    a.style.setProperty("--r", String(p.w / p.h));
    const n = document.createElement("span"); n.className = "cname";
    // Under its year's heading, "Italy 2026" is just "Italy".
    n.textContent = (year && c.name.endsWith(" " + year) && c.name.slice(0, -5).trim()) || c.name;
    const k = document.createElement("span"); k.className = "ccount mono"; k.textContent = countOf(c.items.length, "photograph");
    a.setAttribute("aria-label", `${c.name}, ${k.textContent}`);
    a.append(makeImg(p, "(max-width: 700px) 50vw, 25vw", false), n, k);
    a.addEventListener("click", () => counter.event(`collection/${c.slug}`, c.name));
    return a;
  }
  function renderCollections(list) {
    const years = new Map();
    for (const c of list) { const y = yearOf(c); if (!years.has(y)) years.set(y, []); years.get(y).push(c); }
    $("cyears").replaceChildren(...[...years].sort((a, b) => b[0].localeCompare(a[0])).map(([y, cs]) => {
      const s = document.createElement("section"); s.className = "cyear";
      const h = document.createElement("h2"); h.textContent = y || "More";
      const g = document.createElement("div"); g.className = "cgrid";
      // Up to square: a landscape cover is shorter instead of shrinking the rest.
      g.style.setProperty("--rmax", String(Math.min(1, Math.max(...cs.map((c) => c.items[0].w / c.items[0].h)))));
      g.append(...cs.map((c) => coverCard(c, y)));
      s.append(h, g);
      return s;
    }));
    $("colls-empty").hidden = list.length > 0;
  }

  // About page: the first highlight (else the first photo) beside the
  // bio, shown whole, with its label and a link into the gallery.
  function aboutPhoto(p) {
    if (!p) return;
    const link = $("about-print");
    link.href = `${ROOT}highlights/#photo-${encodeURIComponent(p.id)}`;
    link.setAttribute("aria-label", `View in the gallery: ${altText(p)}`);
    link.replaceChildren(makeImg(p, "(max-width: 900px) 100vw, 45vw", true));
    fullLabel($("about-cap"), p);
    $("about-fig").hidden = false;
  }

  const cfgReady = fetch(ROOT + "config.json").then((r) => r.json()).catch(() => ({}));
  Promise.all([
    cfgReady,
    fetch(ROOT + "photos.json").then((r) => r.json()).catch(() => []),
    cfgReady.then((cfg) => loadLive(cfg.data_url)),
  ]).then(([cfg, list, live]) => {
    // Live collections when the data repo answered, else the copy baked in at build.
    const rawCollections = isObj(live) ? live.collections : cfg.collections;
    const rawHighlights = isObj(live) ? live.highlights : cfg.highlights;
    applyConfig(cfg);
    counter.init(cfg.counter);
    counter.page();
    // Hidden photos (not released, or pulled back in the editor) are left out
    // everywhere: gallery, slideshow, collections. Live rule when the data repo
    // answered, else the flag baked in at build.
    const vis = isObj(live) ? window.PhotoMeta.visibility(live) : null;
    const listed = Array.isArray(list) ? applyLive(list, live) : [];
    // Image paths in photos.json are relative to the site root.
    for (const p of listed) for (const s of p.src || []) if (!/^(https?:|\/)/.test(s.url)) s.url = ROOT + s.url;
    allPhotos = listed.filter((p) => (vis ? window.PhotoMeta.isShown(p.id, p.added, vis) : !p.draft));
    // The Highlights page (/highlights/): the ★ photos in their own order (set in
    // the editor). The rest appear in their collection and on share pages.
    const highlights = highlightsFrom(rawHighlights);
    workPhotos = photos = highlights;
    const collections = groups.parse(rawCollections);
    photoColl = new Map(collections.flatMap((c) => c.items.map((p) => [p.id, c])));
    $("nav-collections").hidden = !collections.length;
    if (PAGE === "collections") {
      renderCollections(collections);
      if (collections.length) $("page-sub").textContent = `${countOf(collections.reduce((n, c) => n + c.items.length, 0), "photograph")} in ${countOf(collections.length, "collection")}`;
      return;
    }
    if (PAGE === "about") { aboutPhoto(highlights[0] || allPhotos[0]); return; }
    if (!allPhotos.length || (PAGE === "highlights" && !workPhotos.length && !collections.length)) {
      $("empty").hidden = false; $("hero-media").hidden = true; return;
    }
    if (PAGE === "home") {
      // Home: the intro and the slideshow. A slide opens in the viewer, which
      // steps through all the highlights.
      if (!highlights.length) photos = allPhotos;
      hero(highlights);
      return;
    }
    $("page-sub").textContent = countOf(workPhotos.length, "photograph");
    buildTiles();
    lastW = masonry.clientWidth;
    layout();
    groups.init(rawCollections);
    const m = location.hash.match(/^#photo-(.+)$/);
    if (m) {
      // A photo that's only in a collection opens within that collection.
      if (!photos.some((p) => p.id === m[1])) {
        const c = collections.find((x) => x.items.some((p) => p.id === m[1]));
        if (c) groups.select(c.slug, false);
      }
      openPhoto(photos.findIndex((p) => p.id === m[1]), null);
    }
  });
})();

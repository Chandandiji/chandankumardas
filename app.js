(() => {
  const data = window.SITE_CONTENT || { journal: [], photos: [], videos: [] };
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const safeUrl = value => {
    if (typeof value !== "string" || !value.trim()) return "";
    try { const url = new URL(value, window.location.href); return ["http:", "https:"].includes(url.protocol) ? url.href : ""; }
    catch { return ""; }
  };
  const journalList = document.querySelector("#journal-list");
  const emptyJournal = document.querySelector("#journal-empty");
  const filters = document.querySelector("#journal-filters");
  const search = document.querySelector("#journal-search");
  const entries = Array.isArray(data.journal) ? data.journal : [];
  let activeCategory = "Sab kuch";

  const categories = ["Sab kuch", ...new Set(entries.map(post => post.category).filter(Boolean))];
  filters.innerHTML = categories.map(category => `<button class="filter-button${category === activeCategory ? " active" : ""}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("");

  function renderJournal() {
    const query = search.value.trim().toLocaleLowerCase("hi");
    const visible = entries.filter(post => (activeCategory === "Sab kuch" || post.category === activeCategory) && `${post.title} ${post.excerpt} ${post.category}`.toLocaleLowerCase("hi").includes(query));
    journalList.innerHTML = visible.map((post, index) => `<article class="journal-card"><div class="card-meta"><span>${escapeHtml(post.date)}</span><span class="card-category">${escapeHtml(post.category)}</span></div><h3>${escapeHtml(post.title)}</h3><p>${escapeHtml(post.excerpt)}</p><div class="card-bottom"><span>${escapeHtml(post.readTime || "JOURNAL NOTE")}</span><span class="card-arrow" aria-hidden="true">↗</span></div></article>`).join("");
    emptyJournal.hidden = visible.length > 0;
  }
  filters.addEventListener("click", event => {
    const button = event.target.closest("button[data-category]");
    if (!button) return;
    activeCategory = button.dataset.category;
    filters.querySelectorAll("button").forEach(item => item.classList.toggle("active", item === button));
    renderJournal();
  });
  search.addEventListener("input", renderJournal);
  renderJournal();

  const photos = Array.isArray(data.photos) ? data.photos : [];
  document.querySelector("#photo-list").innerHTML = photos.map((photo, index) => {
    const url = safeUrl(photo.url);
    const image = safeUrl(photo.image);
    return `<article class="photo-card">${image ? `<img class="photo-image" src="${escapeHtml(image)}" alt="${escapeHtml(photo.alt || photo.caption || "Photo journal image")}" loading="lazy">` : ""}<span class="photo-symbol" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span><span class="photo-number">${String(index + 1).padStart(2, "0")} / ${String(photos.length).padStart(2, "0")}</span><span class="photo-caption">${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(photo.caption)} ↗</a>` : escapeHtml(photo.caption)}</span></article>`;
  }).join("");
  document.querySelector("#photos-empty").hidden = photos.length > 0;

  const videos = Array.isArray(data.videos) ? data.videos : [];
  document.querySelector("#video-list").innerHTML = videos.map(video => {
    const url = safeUrl(video.url);
    return `<article class="video-card"><a class="video-thumb" href="${escapeHtml(url || "#videos")}"${url ? ' target="_blank" rel="noopener noreferrer"' : ""} aria-label="${escapeHtml(video.title)} dekhein"><span class="play-icon" aria-hidden="true">▶</span><span class="video-thumb-label">VIDEO NOTE</span></a><div class="video-info"><div class="card-meta"><span>${escapeHtml(video.date || "SHARE THIS")}</span><span class="card-category">${escapeHtml(video.source || "VIDEO")}</span></div><h3>${escapeHtml(video.title)}</h3><p>${escapeHtml(video.description || "")}</p>${url ? `<a class="video-watch" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">VIDEO DEKHEIN ↗</a>` : ""}</div></article>`;
  }).join("");
  document.querySelector("#videos-empty").hidden = videos.length > 0;

  if (data.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    const link = document.querySelector("#email-link");
    link.href = `mailto:${data.email}`;
    link.setAttribute("aria-label", `Email ${data.email}`);
  }
  document.querySelector("#year").textContent = new Date().getFullYear();
  const menuButton = document.querySelector(".menu-toggle");
  const navigation = document.querySelector("#site-nav");
  menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(isOpen));
    navigation.classList.toggle("open", isOpen);
  });
  navigation.addEventListener("click", event => {
    if (event.target.closest("a")) {
      navigation.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
    }
  });
})();

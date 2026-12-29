(async () => {
  const fallback = window.SITE_CONTENT || { journal: [], photos: [], videos: [] };
  const config = window.SUPABASE_CONFIG || {};
  async function loadManagedContent() {
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url || "") || !config.anonKey) return fallback;
    const headers = { apikey: config.anonKey };
    if (config.anonKey.startsWith("eyJ")) headers.Authorization = `Bearer ${config.anonKey}`;
    async function get(path) {
      const response = await fetch(`${config.url}${path}`, { headers });
      if (!response.ok) throw new Error(`Content request fail hua (${response.status}).`);
      return response.json();
    }
    try {
      const [posts, photos, submissions] = await Promise.all([
        get("/rest/v1/site_posts?select=*&published=eq.true&order=created_at.desc"),
        get("/rest/v1/site_photos?select=*&published=eq.true&order=created_at.desc"),
        get("/rest/v1/public_approved_submissions?select=id,name,story,published_image_path,created_at&order=created_at.desc")
      ]);
      const publicImage = path => `${config.url}/storage/v1/object/public/site-media/${path.split("/").map(encodeURIComponent).join("/")}`;
      return {
        ...fallback,
        journal: posts.map(post => ({
          title: post.title,
          category: post.category,
          excerpt: post.excerpt,
          body: post.body,
          date: post.date_label,
          readTime: post.read_time
        })),
        photos: photos.map(photo => ({
          caption: photo.caption,
          alt: photo.alt,
          image: publicImage(photo.image_path)
        })),
        community: submissions.map(item => ({
          name: item.name,
          story: item.story,
          image: item.published_image_path ? publicImage(item.published_image_path) : ""
        }))
      };
    } catch (error) {
      console.error("Supabase se published content load nahi hua; saved static content dikhaya ja raha hai.", error);
      return fallback;
    }
  }
  const data = await loadManagedContent();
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
    journalList.innerHTML = visible.map(post => `<article class="journal-card"><div class="card-meta"><span>${escapeHtml(post.date)}</span><span class="card-category">${escapeHtml(post.category)}</span></div><h3>${escapeHtml(post.title)}</h3><p>${escapeHtml(post.excerpt)}</p>${post.body ? `<details class="post-full"><summary>Poora padhein</summary><p>${escapeHtml(post.body)}</p></details>` : ""}<div class="card-bottom"><span>${escapeHtml(post.readTime || "JOURNAL NOTE")}</span><span class="card-arrow" aria-hidden="true">↗</span></div></article>`).join("");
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

  const community = Array.isArray(data.community) ? data.community : [];
  const communitySection = document.querySelector("#community-section");
  document.querySelector("#community-list").innerHTML = community.map((item, index) => `<article class="journal-card">${item.image ? `<img class="community-image" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)} ki photo" loading="lazy">` : ""}<div class="card-meta"><span>COMMUNITY STORY</span><span class="card-category">${String(index + 1).padStart(2, "0")}</span></div><h3>${escapeHtml(item.name)} ki kahani</h3><p class="community-story">${escapeHtml(item.story)}</p></article>`).join("");
  communitySection.hidden = community.length === 0;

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

  const themeToggle = document.querySelector(".theme-toggle");
  const themeIcon = themeToggle.querySelector(".theme-icon");
  const savedTheme = localStorage.getItem("theme");
  const preferredTheme = savedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const isDark = theme === "dark";
    themeIcon.textContent = isDark ? "☀" : "☾";
    themeToggle.setAttribute("aria-label", isDark ? "Light mode chalu karein" : "Dark mode chalu karein");
    themeToggle.title = isDark ? "Light mode" : "Dark mode";
    document.querySelector('meta[name="theme-color"]').setAttribute("content", isDark ? "#171b18" : "#f5f3ec");
  }
  setTheme(preferredTheme);
  themeToggle.addEventListener("click", () => {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", theme);
    setTheme(theme);
  });

  const aiPanel = document.querySelector("#ai-panel");
  const whatsappPanel = document.querySelector("#whatsapp-panel");
  const aiButton = document.querySelector(".ai-button");
  const whatsappButton = document.querySelector(".whatsapp-button");
  function closePanel(panel, button) {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
  }
  function openPanel(panel, button) {
    [aiPanel, whatsappPanel].forEach(other => { if (other !== panel) other.hidden = true; });
    [aiButton, whatsappButton].forEach(other => { if (other !== button) other.setAttribute("aria-expanded", "false"); });
    panel.hidden = false;
    button.setAttribute("aria-expanded", "true");
  }
  aiButton.addEventListener("click", () => aiPanel.hidden ? openPanel(aiPanel, aiButton) : closePanel(aiPanel, aiButton));
  whatsappButton.addEventListener("click", () => whatsappPanel.hidden ? openPanel(whatsappPanel, whatsappButton) : closePanel(whatsappPanel, whatsappButton));
  document.querySelectorAll(".panel-close").forEach(button => button.addEventListener("click", () => {
    const panel = document.querySelector(`#${button.dataset.close}`);
    closePanel(panel, panel.id === "ai-panel" ? aiButton : whatsappButton);
  }));

  const whatsappNumber = String(data.whatsapp || "").replace(/\D/g, "");
  const whatsappLink = document.querySelector("#whatsapp-link");
  const prefilledMessage = encodeURIComponent("Namaste Chandan! Mujhe website ke baare mein baat karni hai.");
  whatsappLink.href = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${prefilledMessage}` : "#";
  if (!whatsappNumber) whatsappLink.addEventListener("click", event => event.preventDefault());

  const aiMessages = document.querySelector("#ai-messages");
  const aiForm = document.querySelector("#ai-form");
  const aiInput = document.querySelector("#ai-input");
  function addMessage(text, type) {
    const message = document.createElement("div");
    message.className = `chat-message ${type}-message`;
    message.textContent = text;
    aiMessages.appendChild(message);
    aiMessages.scrollTop = aiMessages.scrollHeight;
  }
  function answerQuestion(question) {
    const text = question.toLocaleLowerCase("hi");
    if (/namaste|hello|hi\b|hey/.test(text)) return "Namaste! Main Chandan ki website assistant hoon. Aap Chandan ke baare mein, journal, photos, videos ya contact ke baare mein pooch sakte hain.";
    if (/kaun|baare|intro|about|kya kar|naam/.test(text)) return "Chandan Kumar Das apne khayalon, roz ki chhoti jeet, seekhi hui baaton aur yaadon ko is personal journal mein share karte hain. Yeh website unki kahani aur daily moments ki jagah hai.";
    if (/website|content|journal|blog|photo|video|kya hai/.test(text)) {
      const journalCount = entries.length;
      const photoCount = photos.length;
      const videoCount = videos.length;
      return `Website mein abhi ${journalCount} journal note, ${photoCount} photo moment aur ${videoCount} video share hain. Aap Journal, Photos, Videos aur About sections explore kar sakte hain.`;
    }
    if (/contact|baat|sampark|whatsapp|email|message/.test(text)) return whatsappNumber ? "Aap right-bottom mein WhatsApp button par click karke seedha Chandan se baat kar sakte hain. Email option bhi page ke Contact section mein maujood hai." : "Website ke Contact section mein email ya WhatsApp se baat ka option available hai.";
    if (/thank|shukriya|dhany/.test(text)) return "Aapka swagat hai! Aur kuch jaana ho, zaroor poochein.";
    return "Is time main website par maujood profile aur content ke basis par hi jawab de paata hoon. Chandan ke naam, website, journal, photos, videos ya contact ke baare mein poochiye.";
  }
  function askQuestion(question) {
    const clean = question.trim();
    if (!clean) return;
    addMessage(clean, "user");
    window.setTimeout(() => addMessage(answerQuestion(clean), "bot"), 250);
  }
  aiForm.addEventListener("submit", event => {
    event.preventDefault();
    askQuestion(aiInput.value);
    aiInput.value = "";
  });
  document.querySelectorAll("[data-question]").forEach(button => button.addEventListener("click", () => askQuestion(button.dataset.question)));
})();

(() => {
  const config = window.SUPABASE_CONFIG || {};
  const configured = typeof config.url === "string" && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url)
    && typeof config.anonKey === "string" && config.anonKey.length > 20;
  const loginView = document.querySelector("#login-view");
  const dashboardView = document.querySelector("#dashboard-view");
  const loginForm = document.querySelector("#login-form");
  const loginStatus = document.querySelector("#login-status");
  const dashboardStatus = document.querySelector("#dashboard-status");
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const sessionKey = "chandan-admin-session";
  let session = readSession();

  function readSession() {
    try { return JSON.parse(localStorage.getItem(sessionKey) || "null"); }
    catch { return null; }
  }
  function saveSession(value) {
    session = value;
    localStorage.setItem(sessionKey, JSON.stringify(value));
  }
  function clearSession() {
    session = null;
    localStorage.removeItem(sessionKey);
  }
  function setMessage(element, message, isError = false) {
    element.textContent = message;
    element.classList.toggle("error", isError);
  }
  async function authRequest(path, body) {
    const response = await fetch(`${config.url}/auth/v1/${path}`, {
      method: "POST",
      headers: { apikey: config.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.msg || result.message || "Login request fail hua.");
    return result;
  }
  async function freshAccessToken() {
    if (!session?.access_token || !session?.refresh_token) throw new Error("Pehle login karein.");
    if (session.expires_at && session.expires_at > Math.floor(Date.now() / 1000) + 30) return session.access_token;
    const refreshed = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
    saveSession({ ...refreshed, expires_at: Math.floor(Date.now() / 1000) + refreshed.expires_in });
    return session.access_token;
  }
  async function api(path, options = {}) {
    const accessToken = options.auth === false ? config.anonKey : await freshAccessToken();
    const headers = {
      apikey: config.anonKey,
      ...(options.auth === false
        ? (config.anonKey.startsWith("eyJ") ? { Authorization: `Bearer ${accessToken}` } : {})
        : { Authorization: `Bearer ${accessToken}` }),
      ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(options.prefer ? { Prefer: options.prefer } : {}),
      ...(options.headers || {})
    };
    const response = await fetch(`${config.url}${path}`, {
      method: options.method || "GET",
      headers,
      ...(options.body !== undefined ? { body: options.body instanceof Blob ? options.body : JSON.stringify(options.body) } : {})
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || error.msg || `Request fail hua (${response.status}).`);
    }
    if (response.status === 204) return null;
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }
  function storageUrl(bucket, path) {
    return `${config.url}/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
  }
  async function signedImage(path) {
    if (!path) return "";
    const result = await api(`/storage/v1/object/sign/submissions-private/${path.split("/").map(encodeURIComponent).join("/")}`, {
      method: "POST", body: { expiresIn: 3600 }
    });
    return result.signedURL.startsWith("http") ? result.signedURL : `${config.url}${result.signedURL}`;
  }
  function showLogin(message = "") {
    loginView.hidden = false;
    dashboardView.hidden = true;
    if (message) setMessage(loginStatus, message, true);
  }
  function showDashboard() {
    loginView.hidden = true;
    dashboardView.hidden = false;
    setMessage(loginStatus, "");
  }
  async function ensureAdmin() {
    const result = await api("/rest/v1/rpc/is_site_admin", { method: "POST", body: {} });
    if (result !== true) throw new Error("Is account ko admin access nahi diya gaya hai.");
  }

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!configured) {
      setMessage(loginStatus, "Dashboard abhi configure nahi hua. Setup instructions README mein hain.", true);
      return;
    }
    const data = new FormData(loginForm);
    const button = loginForm.querySelector('button[type="submit"]');
    button.disabled = true;
    setMessage(loginStatus, "Login ho raha hai...");
    try {
      const result = await authRequest("token?grant_type=password", {
        email: String(data.get("email")).trim(),
        password: String(data.get("password"))
      });
      saveSession({ ...result, expires_at: Math.floor(Date.now() / 1000) + result.expires_in });
      await ensureAdmin();
      showDashboard();
      await loadSubmissions();
    } catch (error) {
      clearSession();
      setMessage(loginStatus, error instanceof Error ? error.message : "Login fail hua.", true);
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#logout-button").addEventListener("click", async () => {
    try { await api("/auth/v1/logout", { method: "POST", body: {} }); }
    catch (error) { console.error("Logout request fail hua:", error); }
    clearSession();
    showLogin();
  });

  document.querySelectorAll(".dashboard-tabs button").forEach(button => button.addEventListener("click", async () => {
    document.querySelectorAll(".dashboard-tabs button").forEach(tab => tab.setAttribute("aria-selected", String(tab === button)));
    document.querySelectorAll(".dashboard-panel").forEach(panel => { panel.hidden = panel.id !== `${button.dataset.tab}-panel`; });
    try {
      if (button.dataset.tab === "submissions") await loadSubmissions();
      if (button.dataset.tab === "posts") await loadPosts();
      if (button.dataset.tab === "photos") await loadPhotos();
    } catch (error) { setMessage(dashboardStatus, error.message, true); }
  }));
  document.querySelectorAll("[data-refresh]").forEach(button => button.addEventListener("click", async () => {
    try { await loadSubmissions(); setMessage(dashboardStatus, "Submissions refresh ho gayi."); }
    catch (error) { setMessage(dashboardStatus, error.message, true); }
  }));

  async function loadSubmissions() {
    setMessage(dashboardStatus, "Submissions load ho rahi hain...");
    const rows = await api("/rest/v1/visitor_submissions?select=*&order=created_at.desc");
    const list = document.querySelector("#submissions-list");
    if (!rows.length) {
      list.innerHTML = '<p class="empty-message">Abhi koi submission nahi aayi.</p>';
      setMessage(dashboardStatus, "");
      return;
    }
    const cards = await Promise.all(rows.map(async row => {
      let image = "";
      if (row.image_path) {
        try { image = await signedImage(row.image_path); }
        catch (error) { console.error(`Submission ${row.id} ki private photo load nahi hui:`, error); }
      }
      return `<article class="submission-card" data-id="${escapeHtml(row.id)}">
        <div class="submission-meta">${escapeHtml(new Date(row.created_at).toLocaleString())} · ${escapeHtml(row.status.toUpperCase())}</div>
        <h3>${escapeHtml(row.name)}</h3><p class="submission-story">${escapeHtml(row.story)}</p>
        ${image ? `<img class="submission-image" src="${escapeHtml(image)}" alt="${escapeHtml(row.name)} ki bheji photo">` : ""}
        <div class="card-actions">${row.status !== "approved" ? '<button class="approve-button" data-action="approve" type="button">Approve aur publish</button>' : '<button data-action="unpublish" type="button">Private karein</button>'}${row.status !== "rejected" ? '<button data-action="reject" type="button">Reject</button>' : ""}<button class="delete-button" data-action="delete" type="button">Delete</button></div>
      </article>`;
    }));
    list.innerHTML = cards.join("");
    list.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => handleSubmissionAction(button)));
    setMessage(dashboardStatus, "");
  }

  async function uploadPublicCopy(row) {
    if (!row.image_path) return null;
    const privateResponse = await fetch(storageUrl("submissions-private", row.image_path), {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${await freshAccessToken()}` }
    });
    if (!privateResponse.ok) throw new Error("Private photo download nahi ho paya.");
    const extension = row.image_path.split(".").pop().toLowerCase();
    const path = `community/${row.id}.${extension}`;
    const blob = await privateResponse.blob();
    const result = await fetch(storageUrl("site-media", path), {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${await freshAccessToken()}`,
        "Content-Type": blob.type,
        "x-upsert": "true"
      },
      body: blob
    });
    if (!result.ok) throw new Error("Approved photo public storage mein copy nahi hui.");
    return path;
  }
  async function handleSubmissionAction(button) {
    const card = button.closest(".submission-card");
    const id = card.dataset.id;
    button.disabled = true;
    try {
      const [row] = await api(`/rest/v1/visitor_submissions?id=eq.${encodeURIComponent(id)}&select=*`);
      if (button.dataset.action === "approve") {
        const imagePath = await uploadPublicCopy(row);
        try {
          await api(`/rest/v1/visitor_submissions?id=eq.${encodeURIComponent(id)}`, {
            method: "PATCH", body: { status: "approved", published_image_path: imagePath }
          });
        } catch (error) {
          if (imagePath) await api(`/storage/v1/object/site-media/${imagePath.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE" });
          throw error;
        }
        setMessage(dashboardStatus, "Kahani approve karke website par publish kar di.");
      } else if (button.dataset.action === "unpublish") {
        await api(`/rest/v1/visitor_submissions?id=eq.${encodeURIComponent(id)}`, {
          method: "PATCH", body: { status: "pending", published_image_path: null }
        });
        if (row.published_image_path) await api(`/storage/v1/object/site-media/${row.published_image_path.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE" });
        setMessage(dashboardStatus, "Kahani ko private kar diya.");
      } else if (button.dataset.action === "reject") {
        await api(`/rest/v1/visitor_submissions?id=eq.${encodeURIComponent(id)}`, {
          method: "PATCH", body: { status: "rejected", published_image_path: null }
        });
        if (row.published_image_path) await api(`/storage/v1/object/site-media/${row.published_image_path.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE" });
        setMessage(dashboardStatus, "Submission reject kar di.");
      } else {
        if (!window.confirm("Is submission ko hamesha ke liye delete karein?")) {
          button.disabled = false;
          return;
        }
        await api(`/rest/v1/visitor_submissions?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
        if (row.image_path) await api(`/storage/v1/object/submissions-private/${row.image_path.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE" });
        if (row.published_image_path) await api(`/storage/v1/object/site-media/${row.published_image_path.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE" });
        setMessage(dashboardStatus, "Submission delete kar di.");
      }
      await loadSubmissions();
    } catch (error) {
      setMessage(dashboardStatus, error instanceof Error ? error.message : "Submission update nahi hui.", true);
      button.disabled = false;
    }
  }

  const postForm = document.querySelector("#post-form");
  const postList = document.querySelector("#posts-list");
  document.querySelector("#new-post-button").addEventListener("click", () => {
    postForm.reset();
    postForm.elements.id.value = "";
    postForm.elements.category.value = "Diary";
    postForm.elements.published.checked = true;
    postForm.hidden = false;
    postForm.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelector("#cancel-post-button").addEventListener("click", () => { postForm.hidden = true; });
  postForm.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(postForm);
    const id = String(data.get("id") || "");
    const values = {
      title: String(data.get("title")).trim(),
      category: String(data.get("category")).trim(),
      excerpt: String(data.get("excerpt")).trim(),
      body: String(data.get("body")).trim(),
      date_label: String(data.get("date_label")).trim() || new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase(),
      read_time: "JOURNAL NOTE",
      published: data.get("published") === "on"
    };
    try {
      await api(`/rest/v1/site_posts${id ? `?id=eq.${encodeURIComponent(id)}` : ""}`, {
        method: id ? "PATCH" : "POST", body: values, prefer: "return=minimal"
      });
      postForm.hidden = true;
      postForm.reset();
      setMessage(dashboardStatus, "Blog save ho gaya.");
      await loadPosts();
    } catch (error) { setMessage(dashboardStatus, error.message, true); }
  });

  async function loadPosts() {
    const posts = await api("/rest/v1/site_posts?select=*&order=created_at.desc");
    postList.innerHTML = posts.length ? posts.map(post => `<article class="managed-card" data-id="${escapeHtml(post.id)}"><div><span class="submission-meta">${escapeHtml(post.date_label)} · ${post.published ? "PUBLISHED" : "DRAFT"}</span><h3>${escapeHtml(post.title)}</h3><p>${escapeHtml(post.category)} — ${escapeHtml(post.excerpt)}</p></div><div class="card-actions"><button data-action="edit" type="button">Edit</button><button data-action="toggle" type="button">${post.published ? "Unpublish" : "Publish"}</button><button class="delete-button" data-action="delete" type="button">Delete</button></div></article>`).join("") : '<p class="empty-message">Abhi koi blog nahi. “Naya blog” se shuru karein.</p>';
    postList.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => handlePostAction(button)));
  }
  async function handlePostAction(button) {
    const card = button.closest(".managed-card");
    const id = card.dataset.id;
    try {
      if (button.dataset.action === "edit") {
        const [post] = await api(`/rest/v1/site_posts?id=eq.${encodeURIComponent(id)}&select=*`);
        for (const key of ["id", "title", "category", "excerpt", "body", "date_label"]) postForm.elements[key].value = post[key] || "";
        postForm.elements.published.checked = post.published;
        postForm.hidden = false;
        postForm.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (button.dataset.action === "toggle") {
        const [post] = await api(`/rest/v1/site_posts?id=eq.${encodeURIComponent(id)}&select=published`);
        await api(`/rest/v1/site_posts?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: { published: !post.published } });
        await loadPosts();
      } else {
        if (!window.confirm("Is blog ko hamesha ke liye delete karein?")) return;
        await api(`/rest/v1/site_posts?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
        await loadPosts();
      }
    } catch (error) { setMessage(dashboardStatus, error.message, true); }
  }

  const photoForm = document.querySelector("#photo-form");
  const photosList = document.querySelector("#photos-list");
  photoForm.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(photoForm);
    const file = data.get("photo");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage(dashboardStatus, "JPEG, PNG ya WebP photo 5 MB se chhoti honi chahiye.", true);
      return;
    }
    const submit = photoForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
    const path = `photos/${crypto.randomUUID()}.${extension}`;
    try {
      const result = await fetch(storageUrl("site-media", path), {
        method: "POST",
        headers: { apikey: config.anonKey, Authorization: `Bearer ${await freshAccessToken()}`, "Content-Type": file.type, "x-upsert": "false" },
        body: file
      });
      if (!result.ok) throw new Error("Photo upload nahi ho paya.");
      try {
        await api("/rest/v1/site_photos", {
          method: "POST",
          body: { caption: String(data.get("caption")).trim(), alt: String(data.get("alt")).trim(), image_path: path, published: data.get("published") === "on" }
        });
      } catch (error) {
        await api(`/storage/v1/object/site-media/${path.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE" });
        throw error;
      }
      photoForm.reset();
      setMessage(dashboardStatus, "Photo add ho gayi.");
      await loadPhotos();
    } catch (error) { setMessage(dashboardStatus, error.message, true); }
    finally { submit.disabled = false; }
  });
  async function loadPhotos() {
    const photos = await api("/rest/v1/site_photos?select=*&order=created_at.desc");
    photosList.innerHTML = photos.length ? photos.map(photo => {
      const image = `${config.url}/storage/v1/object/public/site-media/${photo.image_path.split("/").map(encodeURIComponent).join("/")}`;
      return `<article class="managed-card" data-id="${escapeHtml(photo.id)}"><div><img class="managed-photo" src="${escapeHtml(image)}" alt="${escapeHtml(photo.alt)}"><span class="submission-meta">${photo.published ? "PUBLISHED" : "DRAFT"}</span><h3>${escapeHtml(photo.caption)}</h3></div><div class="card-actions"><button data-action="toggle" type="button">${photo.published ? "Unpublish" : "Publish"}</button><button class="delete-button" data-action="delete" type="button">Delete</button></div></article>`;
    }).join("") : '<p class="empty-message">Abhi koi photo nahi. Upar se photo add karein.</p>';
    photosList.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", async () => {
      const card = button.closest(".managed-card");
      const id = card.dataset.id;
      try {
        if (button.dataset.action === "toggle") {
          const [photo] = await api(`/rest/v1/site_photos?id=eq.${encodeURIComponent(id)}&select=published`);
          await api(`/rest/v1/site_photos?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: { published: !photo.published } });
        } else {
          if (!window.confirm("Is photo ko hamesha ke liye delete karein?")) return;
          const [photo] = await api(`/rest/v1/site_photos?id=eq.${encodeURIComponent(id)}&select=image_path`);
          await api(`/storage/v1/object/site-media/${photo.image_path.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE" });
          await api(`/rest/v1/site_photos?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
        }
        await loadPhotos();
      } catch (error) { setMessage(dashboardStatus, error.message, true); }
    }));
  }

  if (!configured) {
    showLogin();
    setMessage(loginStatus, "Supabase setup ke baad hi dashboard login chalega.", true);
  } else if (session?.access_token) {
    ensureAdmin().then(async () => {
      showDashboard();
      await loadSubmissions();
    }).catch(error => {
      clearSession();
      showLogin(error.message);
    });
  }
})();

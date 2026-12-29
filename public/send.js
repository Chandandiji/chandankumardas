(() => {
  const config = window.SUPABASE_CONFIG || {};
  const form = document.querySelector("#submission-form");
  const status = document.querySelector("#submission-status");
  const submitButton = form.querySelector('button[type="submit"]');

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("error", isError);
  }

  function configured() {
    return typeof config.url === "string" && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url)
      && typeof config.anonKey === "string" && config.anonKey.length > 20;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!configured()) {
      setStatus("Submission form abhi set up nahi hua hai. Kripya baad mein dobara koshish karein.", true);
      return;
    }

    const formData = new FormData(form);
    if (formData.get("website")) return;
    const name = String(formData.get("name") || "").trim();
    const story = String(formData.get("story") || "").trim();
    const photo = formData.get("photo");
    if (name.length < 1 || name.length > 80 || story.length < 1 || story.length > 5000) {
      setStatus("Naam ya kahani ki length sahi nahi hai.", true);
      return;
    }
    if (photo instanceof File && photo.size > 5 * 1024 * 1024) {
      setStatus("Photo 5 MB se chhoti honi chahiye.", true);
      return;
    }
    if (photo instanceof File && photo.size && !["image/jpeg", "image/png", "image/webp"].includes(photo.type)) {
      setStatus("Sirf JPEG, PNG ya WebP photo bhej sakte hain.", true);
      return;
    }

    submitButton.disabled = true;
    setStatus("Aapki kahani bheji ja rahi hai...");
    const headers = { apikey: config.anonKey };
    if (config.anonKey.startsWith("eyJ")) headers.Authorization = `Bearer ${config.anonKey}`;
    let imagePath = null;
    try {
      if (photo instanceof File && photo.size) {
        const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
        imagePath = `${crypto.randomUUID()}.${extensions[photo.type]}`;
        const upload = await fetch(`${config.url}/storage/v1/object/submissions-private/${imagePath}`, {
          method: "POST",
          headers: { ...headers, "Content-Type": photo.type, "x-upsert": "false" },
          body: photo
        });
        if (!upload.ok) throw new Error("Photo upload nahi ho paya. Dobara koshish karein.");
      }

      const response = await fetch(`${config.url}/rest/v1/visitor_submissions`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name, story, image_path: imagePath, status: "pending" })
      });
      if (!response.ok) throw new Error("Submission save nahi ho paya. Dobara koshish karein.");
      form.reset();
      setStatus("Shukriya! Aapki kahani review ke liye Chandan ko bhej di gayi hai.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Kuchh gadbad hui. Dobara koshish karein.", true);
    } finally {
      submitButton.disabled = false;
    }
  });
})();

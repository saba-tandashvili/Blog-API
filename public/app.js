const state = {
  token: localStorage.getItem("fieldnotes-token"),
  user: null,
  page: 1,
  limit: 9,
  search: "",
  pages: 1,
  currentPost: null,
  authMode: "login",
  toastTimer: null
};

const elements = {
  grid: document.querySelector("#story-grid"),
  empty: document.querySelector("#empty-state"),
  loadMore: document.querySelector("#load-more"),
  authButton: document.querySelector("#auth-button"),
  writeButton: document.querySelector("#write-button"),
  searchForm: document.querySelector("#search-form"),
  searchInput: document.querySelector("#search-input"),
  authDialog: document.querySelector("#auth-dialog"),
  composeDialog: document.querySelector("#compose-dialog"),
  storyDialog: document.querySelector("#story-dialog"),
  authForm: document.querySelector("#auth-form"),
  authSwitch: document.querySelector("#auth-switch"),
  authTitle: document.querySelector("#auth-title"),
  authEyebrow: document.querySelector("#auth-eyebrow"),
  authIntro: document.querySelector("#auth-intro"),
  authSubmit: document.querySelector("#auth-submit"),
  nameField: document.querySelector("#name-field"),
  composeForm: document.querySelector("#compose-form"),
  storyDetail: document.querySelector("#story-detail"),
  toast: document.querySelector("#toast")
};

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function safeImageUrl(value) {
  if (!value) return "";
  if (value.startsWith("/uploads/")) return value;
  try {
    const url = new URL(value, window.location.origin);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date(value));
}

function excerpt(value, length = 150) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > length ? `${text.slice(0, length).trim()}…` : text;
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 3600);
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (state.token) headers.set("Authorization", `Bearer ${state.token}`);

  let body = options.body;
  if (body && !(body instanceof FormData) && typeof body !== "string") {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }

  const response = await fetch(path, { ...options, headers, body });
  let result;
  try {
    result = await response.json();
  } catch {
    result = null;
  }

  if (!response.ok) {
    if (response.status === 401 && state.token) {
      state.token = null;
      state.user = null;
      localStorage.removeItem("fieldnotes-token");
      renderAccountButton();
    }
    const error = new Error(result?.error?.message || result?.message || "Something went wrong. Please try again.");
    error.status = response.status;
    throw error;
  }

  return result;
}

function renderAccountButton() {
  if (state.user) {
    elements.authButton.textContent = `Sign out · ${state.user.name}`;
    elements.authButton.title = `Signed in as ${state.user.email}`;
  } else {
    elements.authButton.textContent = "Sign in";
    elements.authButton.removeAttribute("title");
  }
}

function canManage(authorId) {
  return Boolean(state.user && (state.user.role === "admin" || state.user.id === authorId));
}

function renderPost(post, index) {
  const image = safeImageUrl(post.image);
  const avatar = safeImageUrl(post.author?.profileImage);
  const authorName = post.author?.name || "Anonymous";
  const cover = image
    ? `<img src="${escapeHtml(image)}" alt="">`
    : `<span class="cover-symbol">${["✳", "✦", "◌"][index % 3]}</span>`;
  const authorAvatar = avatar
    ? `<img class="author-avatar" src="${escapeHtml(avatar)}" alt="">`
    : `<span class="author-avatar">${escapeHtml(authorName.slice(0, 1).toUpperCase())}</span>`;

  return `
    <article class="story-card">
      <button class="read-button" type="button" data-open-post="${escapeHtml(post.id)}" aria-label="Read ${escapeHtml(post.title)}">
        <div class="story-cover cover-${index % 3}">${cover}</div>
        <div class="story-body">
          <div class="story-meta"><span>${escapeHtml(formatDate(post.createdAt))}</span><span class="meta-dot">✳</span><span>Story</span></div>
          <h3>${escapeHtml(post.title)}</h3>
          <p class="story-excerpt">${escapeHtml(excerpt(post.content))}</p>
          <div class="story-footer">
            <span class="author">${authorAvatar}<span>${escapeHtml(authorName)}</span></span>
            <span class="comment-count">${post._count?.comments || 0} ${(post._count?.comments || 0) === 1 ? "comment" : "comments"}</span>
          </div>
        </div>
      </button>
    </article>
  `;
}

async function loadPosts({ reset = false } = {}) {
  if (reset) state.page = 1;
  elements.grid.innerHTML = '<div class="loading-state">Finding something good to read…</div>';
  elements.empty.hidden = true;
  elements.loadMore.hidden = true;

  const query = new URLSearchParams({
    page: String(state.page),
    limit: String(state.limit)
  });
  if (state.search) query.set("search", state.search);

  try {
    const result = await api(`/api/posts?${query}`);
    const posts = result.data.posts;
    state.pages = result.data.pagination.pages;
    elements.grid.innerHTML = posts.map(renderPost).join("");
    elements.empty.hidden = posts.length > 0 || state.page > 1;
    document.querySelector("#empty-title").textContent = state.search ? "No matching stories" : "No stories just yet";
    document.querySelector("#empty-message").textContent = state.search
      ? "Try another search, or write a story of your own."
      : "Be the first to share something worth reading.";
    document.querySelector("#empty-write-button").textContent = state.search ? "Write a story" : "Write the first story";
    elements.loadMore.hidden = state.page >= state.pages || posts.length === 0;
  } catch (error) {
    const message = error.status >= 500
      ? "Stories couldn't be loaded. Check that PostgreSQL is running and that DATABASE_URL in your .env has the correct database credentials, then try again."
      : error.message;
    elements.grid.innerHTML = `<div class="error-state">${escapeHtml(message)}<br><br><button class="button button-outline" type="button" data-retry>Try again</button></div>`;
  }
}

function openAuth(mode = "login") {
  state.authMode = mode;
  renderAuthMode();
  elements.authDialog.showModal();
}

function renderAuthMode() {
  const registering = state.authMode === "register";
  elements.authTitle.textContent = registering ? "Join Fieldnotes" : "Sign in to Fieldnotes";
  elements.authEyebrow.textContent = registering ? "A good place to begin" : "Welcome back";
  elements.authIntro.textContent = registering
    ? "Create an account and share something worth reading."
    : "Pick up where you left off, or join the conversation.";
  elements.authSubmit.textContent = registering ? "Create account" : "Sign in";
  elements.authSwitch.textContent = registering
    ? "Already have an account? Sign in"
    : "New here? Create an account";
  elements.nameField.hidden = !registering;
  elements.authForm.elements.name.required = registering;
  elements.authForm.elements.password.autocomplete = registering ? "new-password" : "current-password";
}

function openCompose() {
  if (!state.user) {
    openAuth("login");
    showToast("Sign in to write a story.");
    return;
  }
  elements.composeForm.reset();
  elements.composeDialog.showModal();
}

function renderComment(comment) {
  const editable = canManage(comment.userId);
  return `
    <article class="comment">
      <div class="comment-header">
        <div><span class="comment-author">${escapeHtml(comment.user?.name || "Reader")}</span><span class="comment-date">${escapeHtml(formatDate(comment.createdAt))}</span></div>
        ${editable ? `<div class="comment-actions"><button class="small-button" type="button" data-edit-comment="${escapeHtml(comment.id)}">Edit</button><button class="small-button danger" type="button" data-delete-comment="${escapeHtml(comment.id)}">Delete</button></div>` : ""}
      </div>
      <p class="comment-content" data-comment-content="${escapeHtml(comment.id)}">${escapeHtml(comment.content)}</p>
    </article>
  `;
}

function renderStoryDetail(post) {
  state.currentPost = post;
  const image = safeImageUrl(post.image);
  const authorName = post.author?.name || "Anonymous";
  const editable = canManage(post.authorId);
  const comments = post.comments || [];
  const commentForm = state.user
    ? `<form class="comment-form" id="comment-form"><textarea name="content" required maxlength="10000" placeholder="Add to the conversation…"></textarea><button class="button button-dark" type="submit">Post comment ↗</button></form>`
    : `<div class="signin-prompt"><button type="button" data-sign-in>Sign in</button> to leave a comment.</div>`;

  elements.storyDetail.innerHTML = `
    ${image ? `<img class="detail-cover" src="${escapeHtml(image)}" alt="">` : ""}
    <p class="eyebrow">A story by ${escapeHtml(authorName)}</p>
    <h2 class="detail-title">${escapeHtml(post.title)}</h2>
    <p class="detail-meta">${escapeHtml(formatDate(post.createdAt))}${post.updatedAt !== post.createdAt ? " · Updated" : ""}</p>
    ${editable ? `<div class="detail-actions"><button class="small-button" type="button" data-edit-post="${escapeHtml(post.id)}">Edit story</button><button class="small-button danger" type="button" data-delete-post="${escapeHtml(post.id)}">Delete story</button></div><form class="form-stack" id="edit-post-form" hidden><label>Title<input name="title" required minlength="3" maxlength="200" value="${escapeHtml(post.title)}"></label><label>Story<textarea name="content" required maxlength="50000" rows="8">${escapeHtml(post.content)}</textarea></label><label>Replace cover image<input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label><div class="detail-actions"><button class="button button-dark" type="submit">Save changes</button><button class="small-button" type="button" data-cancel-edit>Cancel</button></div></form>` : ""}
    <div class="detail-content">${escapeHtml(post.content).replace(/\n/g, "<br>")}</div>
    <h3 class="comments-heading">Conversation · ${comments.length}</h3>
    <div class="comment-list">${comments.length ? comments.map(renderComment).join("") : '<p class="detail-meta">No comments yet. Start the conversation.</p>'}</div>
    ${commentForm}
  `;
  if (!elements.storyDialog.open) elements.storyDialog.showModal();
}

async function openPost(id) {
  try {
    const result = await api(`/api/posts/${encodeURIComponent(id)}`);
    renderStoryDetail(result.data.post);
  } catch (error) {
    showToast(error.status >= 500
      ? "The story couldn't be loaded. Check the PostgreSQL connection in .env."
      : error.message);
  }
}

async function refreshCurrentPost() {
  if (state.currentPost) await openPost(state.currentPost.id);
}

elements.authButton.addEventListener("click", () => {
  if (state.user) {
    state.token = null;
    state.user = null;
    localStorage.removeItem("fieldnotes-token");
    renderAccountButton();
    loadPosts({ reset: true });
    showToast("You have signed out.");
    return;
  }
  openAuth("login");
});

elements.writeButton.addEventListener("click", openCompose);
document.querySelector("#empty-write-button").addEventListener("click", openCompose);
elements.authSwitch.addEventListener("click", () => {
  state.authMode = state.authMode === "login" ? "register" : "login";
  renderAuthMode();
});

elements.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  state.search = elements.searchInput.value.trim();
  loadPosts({ reset: true });
  document.querySelector("#stories").scrollIntoView({ behavior: "smooth" });
});

elements.loadMore.addEventListener("click", () => {
  state.page += 1;
  const query = new URLSearchParams({
    page: String(state.page),
    limit: String(state.limit)
  });
  if (state.search) query.set("search", state.search);

  api(`/api/posts?${query}`)
    .then((result) => {
      const posts = result.data.posts;
      state.pages = result.data.pagination.pages;
      const start = (state.page - 1) * state.limit;
      elements.grid.insertAdjacentHTML("beforeend", posts.map((post, index) => renderPost(post, start + index)).join(""));
      elements.loadMore.hidden = state.page >= state.pages || posts.length === 0;
    })
    .catch((error) => {
      state.page -= 1;
      showToast(error.message);
    });
});

document.addEventListener("click", async (event) => {
  const target = event.target.closest("button");
  if (!target) return;

  if (target.dataset.close) {
    document.querySelector(`#${target.dataset.close}`).close();
  } else if (target.dataset.openPost) {
    await openPost(target.dataset.openPost);
  } else if (target.hasAttribute("data-retry")) {
    await loadPosts();
  } else if (target.hasAttribute("data-sign-in")) {
    elements.storyDialog.close();
    openAuth("login");
  } else if (target.dataset.editPost) {
    const form = document.querySelector("#edit-post-form");
    form.hidden = false;
    elements.storyDetail.querySelector(".detail-content").hidden = true;
    target.closest(".detail-actions").hidden = true;
  } else if (target.hasAttribute("data-cancel-edit")) {
    await refreshCurrentPost();
  } else if (target.dataset.deletePost) {
    if (!window.confirm("Delete this story and its comments?")) return;
    try {
      await api(`/api/posts/${encodeURIComponent(target.dataset.deletePost)}`, { method: "DELETE" });
      elements.storyDialog.close();
      state.currentPost = null;
      await loadPosts({ reset: true });
      showToast("Story deleted.");
    } catch (error) {
      showToast(error.message);
    }
  } else if (target.dataset.editComment) {
    const commentId = target.dataset.editComment;
    const paragraph = document.querySelector(`[data-comment-content="${CSS.escape(commentId)}"]`);
    const next = window.prompt("Edit your comment", paragraph.textContent);
    if (next === null || !next.trim()) return;
    try {
      await api(`/api/comments/${encodeURIComponent(commentId)}`, {
        method: "PATCH",
        body: { content: next }
      });
      await refreshCurrentPost();
    } catch (error) {
      showToast(error.message);
    }
  } else if (target.dataset.deleteComment) {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await api(`/api/comments/${encodeURIComponent(target.dataset.deleteComment)}`, { method: "DELETE" });
      await refreshCurrentPost();
    } catch (error) {
      showToast(error.message);
    }
  }
});

elements.authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(elements.authForm);
  const registering = state.authMode === "register";
  const endpoint = registering ? "/api/auth/register" : "/api/auth/login";
  const body = {
    email: formData.get("email"),
    password: formData.get("password"),
    ...(registering ? { name: formData.get("name") } : {})
  };

  elements.authSubmit.disabled = true;
  try {
    const result = await api(endpoint, { method: "POST", body });
    state.token = result.data.token;
    state.user = result.data.user;
    localStorage.setItem("fieldnotes-token", state.token);
    renderAccountButton();
    elements.authDialog.close();
    elements.authForm.reset();
    await loadPosts({ reset: true });
    showToast(registering ? "Welcome to Fieldnotes!" : `Welcome back, ${state.user.name}.`);
  } catch (error) {
    showToast(error.message);
  } finally {
    elements.authSubmit.disabled = false;
  }
});

elements.composeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = elements.composeForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const result = await api("/api/posts", {
      method: "POST",
      body: new FormData(elements.composeForm)
    });
    elements.composeDialog.close();
    elements.composeForm.reset();
    await loadPosts({ reset: true });
    showToast("Your story is live.");
    await openPost(result.data.post.id);
  } catch (error) {
    showToast(error.message);
  } finally {
    submit.disabled = false;
  }
});

elements.storyDetail.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const submit = form.querySelector('button[type="submit"]');
  if (form.id === "comment-form") {
    const content = new FormData(form).get("content");
    submit.disabled = true;
    try {
      await api(`/api/comments/${encodeURIComponent(state.currentPost.id)}`, {
        method: "POST",
        body: { content }
      });
      await refreshCurrentPost();
      await loadPosts({ reset: true });
      showToast("Comment added.");
    } catch (error) {
      showToast(error.message);
      submit.disabled = false;
    }
  } else if (form.id === "edit-post-form") {
    submit.disabled = true;
    try {
      await api(`/api/posts/${encodeURIComponent(state.currentPost.id)}`, {
        method: "PATCH",
        body: new FormData(form)
      });
      await loadPosts({ reset: true });
      await refreshCurrentPost();
      showToast("Story updated.");
    } catch (error) {
      showToast(error.message);
      submit.disabled = false;
    }
  }
});

document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

async function restoreSession() {
  if (!state.token) {
    renderAccountButton();
    return;
  }

  try {
    const result = await api("/api/users/me");
    state.user = result.data.user;
  } catch {
    state.token = null;
    state.user = null;
    localStorage.removeItem("fieldnotes-token");
  }
  renderAccountButton();
}

async function start() {
  await restoreSession();
  await loadPosts({ reset: true });
}

start();

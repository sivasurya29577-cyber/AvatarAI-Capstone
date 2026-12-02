
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const $ = id => document.getElementById(id);

let supabase;
let currentSession = null;
let selectedStyle = "3D";
let avatars = [];

// Convert Supabase database fields into the names used by the frontend.
function normalizeAvatar(a) {
  return {
    ...a,
    imageUrl: a.image_url || a.imageUrl || a.storage_path || a.image_path || "",
    created_at: a.created_at || new Date().toISOString()
  };
}

function msg(el, text = "", kind = "info") {
  el.textContent = text;
  el.className = text ? `message ${kind}` : "message";
}

async function api(url, options = {}) {
  if (!currentSession?.access_token) {
    throw new Error("Please sign in again.");
  }

  const r = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${currentSession.access_token}`,
      ...(options.headers || {})
    }
  });

  const d = await r.json().catch(() => ({}));

  if (!r.ok) {
    throw new Error(d.error || "Request failed.");
  }

  return d;
}

function authMode(mode) {
  document.querySelectorAll(".auth-tab").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === mode);
  });

  const sign = mode === "signup";

  $("authTitle").textContent = sign
    ? "Create your account"
    : "Welcome back";

  $("authSubtitle").textContent = sign
    ? "Sign up to start your avatar library."
    : "Sign in to continue to your studio.";

  $("authSubmit").innerHTML = sign
    ? "Create account <span>→</span>"
    : "Sign in <span>→</span>";

  $("password").autocomplete = sign
    ? "new-password"
    : "current-password";

  msg($("authMessage"));
}

document.querySelectorAll(".auth-tab").forEach(b => {
  b.addEventListener("click", () => authMode(b.dataset.tab));
});

$("authForm").addEventListener("submit", async e => {
  e.preventDefault();

  const mode = document.querySelector(".auth-tab.active").dataset.tab;
  const email = $("email").value.trim();
  const password = $("password").value;
  const btn = $("authSubmit");

  btn.disabled = true;

  msg(
    $("authMessage"),
    mode === "signup" ? "Creating account..." : "Signing in..."
  );

  try {
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password
      });

      if (error) throw error;

      if (data.session) {
        currentSession = data.session;
        await showApp();
      } else {
        msg(
          $("authMessage"),
          "Account created. Check your email to confirm it, then sign in.",
          "success"
        );
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      currentSession = data.session;
      await showApp();
    }
  } catch (e) {
    msg($("authMessage"), e.message, "error");
  } finally {
    btn.disabled = false;
  }
});

async function showApp() {
  if (!currentSession) return;

  $("authView").hidden = true;
  $("appView").hidden = false;
  $("mainNav").hidden = false;
  $("signOutButton").hidden = false;
  $("userEmail").textContent = currentSession.user?.email || "";

  await loadAvatars();
}

async function showAuth() {
  currentSession = null;

  $("authView").hidden = false;
  $("appView").hidden = true;
  $("mainNav").hidden = true;
  $("signOutButton").hidden = true;
  $("userEmail").textContent = "";
}

$("signOutButton").addEventListener("click", async () => {
  await supabase.auth.signOut();
  await showAuth();
  msg($("authMessage"), "You have signed out.", "success");
});

document.querySelectorAll(".style").forEach(b => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".style").forEach(x => {
      x.classList.remove("active");
    });

    b.classList.add("active");
    selectedStyle = b.dataset.style;
  });
});

$("prompt").addEventListener("input", () => {
  $("charCount").textContent =
    `${$("prompt").value.length} / 1200`;
});

function generating(v) {
  $("generateButton").disabled = v;

  $("generateText").textContent = v
    ? "Generating..."
    : "Generate my avatar";

  $("emptyPreview").hidden =
    v || !$("resultImage").hidden;

  $("busy").hidden = !v;

  if (v) {
    $("resultImage").hidden = true;
  }
}

function setPreview(a) {
  const avatar = normalizeAvatar(a);

  $("resultImage").onerror = () => {
    $("resultImage").hidden = true;
    $("emptyPreview").hidden = false;
    $("previewTitle").textContent = "Image could not load";
    $("previewSub").textContent =
      "Please check your internet connection and try again.";
  };

  $("resultImage").onload = () => {
    $("resultImage").hidden = false;
    $("emptyPreview").hidden = true;
  };

  $("resultImage").src = avatar.imageUrl;

  $("resultImage").hidden = false;
  $("emptyPreview").hidden = true;

  $("previewTitle").textContent =
    `${avatar.style} avatar`;

  $("previewSub").textContent =
    new Date(avatar.created_at).toLocaleString();

  $("download").href = avatar.imageUrl;
  $("download").classList.remove("disabled");
}

function render() {
  const grid = $("galleryGrid");

  grid.replaceChildren();

  if (!avatars.length) {
    const empty = document.createElement("div");
    empty.className = "empty-gallery";
    empty.textContent =
      "No avatars yet. Create your first one above.";

    grid.append(empty);
    return;
  }

  avatars.forEach(a => {
    const avatar = normalizeAvatar(a);

    const card = document.createElement("article");
    card.className = "avatar-card";

    const img = document.createElement("img");
    img.src = avatar.imageUrl;
    img.alt = `${avatar.style} avatar`;

    img.onerror = () => {
      img.alt = "Avatar image could not load";
    };

    const details = document.createElement("div");
    details.className = "avatar-details";

    const title = document.createElement("b");
    title.textContent = `${avatar.style} avatar`;

    const desc = document.createElement("p");
    desc.textContent = avatar.prompt;

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const view = document.createElement("button");
    view.textContent = "View";

    view.onclick = () => {
      setPreview(avatar);
      $("creator").scrollIntoView({ behavior: "smooth" });
    };

    const edit = document.createElement("button");
    edit.textContent = "Edit description";

    edit.onclick = async () => {
      const p = prompt("Update description:", avatar.prompt);

      if (p === null || !p.trim()) return;

      try {
        const d = await api(`/api/avatars/${avatar.id}`, {
          method: "PATCH",
          body: JSON.stringify({ prompt: p.trim() })
        });

        avatars = avatars.map(x =>
          x.id === avatar.id ? normalizeAvatar(d.avatar) : x
        );

        render();

        msg($("appMessage"), "Description updated.", "success");
      } catch (e) {
        msg($("appMessage"), e.message, "error");
      }
    };

    const del = document.createElement("button");
    del.className = "delete";
    del.textContent = "Delete";

    del.onclick = async () => {
      if (!confirm("Delete this avatar permanently?")) return;

      try {
        await api(`/api/avatars/${avatar.id}`, {
          method: "DELETE"
        });

        avatars = avatars.filter(x => x.id !== avatar.id);

        render();

        msg($("appMessage"), "Avatar deleted.", "success");
      } catch (e) {
        msg($("appMessage"), e.message, "error");
      }
    };

    actions.append(view, edit, del);
    details.append(title, desc, actions);
    card.append(img, details);
    grid.append(card);
  });
}

async function loadAvatars() {
  try {
    const d = await api("/api/avatars");

    avatars = (d.avatars || []).map(normalizeAvatar);

    render();
  } catch (e) {
    msg($("appMessage"), e.message, "error");
  }
}

$("refreshButton").addEventListener("click", loadAvatars);

$("avatarForm").addEventListener("submit", async e => {
  e.preventDefault();

  msg($("appMessage"));

  const promptText = $("prompt").value.trim();

  if (!promptText) {
    return msg(
      $("appMessage"),
      "Please describe your avatar.",
      "error"
    );
  }

  generating(true);

  $("previewTitle").textContent = "Creating your avatar";
  $("previewSub").textContent = "Preparing your avatar image...";

  try {
    const d = await api("/api/avatars", {
      method: "POST",
      body: JSON.stringify({
        prompt: promptText,
        style: selectedStyle,
        presentation: $("presentation").value,
        background: $("background").value
      })
    });

    const avatar = normalizeAvatar(d.avatar);

    avatars.unshift(avatar);

    render();
    setPreview(avatar);

    msg(
      $("appMessage"),
      "Avatar created and saved to your Supabase account.",
      "success"
    );

  } catch (e) {
    msg($("appMessage"), e.message, "error");

    $("previewTitle").textContent = "Generation unsuccessful";
    $("previewSub").textContent = "Check the error message and try again.";
    $("emptyPreview").hidden = false;

  } finally {
    generating(false);
  }
});

async function boot() {
  try {
    const c = await (await fetch("/api/config")).json();

    if (!c.supabaseUrl || !c.supabaseAnonKey) {
      msg(
        $("authMessage"),
        "Supabase is not configured. Check your .env file.",
        "error"
      );

      $("authSubmit").disabled = true;
      return;
    }

    supabase = createClient(
      c.supabaseUrl,
      c.supabaseAnonKey
    );

    const {
      data: { session }
    } = await supabase.auth.getSession();

    currentSession = session;

    if (session) {
      await showApp();
    }

    supabase.auth.onAuthStateChange((_event, s) => {
      currentSession = s;

      if (!s) {
        showAuth();
      }
    });

  } catch (e) {
    msg(
      $("authMessage"),
      `Could not initialize app: ${e.message}`,
      "error"
    );
  }
}

boot();

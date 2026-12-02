
require("dotenv").config();

const express = require("express");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const imageLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false
});

function getSupabase(token) {
  if (!supabaseConfigured) {
    throw new Error("Supabase is not configured. Check your .env file.");
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`
      }
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

async function authenticate(req, res, next) {
  try {
    const authorization = req.headers.authorization || "";
    const token = authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : null;

    if (!token) {
      return res.status(401).json({ error: "Please log in first." });
    }

    const supabase = getSupabase(token);
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      return res.status(401).json({ error: "Invalid or expired session." });
    }

    req.user = data.user;
    req.supabase = supabase;

    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

function getAvatarStyle(style) {
  const styles = {
    "3D": "avataaars",
    "Realistic": "lorelei",
    "Anime": "adventurer",
    "Cartoon": "adventurer",
    "Fantasy": "lorelei",
    "Cyberpunk": "bottts"
  };

  return styles[style] || "adventurer";
}

function createAvatarUrl(prompt, style) {
  const avatarStyle = getAvatarStyle(style);
  const seed = encodeURIComponent(prompt + "-" + Date.now());

  return `https://api.dicebear.com/9.x/${avatarStyle}/svg?seed=${seed}&size=512`;
}

// Normalize database records for the frontend.
function formatAvatar(avatar) {
  const imageUrl =
    avatar.image_url ||
    avatar.storage_path ||
    avatar.image_path ||
    "";

  return {
    ...avatar,
    imageUrl,
    image_url: imageUrl
  };
}

app.get("/api/config", (req, res) => {
  res.json({
    supabaseUrl: supabaseUrl || "",
    supabaseAnonKey: supabaseAnonKey || "",
    supabaseConfigured,
    openaiConfigured: true,
    imageModel: "Free DiceBear Avatar Service"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "AvatarAI server is running",
    supabaseConfigured,
    imageGeneration: "DiceBear"
  });
});

app.get("/api/me", authenticate, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      email: req.user.email
    }
  });
});

// Get saved avatars.
app.get("/api/avatars", authenticate, async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from("avatars")
      .select("*")
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    res.json({
      avatars: data.map(formatAvatar)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate and save an avatar.
app.post("/api/avatars", authenticate, imageLimiter, async (req, res) => {
  try {
    const { prompt, style } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        error: "Please enter an avatar description."
      });
    }

    const selectedStyle = style || "Cartoon";
    const imageUrl = createAvatarUrl(prompt.trim(), selectedStyle);

    const { data: avatar, error } = await req.supabase
      .from("avatars")
      .insert({
        user_id: req.user.id,
        prompt: prompt.trim(),
        style: selectedStyle,
        image_path: imageUrl,
        storage_path: imageUrl,
        image_url: imageUrl
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      avatar: formatAvatar({
        ...avatar,
        image_url: imageUrl
      })
    });

  } catch (error) {
    console.error("Avatar creation error:", error);

    res.status(500).json({
      error: error.message || "Something went wrong."
    });
  }
});

// Update avatar description.
app.patch("/api/avatars/:id", authenticate, async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        error: "Prompt cannot be empty."
      });
    }

    const { data, error } = await req.supabase
      .from("avatars")
      .update({ prompt: prompt.trim() })
      .eq("id", req.params.id)
      .eq("user_id", req.user.id)
      .select()
      .single();

    if (error) throw error;

    res.json({
      avatar: formatAvatar(data)
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete avatar.
app.delete("/api/avatars/:id", authenticate, async (req, res) => {
  try {
    const { data: avatar, error: findError } = await req.supabase
      .from("avatars")
      .select("id, image_path, storage_path")
      .eq("id", req.params.id)
      .eq("user_id", req.user.id)
      .single();

    if (findError) throw findError;

    const storedPath = avatar.storage_path || avatar.image_path || "";

    if (storedPath && !storedPath.startsWith("http")) {
      const { error: storageError } = await req.supabase.storage
        .from("avatars")
        .remove([storedPath]);

      if (storageError) throw storageError;
    }

    const { error: deleteError } = await req.supabase
      .from("avatars")
      .delete()
      .eq("id", req.params.id)
      .eq("user_id", req.user.id);

    if (deleteError) throw deleteError;

    res.json({ success: true });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Express 5 fallback.
app.get("/{*splat}", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`AvatarAI Capstone running at http://localhost:${PORT}`);
});

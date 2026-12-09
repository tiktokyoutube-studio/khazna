/* خزنة — cloud storage client (web). Same backend as the Android app. */
const SUPABASE_URL = "https://fpupdpuyzwcjzpwyhfie.supabase.co";
const SUPABASE_KEY = "sb_publishable_2XEA2EVyv5adzHaM8uLO-g_gjNKvTHv";
const BUCKET = "drive";
const MAX_FILE = 50 * 1024 * 1024;

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});

const $ = (id) => document.getElementById(id);
let mode = "login";
let currentUser = null;

/* ---------- helpers ---------- */
function fmtBytes(n) {
  n = Number(n) || 0;
  if (n < 1024) return n + " بايت";
  const u = ["كيلو", "ميجا", "جيجا", "تيرا"];
  let i = -1, v = n;
  do { v /= 1024; i++; } while (v >= 1024 && i < u.length - 1);
  return (v >= 10 ? v.toFixed(0) : v.toFixed(1)) + " " + u[i];
}
let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}
function modal(title, body) {
  $("modal-title").textContent = title;
  $("modal-body").textContent = body;
  $("modal").classList.remove("hidden");
}
$("modal-close").onclick = () => $("modal").classList.add("hidden");

function iconFor(name) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["jpg","jpeg","png","gif","webp","heic"].includes(ext)) return "🖼️";
  if (["mp4","mov","mkv","avi","webm"].includes(ext)) return "🎬";
  if (["mp3","wav","m4a","ogg"].includes(ext)) return "🎵";
  if (ext === "pdf") return "📄";
  if (["zip","rar","7z"].includes(ext)) return "🗜️";
  if (["doc","docx"].includes(ext)) return "📝";
  if (["xls","xlsx","csv"].includes(ext)) return "📊";
  return "📁";
}

/* ---------- auth ---------- */
function setMode(m) {
  mode = m;
  $("tab-login").classList.toggle("active", m === "login");
  $("tab-signup").classList.toggle("active", m === "signup");
  $("submit-btn").textContent = m === "login" ? "دخول" : "إنشاء حساب";
  $("password").autocomplete = m === "login" ? "current-password" : "new-password";
  $("auth-error").hidden = true;
}
$("tab-login").onclick = () => setMode("login");
$("tab-signup").onclick = () => setMode("signup");

function authError(msg) {
  const el = $("auth-error");
  el.textContent = msg;
  el.hidden = false;
}

$("auth-form").onsubmit = async (e) => {
  e.preventDefault();
  const email = $("email").value.trim();
  const password = $("password").value;
  const btn = $("submit-btn");
  btn.disabled = true;
  $("auth-error").hidden = true;
  try {
    if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } else {
      const { data, error } = await sb.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) {
        authError("الحساب اتعمل. شوف إيميلك وأكّده وبعدين ادخل.");
        return;
      }
    }
    await boot();
  } catch (err) {
    const m = (err && err.message) || "";
    if (/invalid login credentials/i.test(m)) authError("الإيميل أو الباسورد غلط.");
    else if (/already registered|already exists/i.test(m)) authError("الإيميل ده معمول بيه حساب قبل كده. جرّب تدخل.");
    else if (/password/i.test(m) && /least|short/i.test(m)) authError("الباسورد لازم ٦ حروف على الأقل.");
    else authError("حصلت مشكلة: " + m);
  } finally {
    btn.disabled = false;
  }
};

$("signout").onclick = async () => {
  await sb.auth.signOut();
  currentUser = null;
  $("app-screen").classList.add("hidden");
  $("auth-screen").classList.remove("hidden");
};

/* ---------- data ---------- */
async function loadUsage() {
  const { data, error } = await sb.rpc("khazna_usage");
  if (error) { console.error(error); return null; }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  const quota = Number(row.quota_bytes), used = Number(row.used_bytes);
  const cap = Number(row.platform_capacity), total = Number(row.platform_used);
  const pct = quota ? Math.min(100, (used / quota) * 100) : 0;
  const bar = $("usage-bar");
  bar.style.width = Math.max(pct, used > 0 ? 2 : 0) + "%";
  bar.classList.toggle("warn", pct >= 90);
  $("usage-text").textContent = fmtBytes(used) + " من " + fmtBytes(quota);
  $("plan-label").textContent = row.plan_id === "plus" ? "الخطة المدفوعة" : "الخطة المجانية";
  $("upgrade-btn").hidden = row.plan_id === "plus";
  const note = $("server-note");
  if (cap && total / cap >= 0.9) {
    note.textContent = "المساحة الكلية للسيرفر المجاني على وشك تخلص (" + fmtBytes(total) + " من " + fmtBytes(cap) + ").";
    note.hidden = false;
  } else {
    note.hidden = true;
  }
  return row;
}

async function loadFiles() {
  const { data, error } = await sb.from("khazna_files")
    .select("id,name,size,mime,path,created_at,status")
    .eq("status", "ready")
    .order("created_at", { ascending: false });
  if (error) { console.error(error); toast("مش قادر أجيب الملفات"); return; }
  const list = $("file-list");
  list.innerHTML = "";
  $("empty").hidden = data.length > 0;
  for (const f of data) {
    const li = document.createElement("li");
    li.className = "file";
    const d = new Date(f.created_at);
    li.innerHTML =
      '<div class="ico">' + iconFor(f.name) + "</div>" +
      '<div class="meta"><div class="name"></div><div class="sub"></div></div>' +
      '<div class="acts">' +
        '<button class="ghost dl" type="button">تحميل</button>' +
        '<button class="ghost del" type="button">حذف</button>' +
      "</div>";
    li.querySelector(".name").textContent = f.name;
    li.querySelector(".sub").textContent = fmtBytes(f.size) + " · " +
      d.toLocaleDateString("ar-EG", { day: "numeric", month: "short" });
    li.querySelector(".dl").onclick = () => download(f);
    li.querySelector(".del").onclick = () => remove(f);
    list.appendChild(li);
  }
}

async function refreshAll() {
  await Promise.all([loadUsage(), loadFiles()]);
}

async function download(f) {
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(f.path, 600);
  if (error || !data) { toast("مش قادر أجهز رابط التحميل"); return; }
  const a = document.createElement("a");
  a.href = data.signedUrl;
  a.download = f.name;
  a.target = "_blank";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function remove(f) {
  if (!confirm("تحذف " + f.name + "؟")) return;
  const { error: e1 } = await sb.storage.from(BUCKET).remove([f.path]);
  if (e1) { toast("الحذف فشل: " + e1.message); return; }
  const { error: e2 } = await sb.rpc("khazna_delete_file", { p_id: f.id });
  if (e2) { toast("اتحذف من التخزين بس السجل لسه: " + e2.message); }
  toast("اتحذف");
  refreshAll();
}

/* ---------- upload ---------- */
function addUploadRow(file) {
  const box = $("uploads");
  box.hidden = false;
  const row = document.createElement("div");
  row.className = "up-row";
  row.innerHTML = '<div class="up-name"><span></span><span class="pct">0%</span></div>' +
                  '<div class="up-bar"><div class="up-fill"></div></div>';
  row.querySelector("span").textContent = file.name;
  box.appendChild(row);
  return {
    pct(p) {
      row.querySelector(".pct").textContent = p + "%";
      row.querySelector(".up-fill").style.width = p + "%";
    },
    fail(msg) {
      row.querySelector(".pct").textContent = msg;
      row.querySelector(".up-fill").style.background = "#f87171";
    },
    done() { row.remove(); if (!box.children.length) box.hidden = true; }
  };
}

async function uploadOne(file) {
  const ui = addUploadRow(file);
  try {
    if (file.size > MAX_FILE) {
      ui.fail("أكبر من ٥٠ ميجا");
      return false;
    }
    const { data: row, error } = await sb.rpc("khazna_begin_upload", {
      p_name: file.name, p_size: file.size, p_mime: file.type || "application/octet-stream"
    });
    if (error) {
      const m = (error.message || "") + " " + (error.details || "");
      if (/quota_exceeded/.test(m)) {
        ui.fail("مساحتك خلصت");
        modal("مساحتك خلصت", "خلّصت الـ٢٠ جيجا المجانية. الخطة المدفوعة بتديك ١٠٠ جيجا — اطلب الترقية.");
        $("upgrade-btn").hidden = false;
      } else if (/server_full/.test(m)) {
        ui.fail("السيرفر مليان");
        modal("السيرفر مليان", "المساحة الكلية للسيرفر المجاني اتملت. لازم ترقية السيرفر قبل أي رفع جديد.");
      } else if (/file_too_large/.test(m)) {
        ui.fail("أكبر من ٥٠ ميجا");
      } else {
        ui.fail("فشل");
        console.error(error);
      }
      return false;
    }
    const rec = Array.isArray(row) ? row[0] : row;
    ui.pct(30);
    const { error: upErr } = await sb.storage.from(BUCKET).upload(rec.path, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false
    });
    if (upErr) {
      ui.fail("فشل الرفع");
      await sb.rpc("khazna_delete_file", { p_id: rec.id });
      console.error(upErr);
      return false;
    }
    ui.pct(90);
    const { error: finErr } = await sb.rpc("khazna_finish_upload", { p_id: rec.id });
    if (finErr) { ui.fail("فشل التسجيل"); console.error(finErr); return false; }
    ui.pct(100);
    ui.done();
    return true;
  } catch (e) {
    ui.fail("فشل");
    console.error(e);
    return false;
  }
}

async function uploadFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  let ok = 0;
  for (const f of files) { if (await uploadOne(f)) ok++; }
  toast(ok ? "تم رفع " + ok + " ملف" : "مفيش ملف اترفع");
  refreshAll();
}

$("pick").onclick = () => $("file-input").click();
$("file-input").onchange = (e) => { uploadFiles(e.target.files); e.target.value = ""; };
$("refresh").onclick = () => { refreshAll(); toast("اتحدّث"); };
$("upgrade-btn").onclick = () => modal("ترقية للخطة المدفوعة",
  "الخطة المجانية: ٢٠ جيجا. الخطة المدفوعة: ١٠٠ جيجا. اطلب الترقية وهنفعّلها على حسابك.");

const drop = $("drop");
["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => {
  e.preventDefault(); drop.classList.add("over");
}));
["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => {
  e.preventDefault(); drop.classList.remove("over");
}));
drop.addEventListener("drop", (e) => {
  if (e.dataTransfer && e.dataTransfer.files) uploadFiles(e.dataTransfer.files);
});

/* ---------- boot ---------- */
async function boot() {
  const { data } = await sb.auth.getSession();
  const session = data && data.session;
  if (!session) {
    $("app-screen").classList.add("hidden");
    $("auth-screen").classList.remove("hidden");
    return;
  }
  currentUser = session.user;
  $("user-email").textContent = session.user.email || "";
  $("auth-screen").classList.add("hidden");
  $("app-screen").classList.remove("hidden");
  await refreshAll();
}

sb.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") {
    $("app-screen").classList.add("hidden");
    $("auth-screen").classList.remove("hidden");
  }
});

boot();

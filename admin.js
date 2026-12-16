// SAGA-SAGI AI Admin Panel
let adminToken = sessionStorage.getItem("saga_admin_token") || null;
let licenseFiles = {};

document.addEventListener("DOMContentLoaded", async () => {
  if (adminToken) {
    const ok = await loadAll();
    if (ok) showPanel();
    else logout(false);
  }
});

function showPanel() {
  document.getElementById("loginBox").style.display = "none";
  document.getElementById("panel").style.display = "block";
}
function logout(showLogin = true) {
  adminToken = null;
  sessionStorage.removeItem("saga_admin_token");
  document.getElementById("panel").style.display = "none";
  if (showLogin) document.getElementById("loginBox").style.display = "block";
}
function authHeaders() {
  return { "Content-Type": "application/json", Authorization: "Bearer " + adminToken };
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
async function apiJson(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    logout();
    const error = new Error(data.message || "Session expired. Please login again.");
    error.status = 401;
    throw error;
  }
  if (!response.ok || !data.success) {
    const error = new Error(data.message || "Request failed (HTTP " + response.status + ")");
    error.status = response.status;
    throw error;
  }
  return data;
}
async function login() {
  const password = document.getElementById("adminPass").value;
  const msg = document.getElementById("loginMsg");
  if (!password) { msg.textContent = "Enter Admin Password."; return; }
  msg.textContent = "Checking...";
  try {
    const data = await apiJson("/api/admin-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    adminToken = data.token;
    sessionStorage.setItem("saga_admin_token", adminToken);
    showPanel();
    await loadAll();
    document.getElementById("adminPass").value = "";
  } catch (error) {
    msg.textContent = error.message;
  }
}
async function loadAll() {
  const results = await Promise.allSettled([renderUsers(), renderLicenses(), renderPremiumKeys()]);
  let authorized = true;
  const targets = ["userList", "list", "premiumList"];
  const columnSpans = [7, 6, 5];
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      const error = result.reason;
      document.getElementById(targets[index]).innerHTML =
        '<tr><td colspan="' + columnSpans[index] + '">' + escapeHtml(error.message || "Could not load this list") + '</td></tr>';
      if (error.status === 401) authorized = false;
    }
  });
  return authorized;
}
async function renderUsers() {
  const data = await apiJson("/api/admin-users", { headers: authHeaders() });
  const tbody = document.getElementById("userList");
  const users = data.users || [];
  tbody.innerHTML = users.map(u => {
    const phone = String(u.phone || "");
    return '<tr><td>' + escapeHtml(u.name) + '</td><td>' + escapeHtml(phone) +
      '</td><td>' + escapeHtml(u.serial) + '</td><td>' + escapeHtml(u.plan) +
      '</td><td>' + escapeHtml(u.premiumAddonRequested ? "Requested (+₹50)" : "No") +
      '</td><td>' + escapeHtml(u.status) + '</td><td>' +
      '<button class="ok" onclick="approveUser(' + "'" + escapeHtml(phone) + "'" + ')">Approve + Create License</button> ' +
      '<button class="del" onclick="delUser(' + "'" + escapeHtml(phone) + "'" + ')">Delete</button></td></tr>';
  }).join("") || '<tr><td colspan="7">No registered users yet.</td></tr>';
}
async function approveUser(phone) {
  try {
    const data = await apiJson("/api/admin-approve", {
      method: "POST", headers: authHeaders(), body: JSON.stringify({ phone })
    });
    if (data.licenseFile) downloadLicenseFile(data.licenseFile, phone);
    await loadAll();
    alert("User approved and license created. license.json downloaded.");
  } catch (error) { alert(error.message); }
}
async function delUser(phone) {
  if (!confirm("Delete this registered user?")) return;
  try {
    await apiJson("/api/admin-delete", {
      method: "POST", headers: authHeaders(), body: JSON.stringify({ phone, type: "user" })
    });
    await loadAll();
  } catch (error) { alert(error.message); }
}
async function renderLicenses() {
  const data = await apiJson("/api/admin-licenses", { headers: authHeaders() });
  const tbody = document.getElementById("list");
  licenseFiles = {};
  const licenses = data.licenses || [];
  tbody.innerHTML = licenses.map(item => {
    if (item.licenseFile && item.phone) licenseFiles[item.phone] = item.licenseFile;
    if (item.owner) {
      return '<tr><td>' + escapeHtml(item.name) + '</td><td>Hidden</td><td>Hidden</td><td>Lifetime</td><td>Permanent</td><td>Protected</td></tr>';
    }
    const phone = String(item.phone || "");
    return '<tr><td>' + escapeHtml(item.name) + '</td><td>' + escapeHtml(phone) +
      '</td><td>' + escapeHtml(item.serial) + '</td><td>' + escapeHtml(item.plan) +
      '</td><td>' + escapeHtml(item.expiry || item.status) + '</td><td>' +
      '<button class="btn-glass" onclick="downloadSavedLicense(' + "'" + escapeHtml(phone) + "'" + ')">license.json</button> ' +
      '<button class="del" onclick="delLicense(' + "'" + escapeHtml(phone) + "'" + ')">Delete</button></td></tr>';
  }).join("") || '<tr><td colspan="6">No licenses yet.</td></tr>';
}
async function addLicense() {
  const name = document.getElementById("aName").value.trim();
  const phone = document.getElementById("aPhone").value.trim();
  const serial = document.getElementById("aSerial").value.trim();
  const plan = document.getElementById("aPlan").value;
  if (!phone || !serial) { alert("Enter phone and serial."); return; }
  try {
    const data = await apiJson("/api/admin-add", {
      method: "POST", headers: authHeaders(), body: JSON.stringify({ name, phone, serial, plan })
    });
    document.getElementById("aName").value = "";
    document.getElementById("aPhone").value = "";
    document.getElementById("aSerial").value = "";
    await loadAll();
    if (data.licenseFile) downloadLicenseFile(data.licenseFile, phone);
    alert("License created. license.json downloaded.");
  } catch (error) { alert(error.message); }
}
async function delLicense(phone) {
  if (!confirm("Delete this license? The user will no longer verify.")) return;
  try {
    await apiJson("/api/admin-delete", {
      method: "POST", headers: authHeaders(), body: JSON.stringify({ phone, type: "license" })
    });
    await loadAll();
  } catch (error) { alert(error.message); }
}
function saveJsonFile(value, filename) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function downloadLicenseFile(file, phone) {
  saveJsonFile(file, "license-" + String(phone).replace(/[^0-9]/g, "") + ".json");
}
function downloadSavedLicense(phone) {
  const file = licenseFiles[phone];
  if (!file) { alert("License JSON is not available. Approve or recreate this license."); return; }
  downloadLicenseFile(file, phone);
}
async function exportJSON() {
  try {
    const data = await apiJson("/api/admin-licenses", { headers: authHeaders() });
    const files = (data.licenses || []).filter(x => !x.owner && x.licenseFile).map(x => x.licenseFile);
    saveJsonFile(files, "saga-licenses.json");
  } catch (error) { alert(error.message); }
}
document.addEventListener("contextmenu", e => e.preventDefault());


async function renderPremiumKeys() {
  const data = await apiJson("/api/premium?action=keys", { headers: authHeaders() });
  const tbody = document.getElementById("premiumList");
  tbody.innerHTML = (data.keys || []).map(item => {
    const created = item.createdAt ? new Date(item.createdAt).toLocaleString() : "—";
    const status = String(item.status || "unknown");
    const phone = item.usedBy || "—";
    const action = status === "available"
      ? '<button class="del" onclick="revokePremiumKey(' + "'" + escapeHtml(item.keyHash) + "'" + ')">Revoke Key</button>'
      : (status === "used" && item.premiumStatus === "active"
        ? '<button class="del" onclick="revokePremiumUser(' + "'" + escapeHtml(phone) + "'" + ')">Revoke Premium</button>'
        : "—");
    const shownStatus = status === "used" ? "USED / " + String(item.premiumStatus || "unknown").toUpperCase() : status.toUpperCase();
    return '<tr><td>' + escapeHtml(shownStatus) + '</td><td>' + escapeHtml(item.remainingCredits ?? item.credits ?? 50) +
      '</td><td>' + escapeHtml(created) + '</td><td>' + escapeHtml(phone) + '</td><td>' + action + '</td></tr>';
  }).join("") || '<tr><td colspan="5">No Premium IDs generated yet.</td></tr>';
}
async function createPremiumKey() {
  const msg = document.getElementById("premiumMsg");
  msg.textContent = "Generating secure one-time ID...";
  try {
    const data = await apiJson("/api/premium?action=create", {
      method: "POST", headers: authHeaders(), body: JSON.stringify({ action: "create" })
    });
    msg.textContent = "New Premium ID: " + data.key + " — copy and send it to the customer now.";
    try { await navigator.clipboard.writeText(data.key); msg.textContent += " (Copied to clipboard)"; } catch {}
    await renderPremiumKeys();
  } catch (error) { msg.textContent = error.message; }
}
async function revokePremiumKey(keyHash) {
  if (!confirm("Revoke this unused Premium License ID?")) return;
  try {
    await apiJson("/api/premium?action=revoke", {
      method: "POST", headers: authHeaders(), body: JSON.stringify({ action: "revoke", keyHash })
    });
    await renderPremiumKeys();
  } catch (error) { alert(error.message); }
}

async function revokePremiumUser(phone) {
  if (!confirm("Revoke Premium access for " + phone + "?")) return;
  try {
    await apiJson("/api/premium?action=revoke-user", {
      method: "POST", headers: authHeaders(), body: JSON.stringify({ phone })
    });
    await renderPremiumKeys();
  } catch (error) { alert(error.message); }
}

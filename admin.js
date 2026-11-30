// ============================================
// SAGA-SAGI AI - ADMIN FRONTEND ONLY
// ⚠️ NO PASSWORD HERE - Password is on SERVER (Vercel Env: ADMIN_PASS)
// Even if someone copies this file, they CANNOT login
// ============================================

let adminToken = sessionStorage.getItem('saga_admin_token') || null;

// Auto login check - jodi age login kora thake
document.addEventListener('DOMContentLoaded', () => {
  if (adminToken) {
    const lb = document.getElementById('loginBox');
    const p = document.getElementById('panel');
    if (lb && p) {
      lb.style.display = 'none';
      p.style.display = 'block';
      loadAll();
    }
  }
});

// ===== LOGIN - Password SERVER e check hobe =====
async function login() {
  const pass = document.getElementById('adminPass').value;
  const msg = document.getElementById('loginMsg');
  if (!pass) { msg.textContent = "❌ Enter Password!"; return; }
  msg.textContent = "⏳ Checking...";
  try {
    const res = await fetch('/api/admin-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pass })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      // Show the real server response: 401 means wrong password;
      // 503 means the Vercel authentication environment is not configured.
      msg.textContent = "❌ " + (data.message || `Login failed (HTTP ${res.status})`);
      return;
    }
    adminToken = data.token;
    sessionStorage.setItem('saga_admin_token', adminToken);
    document.getElementById('loginBox').style.display = 'none';
    document.getElementById('panel').style.display = 'block';
    loadAll();
  } catch (e) {
    msg.textContent = "⚠️ Server not connected! Check Vercel API.";
  }
}

function logout() {
  adminToken = null;
  sessionStorage.removeItem('saga_admin_token');
  document.getElementById('panel').style.display = 'none';
  document.getElementById('loginBox').style.display = 'block';
}

function authHeaders() {
  return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + adminToken };
}

async function loadAll() {
  await renderUsers();
  await renderLicenses();
}

// ===== USERS - Registered Accounts =====
async function renderUsers() {
  const tbody = document.getElementById('userList');
  if (!tbody) return;
  try {
    const res = await fetch('/api/admin-users', { headers: authHeaders() });
    const data = await res.json();
    const users = data.users || [];
    tbody.innerHTML = users.map((u) => `
      <tr>
        <td>${u.name}</td>
        <td>${u.phone}</td>
        <td>${u.serial}</td>
        <td>${u.plan}</td>
        <td>${u.status}</td>
        <td>
          <button class="ok" onclick="approveUser('${u.phone}')">Approve</button>
          <button class="del" onclick="delUser('${u.phone}')">Delete</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="6">No users yet</td></tr>';
  } catch (e) {
    tbody.innerHTML = '<tr><td colspan="6">⚠️ Server not connected</td></tr>';
  }
}

async function approveUser(phone) {
  try {
    const res = await fetch('/api/admin-approve', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ phone }) });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || "Approval failed");
    await renderUsers();
    await renderLicenses();
    alert("✅ Approved: " + phone);
  } catch (e) { alert("Server Error!"); }
}

async function delUser(phone) {
  if (!confirm("Delete this user?")) return;
  try {
    const res = await fetch('/api/admin-delete', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ phone, type: 'user' }) });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || "Delete failed");
    await renderUsers();
    await renderLicenses();
  } catch (e) { alert("Server Error!"); }
}

// ===== LICENSES =====
async function renderLicenses() {
  const tbody = document.getElementById('list');
  if (!tbody) return;
  try {
    const res = await fetch('/api/admin-licenses', { headers: authHeaders() });
    const data = await res.json();
    const list = data.licenses || [];
    tbody.innerHTML = list.map((l) => `
      <tr>
        <td>${l.name || '-'}</td>
        <td>${l.phone}</td>
        <td>${l.serial}</td>
        <td>${l.plan}</td>
        <td><button class="del" onclick="delLicense('${l.phone}')">Delete</button></td>
      </tr>`).join('') || '<tr><td colspan="5">No licenses</td></tr>';
  } catch (e) {
    tbody.innerHTML = '<tr><td colspan="5">⚠️ Server not connected</td></tr>';
  }
}

async function addLicense() {
  const name = document.getElementById('aName').value.trim();
  const phone = document.getElementById('aPhone').value.trim();
  const serial = document.getElementById('aSerial').value.trim();
  const plan = document.getElementById('aPlan').value;
  if (!phone || !serial) { alert("Enter Phone & Serial!"); return; }
  try {
    const res = await fetch('/api/admin-add', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ name, phone, serial, plan }) });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || "Could not add license");
    document.getElementById('aName').value = '';
    document.getElementById('aPhone').value = '';
    document.getElementById('aSerial').value = '';
    await renderLicenses();
    alert("✅ License Added!");
  } catch (e) { alert("Server Error! Check API."); }
}

async function delLicense(phone) {
  if (!confirm("Delete this license?")) return;
  try {
    const res = await fetch('/api/admin-delete', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ phone, type: 'license' }) });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || "Delete failed");
    await renderLicenses();
  } catch (e) { alert("Server Error!"); }
}

async function exportJSON() {
  try {
    const res = await fetch('/api/admin-licenses', { headers: authHeaders() });
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data.licenses || [], null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'licenses.json';
    a.click();
  } catch (e) { alert("Server not connected!"); }
}

// ===== COPY PROTECTION FOR ADMIN TOO =====
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('copy', e => e.preventDefault());
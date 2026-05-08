// ============================================================
//  js/ui.js — Utilidades de UI globales (navbar, toast, etc.)
// ============================================================

// ── Navbar dinámica ───────────────────────────────────────────
function renderNavbar(activePage = '') {
  const user      = Auth.getUser();
  const loggedIn  = Auth.isLoggedIn();

  const navHTML = `
  <nav class="navbar" id="navbar">
    <div class="container">
      <a href="index.html" class="nav-logo">FIT<span>PRO</span></a>

      <div class="nav-links" id="navLinks">
        <a href="index.html"       class="${activePage==='home'?'active':''}">Inicio</a>
        <a href="planes.html"      class="${activePage==='planes'?'active':''}">Planes</a>
        <a href="clases.html"      class="${activePage==='clases'?'active':''}">Clases</a>
        <a href="entrenadores.html"class="${activePage==='entrenadores'?'active':''}">Entrenadores</a>
        ${loggedIn ? `
          <a href="dashboard.html" class="${activePage==='dashboard'?'active':''}">Mi Cuenta</a>
          ${Auth.isAdmin() ? `<a href="admin.html" class="${activePage==='admin'?'active':''}">Admin</a>` : ''}
        ` : ''}
      </div>

      <div style="display:flex;align-items:center;gap:12px">
        ${loggedIn
          ? `<span style="font-size:13px;color:var(--muted);max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
               Hola, ${user?.nombres || 'Usuario'}
             </span>
             <button class="btn btn-secondary btn-sm" onclick="handleLogout()">Salir</button>`
          : `<a href="login.html" class="btn btn-secondary btn-sm nav-cta">Ingresar</a>
             <a href="registro.html" class="btn btn-primary btn-sm">Únete</a>`
        }
        <button class="nav-hamburger" id="hamburger" aria-label="Menú">
          <span></span><span></span><span></span>
        </button>
      </div>
    </div>
  </nav>`;

  document.body.insertAdjacentHTML('afterbegin', navHTML);

  // Hamburger toggle
  document.getElementById('hamburger').addEventListener('click', () => {
    document.getElementById('navLinks').classList.toggle('open');
  });

  // Navbar scroll effect
  window.addEventListener('scroll', () => {
    const nb = document.getElementById('navbar');
    nb.style.background = window.scrollY > 50
      ? 'rgba(10,10,10,0.98)'
      : 'rgba(10,10,10,0.85)';
  });
}

// ── Footer ────────────────────────────────────────────────────
function renderFooter() {
  const footerHTML = `
  <footer class="footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-brand">
          <h3>FIT<span>PRO</span> GYM</h3>
          <p>El gimnasio premium de Bogotá. Transforma tu cuerpo y mente con los mejores entrenadores y equipos de última generación.</p>
          <div style="display:flex;gap:12px;margin-top:20px">
            <a href="#" style="color:var(--muted);font-size:20px">📘</a>
            <a href="#" style="color:var(--muted);font-size:20px">📸</a>
            <a href="#" style="color:var(--muted);font-size:20px">📱</a>
            <a href="#" style="color:var(--muted);font-size:20px">▶️</a>
          </div>
        </div>
        <div class="footer-col">
          <h4>Navegación</h4>
          <a href="index.html">Inicio</a>
          <a href="planes.html">Planes y Precios</a>
          <a href="clases.html">Clases</a>
          <a href="entrenadores.html">Entrenadores</a>
        </div>
        <div class="footer-col">
          <h4>Cuenta</h4>
          <a href="registro.html">Registrarse</a>
          <a href="login.html">Iniciar Sesión</a>
          <a href="dashboard.html">Mi Dashboard</a>
          <a href="#">Política de Privacidad</a>
        </div>
        <div class="footer-col">
          <h4>Contacto</h4>
          <a href="tel:+573100000000">+57 310 000 0000</a>
          <a href="mailto:info@fitprogym.co">info@fitprogym.co</a>
          <a href="#">Calle 100 #15-30, Bogotá</a>
          <a href="#">Lun–Sáb: 5am – 11pm</a>
        </div>
      </div>
      <div class="footer-bottom">
        <p>© ${new Date().getFullYear()} FitPro Gym. Todos los derechos reservados.</p>
        <p style="font-family:var(--font-mono);font-size:11px">
          Pagos seguros: <span style="color:var(--accent)">Wompi · PSE · Nequi · Bancolombia</span>
        </p>
      </div>
    </div>
  </footer>`;

  document.body.insertAdjacentHTML('beforeend', footerHTML);
}

// ── Toast notifications ───────────────────────────────────────
function toast(msg, type = 'success', duration = 4000) {
  const id    = 'toast-' + Date.now();
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const colors= { success: 'var(--success)', error: 'var(--error)', warning: 'var(--warning)', info: 'var(--accent)' };

  const el = document.createElement('div');
  el.id = id;
  el.style.cssText = `
    position:fixed;bottom:24px;right:24px;z-index:9999;
    background:var(--card);border:1px solid ${colors[type]};
    padding:14px 18px;border-radius:4px;
    display:flex;align-items:center;gap:10px;
    font-size:14px;color:var(--text);
    box-shadow:0 8px 24px rgba(0,0,0,.5);
    transform:translateY(8px);opacity:0;
    transition:all .3s ease;max-width:340px;
  `;
  el.innerHTML = `<span>${icons[type]}</span><span>${msg}</span>`;
  document.body.appendChild(el);

  requestAnimationFrame(() => {
    el.style.transform = 'translateY(0)';
    el.style.opacity   = '1';
  });

  setTimeout(() => {
    el.style.transform = 'translateY(8px)';
    el.style.opacity   = '0';
    setTimeout(() => el.remove(), 300);
  }, duration);
}

// ── Loader ────────────────────────────────────────────────────
function showLoader(btn, text = 'Procesando...') {
  btn.disabled         = true;
  btn.dataset.original = btn.innerHTML;
  btn.innerHTML        = `<span class="spinner"></span> ${text}`;
}
function hideLoader(btn) {
  btn.disabled  = false;
  btn.innerHTML = btn.dataset.original;
}

// ── Logout ────────────────────────────────────────────────────
async function handleLogout() {
  try { await API.auth.logout(); } catch {}
  Auth.clearSession();
  window.location.href = 'index.html';
}

// ── Format helpers ────────────────────────────────────────────
function formatCOP(amount) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);
}
function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
}
function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function timeStr(t) {
  if (!t) return '';
  return t.substring(0,5);
}
const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

// ── Protect page (redirect if not logged in) ─────────────────
function requireAuth(role = null) {
  if (!Auth.isLoggedIn()) {
    window.location.href = 'login.html?redirect=' + encodeURIComponent(window.location.pathname);
    return false;
  }
  if (role && Auth.getUser()?.rol !== role) {
    window.location.href = 'dashboard.html';
    return false;
  }
  return true;
}

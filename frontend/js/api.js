// ============================================================
//  js/api.js — Cliente HTTP centralizado
// ============================================================

const API_BASE = 'http://localhost:3000/api';

// ── Token helpers ─────────────────────────────────────────────
const Auth = {
  getToken:  ()      => localStorage.getItem('gym_token'),
  getUser:   ()      => JSON.parse(localStorage.getItem('gym_user') || 'null'),
  setSession:(token, user) => {
    localStorage.setItem('gym_token', token);
    localStorage.setItem('gym_user', JSON.stringify(user));
  },
  clearSession: ()   => {
    localStorage.removeItem('gym_token');
    localStorage.removeItem('gym_user');
  },
  isLoggedIn: ()     => !!localStorage.getItem('gym_token'),
  isAdmin:    ()     => {
    const u = Auth.getUser();
    return u && (u.rol === 'admin' || u.rol === 'superadmin');
  },
};

// ── Fetch wrapper ─────────────────────────────────────────────
async function apiFetch(endpoint, options = {}) {
  const token = Auth.getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  // Token expirado → redirigir a login
  if (response.status === 401) {
    Auth.clearSession();
    window.location.href = '/login.html';
    return;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data.error || `Error ${response.status}`);
    err.status = response.status;
    err.data   = data;
    throw err;
  }

  return data;
}

// ── API Methods ───────────────────────────────────────────────
const API = {
  // Auth
  auth: {
    register: (body)  => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    login:    (body)  => apiFetch('/auth/login',    { method: 'POST', body: JSON.stringify(body) }),
    logout:   ()      => apiFetch('/auth/logout',   { method: 'POST' }),
  },

  // Planes
  planes: {
    getAll: () => apiFetch('/planes'),
  },

  // Clases
  clases: {
    getAll:    ()                  => apiFetch('/clases'),
    getCupos:  (id, fecha)         => apiFetch(`/clases/${id}/cupos?fecha=${fecha}`),
    reservar:  (id, fecha_clase)   => apiFetch(`/clases/${id}/reservar`, {
      method: 'POST', body: JSON.stringify({ fecha_clase }),
    }),
    cancelar:  (id_reserva)        => apiFetch(`/clases/reservas/${id_reserva}`, { method: 'DELETE' }),
  },

  // Entrenadores
  entrenadores: {
    getAll: () => apiFetch('/entrenadores'),
  },

  // Pagos
  pagos: {
    iniciar:     (body)        => apiFetch('/pagos/iniciar',            { method: 'POST', body: JSON.stringify(body) }),
    getEstado:   (referencia)  => apiFetch(`/pagos/estado/${referencia}`),
    getHistorial:()            => apiFetch('/pagos/historial'),
  },

  // Cliente
  cliente: {
    getPerfil:   ()     => apiFetch('/clientes/perfil'),
    updatePerfil:(body) => apiFetch('/clientes/perfil', { method: 'PUT', body: JSON.stringify(body) }),
    getMisClases:()     => apiFetch('/clientes/mis-clases'),
    getAsistencia:()    => apiFetch('/clientes/asistencia'),
  },

  // Admin
  admin: {
    getKPIs:            ()       => apiFetch('/admin/kpis'),
    getIngresos:        ()       => apiFetch('/admin/ingresos-mensuales'),
    getPagos:           (params) => apiFetch('/admin/pagos?' + new URLSearchParams(params)),
    getClientes:        (params) => apiFetch('/clientes?' + new URLSearchParams(params)),
    getMembresiasVencer:()       => apiFetch('/admin/membresias-por-vencer'),
    exportarCSV:        (tipo)   => `${API_BASE}/admin/exportar-csv?tipo=${tipo}`,
    toggleCliente:      (id)     => apiFetch(`/admin/clientes/${id}/toggle`, { method: 'PATCH' }),
  },
};

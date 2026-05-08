# 🏋️ FitPro Gym — Sistema Web Completo

Sistema web para gimnasio con enfoque en captación de clientes, pasarela de pagos colombiana y panel administrativo completo.

## 📁 Estructura del Proyecto

```
gimnasio/
├── database/
│   ├── 01_schema.sql              # Tablas, índices y constraints
│   ├── 02_stored_procedures.sql   # SPs de negocio
│   └── 03_triggers_views_seed.sql # Triggers, vistas y datos iniciales
│
├── backend/
│   ├── server.js                  # Punto de entrada Express
│   ├── package.json
│   ├── .env.example               # Variables de entorno (copiar a .env)
│   ├── config/
│   │   ├── database.js            # Conexión SQL Server (mssql)
│   │   ├── email.js               # Servicio de correo (Nodemailer)
│   │   ├── wompi.js               # Helper pasarela de pagos Wompi
│   │   └── cron.js                # Tareas programadas (alertas, limpieza)
│   ├── middleware/
│   │   ├── auth.middleware.js     # JWT + roles
│   │   ├── validate.middleware.js # Validación Joi
│   │   └── error.middleware.js    # Manejo centralizado de errores
│   ├── controllers/
│   │   ├── auth.controller.js     # Registro, login, logout
│   │   ├── auth.extra.controller.js # Recuperación de contraseña
│   │   └── pagos.controller.js   # Flujo Wompi + webhook
│   └── routes/
│       ├── auth.routes.js
│       ├── clientes.routes.js
│       ├── planes.routes.js
│       ├── clases.routes.js
│       ├── entrenadores.routes.js
│       ├── pagos.routes.js
│       ├── pse.routes.js
│       └── admin.routes.js
│
└── frontend/
    ├── index.html          # Landing page principal
    ├── planes.html         # Planes y precios
    ├── clases.html         # Horario y reserva de clases
    ├── entrenadores.html   # Perfiles de entrenadores
    ├── login.html          # Inicio de sesión
    ├── registro.html       # Registro multi-paso
    ├── checkout.html       # Pasarela de pagos
    ├── pago-resultado.html # Confirmación/resultado del pago
    ├── dashboard.html      # Portal del cliente
    ├── admin.html          # Panel administrativo
    ├── recuperar.html      # Recuperación de contraseña
    ├── 404.html            # Página de error
    ├── css/
    │   └── styles.css      # Estilos globales
    └── js/
        ├── api.js          # Cliente HTTP centralizado
        └── ui.js           # Utilidades de UI (navbar, toast, etc.)
```

---

## ⚡ Inicio Rápido

### 1. Base de Datos — SQL Server

```sql
-- Ejecutar en orden en SQL Server Management Studio (SSMS):
-- 1) database/01_schema.sql
-- 2) database/02_stored_procedures.sql
-- 3) database/03_triggers_views_seed.sql
```

### 2. Backend — Node.js

```bash
cd backend

# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales reales

# Iniciar en desarrollo
npm run dev

# Iniciar en producción
npm start
```

### 3. Frontend

```bash
# Opción A: Live Server (VS Code)
# Instala la extensión Live Server y abre index.html

# Opción B: Servidor estático simple
npx serve frontend -p 5500

# Opción C: Python
cd frontend && python3 -m http.server 5500
```

---

## 🔧 Variables de Entorno (.env)

```env
# Servidor
PORT=3000
NODE_ENV=development

# SQL Server
DB_SERVER=localhost
DB_PORT=1433
DB_NAME=GimnasioDB
DB_USER=sa
DB_PASSWORD=TuPassword123!

# JWT
JWT_SECRET=cambiar_en_produccion_min_32_chars
JWT_EXPIRES_IN=24h

# Wompi (pasarela de pagos)
WOMPI_PUBLIC_KEY=pub_test_xxxxxxxxxxxx
WOMPI_PRIVATE_KEY=prv_test_xxxxxxxxxxxx
WOMPI_EVENTS_SECRET=events_secret_test
WOMPI_BASE_URL=https://sandbox.wompi.co/v1

# Email (SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=tucorreo@gmail.com
SMTP_PASS=app_password_gmail

# URLs
APP_URL=http://localhost:3000
FRONTEND_URL=http://localhost:5500
```

---

## 💳 Pasarela de Pagos — Wompi

### Métodos soportados

| Método               | Descripción                           | Comisión aprox. |
|----------------------|---------------------------------------|-----------------|
| BANCOLOMBIA_TRANSFER | Transferencia directa Bancolombia     | 1.5%            |
| PSE                  | Débito desde cualquier banco CO       | COP $3.500 fijo |
| NEQUI                | Notificación push a la app Nequi      | 1.2%            |

### Configurar Wompi

1. Crear cuenta en [wompi.co](https://wompi.co)
2. Obtener llaves de prueba en el dashboard
3. Configurar el webhook en Wompi: `POST https://tudominio.co/api/pagos/webhook`
4. Copiar el `WOMPI_EVENTS_SECRET` del panel de Wompi

### Flujo de pago

```
Cliente elige plan
    ↓
POST /api/pagos/iniciar
    ↓
API crea registro PENDIENTE en SQL Server
    ↓
Wompi procesa el pago
    ↓
Wompi llama POST /api/pagos/webhook (firma HMAC)
    ↓
API verifica firma → actualiza estado en BD
    ↓
Email de confirmación al cliente
```

---

## 🗄️ Base de Datos — SQL Server

### Tablas principales

| Tabla           | Descripción                                |
|-----------------|--------------------------------------------|
| Clientes        | Usuarios del sistema (clientes y admins)   |
| Roles           | cliente, entrenador, admin, superadmin     |
| Planes          | Membresías disponibles con precios         |
| Membresias      | Relación cliente ↔ plan con fechas         |
| Pagos           | Transacciones con estado de pasarela       |
| Clases          | Clases grupales con horario semanal        |
| Reservas        | Reserva de cupos en clases                 |
| Entrenadores    | Perfiles de entrenadores                   |
| Asistencia      | Registro de entrada/salida al gym          |
| Logs_Auditoria  | Historial de cambios (triggers automáticos)|
| Configuracion   | Parámetros del sistema (clave-valor)       |

### Stored Procedures

| SP                    | Descripción                                |
|-----------------------|--------------------------------------------|
| sp_RegistrarCliente   | Crea usuario con validación de duplicados  |
| sp_IniciarPago        | Crea membresía + pago PENDIENTE en TX      |
| sp_ConfirmarPago      | Actualiza estado desde webhook (idempotente)|
| sp_ReservarClase      | Reserva con validación de cupos y membresía|
| sp_GetKPIs            | Métricas del dashboard admin               |

---

## 🔐 Seguridad

- ✅ **JWT** con expiración 24h + Refresh Token 7 días
- ✅ **Bcrypt** con 12 salt rounds para contraseñas
- ✅ **HMAC-SHA256** para verificar webhooks de Wompi
- ✅ **Rate limiting**: 100 req/15min general, 10 req/15min en login
- ✅ **Helmet.js** para cabeceras de seguridad HTTP
- ✅ **Parameterized queries** — sin SQL Injection
- ✅ **Joi** para validación y sanitización de inputs
- ✅ **CORS** restringido al dominio del frontend
- ✅ **Triggers de auditoría** en SQL Server para cambios críticos
- ✅ **Ley 1581** — Política de privacidad y tratamiento de datos

---

## 📊 API Endpoints

### Auth
```
POST /api/auth/register        Crear cuenta
POST /api/auth/login           Iniciar sesión → JWT
POST /api/auth/logout          Invalidar token
GET  /api/auth/verify-email/:token
POST /api/auth/forgot-password
POST /api/auth/reset-password
```

### Público
```
GET  /api/planes               Planes disponibles
GET  /api/clases               Horario de clases
GET  /api/clases/:id/cupos     Cupos disponibles por fecha
GET  /api/entrenadores         Lista de entrenadores
GET  /api/pse/bancos           Bancos disponibles PSE
```

### Autenticado (JWT requerido)
```
GET  /api/clientes/perfil
PUT  /api/clientes/perfil
GET  /api/clientes/mis-clases
GET  /api/clientes/asistencia
POST /api/clases/:id/reservar
DEL  /api/clases/reservas/:id
POST /api/pagos/iniciar
GET  /api/pagos/estado/:ref
GET  /api/pagos/historial
```

### Admin (rol admin/superadmin)
```
GET  /api/admin/kpis
GET  /api/admin/ingresos-mensuales
GET  /api/admin/membresias-por-vencer
GET  /api/admin/pagos
GET  /api/admin/exportar-csv?tipo=clientes|pagos
GET  /api/clientes
PATCH /api/admin/clientes/:id/toggle
```

### Webhook (llamado por Wompi)
```
POST /api/pagos/webhook        Sin autenticación JWT (verifica HMAC)
```

---

## 🚀 Despliegue en Producción

### Servidor (ej. Ubuntu 22.04)
```bash
# Instalar Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Instalar PM2
npm install -g pm2

# Iniciar con PM2
cd backend
pm2 start server.js --name "fitpro-gym" --env production
pm2 save
pm2 startup
```

### Nginx (reverse proxy)
```nginx
server {
    listen 80;
    server_name tudominio.co;

    # Frontend estático
    location / {
        root /var/www/fitpro/frontend;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # API backend
    location /api/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### SSL con Let's Encrypt
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d tudominio.co
```

---

## 🔑 Credenciales por defecto (desarrollo)

| Usuario | Email               | Contraseña  | Rol   |
|---------|---------------------|-------------|-------|
| Admin   | admin@fitprogym.co  | Admin2024!  | admin |

> ⚠️ Cambiar SIEMPRE en producción. El hash en seed es de ejemplo.

---

## 📦 Dependencias Backend

```json
express           Framework web
mssql             Driver SQL Server para Node.js
bcryptjs          Hash de contraseñas
jsonwebtoken      Autenticación JWT
dotenv            Variables de entorno
nodemailer        Envío de emails
multer            Subida de archivos
joi               Validación de datos
helmet            Cabeceras de seguridad HTTP
cors              Control de acceso por origen
express-rate-limit Límite de solicitudes por IP
uuid              Generación de IDs únicos
morgan            Logger de solicitudes HTTP
```

---

## 🌐 Frontend — Páginas

| Página              | Ruta                | Descripción                        |
|---------------------|---------------------|------------------------------------|
| Landing Page        | index.html          | Captación, hero, testimonios       |
| Planes y Precios    | planes.html         | Membresías con toggle mensual/anual|
| Clases y Horarios   | clases.html         | Calendario + reserva online        |
| Entrenadores        | entrenadores.html   | Perfiles del equipo                |
| Login               | login.html          | Inicio de sesión                   |
| Registro            | registro.html       | Formulario multi-paso + plan       |
| Checkout            | checkout.html       | Pago con Bancolombia/PSE/Nequi    |
| Resultado pago      | pago-resultado.html | Confirmación o error del pago      |
| Dashboard cliente   | dashboard.html      | Portal privado del miembro         |
| Panel Admin         | admin.html          | KPIs, clientes, pagos, reportes    |
| Recuperar contraseña| recuperar.html      | Flujo de reset por email           |
| 404                 | 404.html            | Página de error                    |

---

## 📄 Licencia

MIT — Uso libre para proyectos educativos y comerciales.

---

*Desarrollado con ❤️ para gimnasios colombianos.*

# 🏪 ComercioPro v2.0 — Sistema POS, Fiados, Cashea, Proveedores e Inventario en la Nube

<div align="center">
  <img src="logo.png" alt="ComercioPro Logo" width="120" style="border-radius: 24px; box-shadow: 0 10px 25px rgba(0,0,0,0.15); margin-bottom: 12px;" />
  <br />

  [![Version](https://img.shields.io/badge/Version-2.0.0-F59E0B?style=for-the-badge)](https://comerciopro-app.web.app)
  [![React 18](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
  [![Firebase](https://img.shields.io/badge/Firebase-10.13-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
  [![PWA](https://img.shields.io/badge/PWA-Offline--First-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

  <p align="center">
    <strong>SaaS de Punto de Venta (POS), Fiados y Cashea en USD, Proveedores y Compras, Inventario Multirubro y Reportes PDF/CSV.</strong>
    <br />
    Diseñado para negocios de mostrador multirubro en Latinoamérica: abastos, tiendas, ferreterías, repuestos, papelerías, ropa, cosméticos y servicios.
  </p>

  <p align="center">
    🌐 <strong>Aplicación en Producción:</strong> <a href="https://comerciopro-app.web.app" target="_blank"><strong>comerciopro-app.web.app</strong></a>
  </p>
</div>

---

## 🎯 ¿Qué es ComercioPro?

En economías bimonetarias (como Venezuela), los comerciantes enfrentan desafíos diarios que los sistemas tradicionales no resuelven:
1. **Cobros Mixtos Multimoneda:** Un cliente combina Efectivo `$`, Efectivo `Bs`, Pago Móvil, Punto de Venta, **BioPago**, **Cashea** o **Fiado** en un mismo ticket.
2. **Devaluación de Deudas:** Las cuentas por cobrar se fijan estrictamente en **USD** y se calculan en bolívares a la tasa del día.
3. **Cierre de Caja y Auditoría:** Arqueo claro por canal, con detalle de qué tickets, productos, abonos y gastos movieron cada método.
4. **Dependencia del Internet:** Persistencia offline-first con IndexedDB + caché local para seguir vendiendo sin conexión.
5. **Cero Hardware Costoso:** Funciona en teléfono, tablet o PC (PWA + Android TWA), con lector de código de barras, impresión térmica y comprobantes por WhatsApp/PDF.

---

## ✨ Novedades destacadas en ComercioPro v2.0

* **📄 Reportes PDF reales (Diario, Semanal y Mensual):** Generación bajo demanda con `jsPDF` + `jspdf-autotable` (descarga directa en PC y menú nativo **Web Share API** en móvil). El **Cierre Diario** incluye el detalle completo de productos, gastos, mermas, fiados/Cashea y tickets; el **Semanal y Mensual** están estructurados en texto seleccionable listos para subir y analizar en **IA** (ChatGPT, Gemini, Claude), incluyendo alertas de stock bajo e inventario en el mensual.
* **📊 Exportación CSV / Excel (BOM UTF-8):** Botón `CSV` en **Inventario** y en reportes **Diario, Semanal y Mensual** compatible con Excel, Google Sheets y análisis de datos.
* **➕ Artículo Libre en Ticket de Compra (`+ Libre`):** Agrega productos temporales, combos o servicios fuera de inventario **dentro del mismo ticket** que artículos del inventario, sin descontar stock y con campo de costo opcional para calcular ganancia real.
* **🧬 BioPago (BDV) integrado end-to-end:** Disponible en caja, abonos de fiados, gastos de caja, arqueos diario/semanal/mensual, ticket impreso, WhatsApp y PDF.
* **🛍️ Cashea unificado con Fiados:** Selector **`Fiado | Cashea`** dentro de un mismo método compacto en caja, etiqueta amarilla **`CASHEA`**, clientes Cashea ordenados de primero en la lista y banner superior con desglose separado entre **Total Deuda en la Calle**, **Cashea** y **Fiados Normales**.
* **⚡ Ventana de Cobro Compacta (`CheckoutModal`):** 2 columnas en PC / 1 columna compacta en móvil, sin duplicar botones, con botón inteligente **`Todo` / `Resto`** en cada canal para pagos mixtos en segundos.
* **🚚 Módulo de Proveedores y Compras:** Directorio de proveedores con botón directo de WhatsApp, registro de facturas (**por unidad o bulto**) que **actualizan stock y costo automáticamente**, alerta de margen bajo (`< 15%`) con ajuste rápido de PVP, compras a crédito con fechas límite (`Vencida` / `Por vencer`), abonos parciales y checkbox opcional para descontar de la gaveta del día sin duplicar costos contables.
* **📅 Selector de Fecha en Cierre Diario:** El dueño puede consultar cierres de días pasados (`‹`, calendario, `›`, `Ayer`, `Volver a Hoy`) y descargar su PDF con la fecha exacta.
* **🔍 Desplegables con productos por método de pago:** En el Arqueo Diario, al tocar cualquier método (`Efectivo $`, `Efectivo Bs`, `Pago Móvil`, `Punto`, `BioPago`, `Fiados`) se despliegan los tickets con sus productos, pagos mixtos, abonos y gastos.
* **📒 Fiados sin límite y con detalle de ticket:** Eliminado el tope rígido de crédito en fiados; cada cargo vinculado en el historial despliega el detalle completo del ticket y cada abono muestra sus métodos de pago.
* **🔒 Seguridad, privacidad de cajero y rendimiento:**
  * Reglas `firestore.rules` endurecidas (alta siempre en `pendiente`, protección de `status`/`trialEndsAt`/`ownerEmail`, y borrado restringido solo a dueño/superadmin).
  * El rol **Cajero** ya no ve costos, ganancia bruta/neta ni margen % en la pantalla de cierre, ni en PDF, WhatsApp o CSV.
  * Numeración de tickets correlativa segura y eliminación de resubida automática de `localStorage` para evitar datos fantasma.
  * `React.lazy` + `<Suspense>` en vistas secundarias (bundle inicial más ligero) y datos precargados neutros multirubro.
  * Detalle de temporada automático (`SeasonalBadge`: gorrito de Santa y saludo de Navidad/Año Nuevo del 1 dic al 2 ene, se desactiva solo).

---

## 🚀 Módulos del Sistema

### 1. Punto de Venta (Caja Rápida)
* Buscador predictivo por nombre o código de barras (lector USB).
* **Cobro Rápido** independiente y botón **`+ Libre`** dentro del **Ticket de Compra** para mezclar artículos fuera de inventario con productos del catálogo.
* **Cobro Mixto Compacto:** Efectivo `$`, Efectivo `Bs`, Pago Móvil, Punto de Venta, **BioPago**, **Fiado** y **Cashea**, con atajo inteligente **`Todo` / `Resto`**.
* Ajuste de precios al vuelo, vueltos en físico o como **Saldo a Favor**, **Impresión Térmica** y envío por **WhatsApp**.

### 2. Inventario & Precios
* Doble anclaje (`USD` o `VES` fijo), soporte de decimales (`kg`, `litro`, etc.), despiece de bultos, descuentos opcionales y control de mermas/consumo propio.
* Barra de búsqueda a ancho completo arriba de las categorías, orden por menor/mayor stock y exportación **`CSV`**.
* Acceso rápido a **Proveedores** en móvil desde la cabecera de Inventario.

### 3. Proveedores y Compras *(solo Dueño)*
* En PC en el menú lateral (`Proveedores` con badge `Nuevo` o contador de facturas vencidas); en móvil dentro de Inventario.
* Registro de facturas por unidad o bulto con actualización automática de stock y `costUSD`, alerta de margen bajo, fechas límite de pago, abonos parciales, directorio con WhatsApp y gasto de caja **opcional**.

### 4. Clientes, Fiados y Cashea
* Deudas congeladas en **USD** sin límite rígido, con etiqueta amarilla **`CASHEA`** y ordenamiento prioritario.
* Resumen superior desglosado: **Total Deuda en la Calle**, **Cashea** y **Fiados Normales**.
* Historial inmutable con **detalle desplegable de cada ticket** fiado y métodos de pago en cada abono.

### 5. Informes, Cierre Diario y Exportación
* **Cierre Diario** con selector de fecha histórica (solo dueño), arqueo por canal con desplegables de tickets y productos, y anulación/corrección de tickets (`Corregir en Caja`).
* **Reportes PDF reales** (Diario detallado, Semanal y Mensual optimizados para análisis con IA) y **CSV/Excel** en las 3 pestañas, más envío rápido por WhatsApp.

### 6. Gestión de Cajeros y Roles
* Acceso con Google Auth; el dueño autoriza/revoca cajeros por correo Gmail.
* El cajero accede únicamente a **Caja**, **Clientes & Fiados** y **Cierre del Día** (sin ver costos, ganancias, márgenes, histórico de días anteriores, inventario ni proveedores).

### 7. Arquitectura Offline-First (PWA + Android TWA)
* IndexedDB multi-pestaña + caché local + precache Workbox (incluyendo módulos PDF y CSV bajo demanda).
* Instalable en Windows, Mac, Linux, Android e iOS.

---

## 🛠️ Stack Tecnológico

| Capa | Herramienta | Utilidad |
|---|---|---|
| **Frontend** | [React 18](https://react.dev/) + [Vite 5](https://vitejs.dev/) | SPA reactiva con code-splitting (`React.lazy`) |
| **Lenguaje** | [TypeScript 5.6](https://www.typescriptlang.org/) | Tipado estático para proteger cálculos y flujos |
| **Estilizado** | [Tailwind CSS 3.4](https://tailwindcss.com/) | Interfaz adaptable a PC, tablet y teléfono |
| **Iconos** | [Lucide React](https://lucide.dev/) | Iconografía consistente y ligera |
| **Reportes PDF / CSV** | [jsPDF](https://github.com/parallax/jsPDF) + [jspdf-autotable](https://github.com/simonbengtsson/jsPDF-AutoTable) | PDFs descargables/compartibles (lazy) y CSV con BOM UTF-8 |
| **PWA & Offline** | [Vite Plugin PWA](https://vite-pwa-org.netlify.app/) + Workbox | Service Worker, instalación nativa y soporte offline |
| **Backend & Cloud** | [Firebase 10](https://firebase.google.com/) | Auth, Cloud Firestore (offline cache), Hosting CDN y Security Rules |
| **Moneda & Tasas** | [DolarAPI](https://dolarapi.com/) | Tasas BCV, Euro y USDT con override manual |

---

## 📂 Estructura del Código

```text
ComercioPro/
├── firestore.rules               # Reglas multitenant y permisos estrictos por rol
├── firestore.indexes.json        # Índices compuestos de Firestore
├── public/                       # Manifiesto PWA, iconos y assets públicos
├── src/
│   ├── components/
│   │   ├── about/                # Modal Acerca de ComercioPro (v2.0)
│   │   ├── auth/                 # Login por Google, Registro y Modo Demo
│   │   ├── common/               # Header, Sidebar, BottomNav, SeasonalBadge y modales
│   │   ├── customers/            # Directorio de fiados/Cashea, abonos e historial con tickets
│   │   ├── expenses/             # Salidas de caja y gastos operativos por canal
│   │   ├── inventory/            # Catálogo, bultos, mermas, búsqueda superior y CSV
│   │   ├── pos/                  # POS, CheckoutModal compacto, QuickSale y CustomItemModal
│   │   ├── reports/              # Cierre con selector de fecha, desplegables, PDF/CSV/WhatsApp
│   │   ├── settings/             # Configuración del negocio y gestión de cajeros
│   │   ├── superadmin/           # Panel de control del sistema
│   │   └── suppliers/            # Proveedores, compras por unidad/bulto y cuentas por pagar
│   ├── context/
│   │   ├── AuthContext.tsx       # Autenticación, tenants y roles (Dueño/Cajero)
│   │   ├── CartContext.tsx       # Gestión de carrito y corrección de tickets
│   │   ├── CurrencyContext.tsx   # Tasa de cambio BCV y modo override manual
│   │   ├── CustomersContext.tsx  # Ledger de fiados/Cashea sin límite rígido
│   │   ├── ExpensesContext.tsx   # Gastos operativos por método (incluye BioPago)
│   │   ├── InventoryContext.tsx  # Stock, bultos, costos y doble anclaje
│   │   ├── ReportsContext.tsx    # Ventas, numeración correlativa y arqueos reactivos
│   │   └── SuppliersContext.tsx  # Proveedores, compras, abonos parciales y actualización de stock
│   ├── services/
│   │   ├── csvExport.ts          # Exportación CSV/Excel (BOM UTF-8)
│   │   ├── dailyClosingPdf.ts    # Generador PDF detallado del Cierre Diario
│   │   ├── dolarApi.ts           # Consulta de tasas de cambio
│   │   ├── firebase.ts           # Inicialización Firebase Auth + Firestore IndexedDB
│   │   ├── localDatabase.ts      # Caché local y datos de ejemplo multirubro
│   │   ├── periodReportPdf.ts    # Generador PDF Semanal y Mensual (listo para IA)
│   │   ├── ticketPrinter.ts      # Impresión térmica de tickets
│   │   └── whatsapp.ts           # Recibos y reportes formateados para WhatsApp
│   ├── types/                    # Definiciones de TypeScript e interfaces
│   ├── App.tsx                   # Enrutamiento principal con React.lazy y roles
│   └── main.tsx                  # Entrada de la app y registro del Service Worker
└── vite.config.ts                # Configuración de empaquetado y PWA
```

---

## 💻 Puesta en Marcha y Desarrollo Local

1. **Clonar el proyecto:**
   ```bash
   git clone https://github.com/omanvasquez/ComercioPro.git
   cd ComercioPro
   ```

2. **Configurar variables de entorno:**
   Copia `.env.example` a `.env` y completa tus credenciales de Firebase Web.

3. **Instalar dependencias:**
   ```bash
   npm install
   ```

4. **Iniciar en modo desarrollo:**
   ```bash
   npm run dev
   ```

5. **Compilar para producción:**
   ```bash
   npm run build
   ```

6. **Desplegar a Firebase:**
   ```bash
   firebase deploy --only hosting
   firebase deploy --only firestore:rules
   ```

---

## 👨‍💻 Autor y Contacto

<div align="center">
  <h3><strong>Oman Vásquez</strong></h3>
  <p><em>Desarrollador de Software & Creador de Soluciones Digitales</em></p>
  <p>Especializado en arquitecturas web modernas, aplicaciones SaaS y herramientas que impulsan el comercio latinoamericano.</p>

  <p>
    <a href="https://oman-vasquez.web.app" target="_blank"><img src="https://img.shields.io/badge/Sitio_Web-oman--vasquez.web.app-4F46E5?style=for-the-badge&logo=google-chrome&logoColor=white" /></a>
    <a href="https://wa.me/584124169949" target="_blank"><img src="https://img.shields.io/badge/WhatsApp-+58_412--4169949-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" /></a>
    <a href="https://github.com/omanvasquez" target="_blank"><img src="https://img.shields.io/badge/GitHub-omanvasquez-181717?style=for-the-badge&logo=github&logoColor=white" /></a>
    <a href="https://www.linkedin.com/in/omanvasquez/" target="_blank"><img src="https://img.shields.io/badge/LinkedIn-omanvasquez-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" /></a>
    <a href="https://omanvasquez.substack.com/" target="_blank"><img src="https://img.shields.io/badge/Substack-Mi_Blog-FF6719?style=for-the-badge&logo=substack&logoColor=white" /></a>
    <a href="https://x.com/omanvasquez_" target="_blank"><img src="https://img.shields.io/badge/X-@omanvasquez__-000000?style=for-the-badge&logo=x&logoColor=white" /></a>
    <a href="https://www.instagram.com/omanvasquez_/" target="_blank"><img src="https://img.shields.io/badge/Instagram-@omanvasquez__-E4405F?style=for-the-badge&logo=instagram&logoColor=white" /></a>
  </p>
</div>

---

## 📄 Licencia

Este proyecto está bajo la Licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más información.

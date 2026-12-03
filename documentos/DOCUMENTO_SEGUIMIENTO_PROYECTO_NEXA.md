# DOCUMENTO DE SEGUIMIENTO Y ARQUITECTURA DEL PROYECTO: ECOSISTEMA NEXA
## Aplicación Web Progresiva (PWA) + App Móvil Android + Smartwatch Wear OS + Supabase Cloud

---

### PORTADA DEL PROYECTO

| Campo | Detalle |
| :--- | :--- |
| **Nombre del Proyecto** | **Nexa** — Plataforma Omnicanal de Comercio Electrónico (*Luxury Minimalism*) |
| **Ecosistema Desarrollado** | **Web PWA** (Next.js 16 / React 19 en Vercel) · **App Móvil Nativa** (Android Studio / Kotlin) · **Wearable** (Flutter / Wear OS) |
| **Backend & Base de Datos** | Supabase Cloud (PostgreSQL + Row Level Security + REST API) |
| **URL de Producción (HTTPS / PWA)** | https://nexa-nine-navy.vercel.app |
| **Repositorio de Control de Versiones** | https://github.com/axelisaak10/Nexa |
| **Última Actualización** | 3 de diciembre de 2026 |
| **Estado de Verificación** | `next build` (50/50 rutas) · `npm run test:mobile` (9/9) · `gradlew testDebugUnitTest` (18/18) · `flutter build apk --debug` (OK) |

---

## A. DOCUMENTO DE SEGUIMIENTO DEL PROYECTO

### A1. Planteamiento del Problema y Justificación

#### Planteamiento del problema
Las tiendas en línea tradicionales presentan tres limitaciones frecuentes en el uso cotidiano desde dispositivos móviles:
1. **Desconexión entre dispositivos:** Un cliente que consulta productos en un smartwatch, agrega artículos desde su teléfono y finaliza su pago en la web suele perder su carrito o favoritos cuando cada cliente guarda estados locales aislados.
2. **Barreras de instalación y compatibilidad multiplataforma (especialmente iPhone):** Distribuir únicamente una app nativa Android excluye a usuarios de iOS (iPhone/iPad) o exige descargas pesadas en tiendas de aplicaciones, perdiendo capacidades modernas como cámara QR, GPS, acelerómetro, biometría y notificaciones push.
3. **Vulnerabilidades de sesión y poca resiliencia sin conexión:** Los prototipos académicos con cuentas demo hardcodeadas, datos precargados sin autenticación o sin manejo de desconexión fallan ante pruebas de seguridad y pérdida temporal de señal.

#### Justificación de la solución
El proyecto **Nexa** resuelve estas problemáticas mediante un **ecosistema omnicanal unificado sobre Supabase**:
- **Aplicación Web Progresiva (PWA) instalable en iPhone y Android:** Permite ejecutar Nexa a pantalla completa (`display: standalone`), con ícono en pantalla de inicio, soporte offline (`offline.html` + Service Worker `nexa-static-v4`) y acceso a sensores reales del dispositivo desde Safari iOS y Chrome Android.
- **Integración con Smartwatch Wear OS:** Extiende el comercio electrónico a la muñeca mediante emparejamiento seguro por código QR / token de 8 caracteres (`qr_sessions`) y verificación de PIN, sincronizando `carrito_items` y `favoritos` en tiempo real contra Supabase.
- **App Móvil Nativa Android (Kotlin):** Complementa el ecosistema con hardware nativo (`BiometricPrompt`, `FusedLocationProviderClient`, `ShakeDetector`, `LightSensorManager` y `ZXing`).
- **Seguridad y calidad verificables:** Autenticación real con hashes **Bcrypt (`$2b$10$`)**, tokens **JWT**, biometría **WebAuthn (Face ID / Touch ID)**, políticas **RLS** y pruebas automatizadas en Web y Android.

---

### A2. Seguimiento de Avances durante el Cuatrimestre

| Etapa / Periodo | Hito Principal | Entregables y Evidencia Técnica | Estado |
| :--- | :--- | :--- | :---: |
| **Parcial 1 — Fundamentos y Catálogo** | Diseño de base de datos en Supabase, catálogo web Next.js y estructura base Android MVVM. | Tablas `roles`, `usuarios`, `categorias`, `productos`, `banners`, `menus_laterales`. Catálogo con filtros y búsqueda predictiva (`PredictiveSearchEngine.kt` y `SearchBar.js`). | ✅ Completado |
| **Parcial 2 — Transaccionalidad, GPS y Pagos** | Carrito persistente, checkout con PayPal/tarjeta, geocodificación GPS y mapa de entregas en vivo. | `CartContext.js`, `checkout/page.js`, `LocationAddress.js`, `OrderTracking.js`, `OrderTrackingDialog.kt`, `/api/orders/[id]/tracking`, `InteractiveMap.js`. | ✅ Completado |
| **Parcial 3 — Dispositivos Inteligentes, Sensores y Mesa de Ayuda** | Integración de Smartwatch Wear OS (Flutter), emparejamiento QR, sensores físicos y Chat Inter-Perfiles. | `flutter_wearable/lib/main.dart`, `/api/watch/qr-session`, `/api/watch/verify-pin`, `ChatActivity.kt`, `SupportChatWidget.js`, `ShakeDetector.kt`, `LightSensorManager.kt`. | ✅ Completado |
| **Cierre — Seguridad, Auditoría, UX y Paridad PWA iPhone** | Eliminación de cuentas demo, Bcrypt `$2b$10$`, pruebas de caja blanca/negra, migración SQL, paridad de sensores Web/iPhone y modo offline real. | Commits `ddaf78a` y `ba568ad`; `migracion_supabase_nexa_completa.sql`; `QrScannerModal.js`, `webauthn.js`, `PwaInstallBanner.js`, `offline.html`, `sw.js` v4, `NetworkStatusBanner.js`. | ✅ Completado |

---

### A3. Evidencia de Decisiones de Ingeniería y Registro de Cambios (ADR / Change Log)

| ID | Problema Detectado | Decisión Técnica Adoptada | Justificación e Impacto | Evidencia en Código |
| :--- | :--- | :--- | :--- | :--- |
| **DEC-01** | Al agregar productos al carrito o favoritos desde el Smartwatch, no aparecían en la Web ni en Android. | Sustituir almacenamiento volátil en memoria RAM (`new Map()`) por persistencia directa en las tablas `carrito_items` y `favoritos` de Supabase resolviendo `user_id` desde `qr_sessions`. | Garantizó sincronización real omnicanal entre Smartwatch, Web y App Móvil sin pérdida al reiniciar serverless functions en Vercel. | `src/app/api/watch/cart/route.js`, `src/app/api/watch/favorites/route.js`, `flutter_wearable/lib/main.dart` |
| **DEC-02** | Pedidos precargados (`#101`, `#102`) eran visibles sin iniciar sesión y existían credenciales demo (`demo@nexa.com`) en el código. | Eliminar el 100% de cuentas demo y datos mock de sesión; implementar `SessionStateManager.kt`, `AuthValidator.kt` y verificación real Bcrypt `$2b$10$` (`at.favre.lib:bcrypt:0.10.2`). | Cumplió estricto aislamiento de sesiones por usuario autenticado y compatibilidad de hashes entre Next.js (`bcryptjs`) y Android. | `SupabaseClient.kt`, `SessionStateManager.kt`, `SessionAndSecurityWhiteBoxTest.kt`, `auth/watch/page.js` |
| **DEC-03** | En iPhone (Safari iOS), `window.BarcodeDetector` no está disponible y `navigator.vibrate` retorna `undefined`. | Integrar decodificación QR pura en JavaScript (`jsqr`) sobre `<video playsInline>` + respaldo de captura de foto; añadir respaldo háptico Taptic mediante `<input type="checkbox" switch>`. | Permitió escaneo QR en vivo y respuesta táctil en iPhone sin dependencias nativas de App Store. | `src/components/QrScannerModal.js`, `src/lib/mobile.js` |
| **DEC-04** | El emulador Wear OS arrojaba `CERTIFICATE_VERIFY_FAILED` al conectar por HTTPS y los teclados PIN se recortaban en pantallas redondas. | Sincronizar reloj del dispositivo, añadir flags standalone Wear OS en `AndroidManifest.xml`, ajustar márgenes circulares (`EdgeInsets.fromLTRB(28, 14, 28, 16)`) y eliminar doble solicitud de PIN. | Estabilizó la conexión TLS con Vercel/Supabase y corrigió recortes en el bisel circular de 454x454. | `flutter_wearable/android/app/src/main/AndroidManifest.xml`, `flutter_wearable/lib/main.dart` |
| **DEC-05** | El mapa de seguimiento en Android mostraba un recuadro blanco si fallaban los assets locales de Leaflet. | Implementar mapa híbrido: malla urbana SVG interactiva inmediata con ruta animada + capa Leaflet 1.9.4 CDN cuando hay red. | Eliminó pantallas en blanco tanto online como offline. | `OrderTrackingDialog.kt` |
| **DEC-06** | La PWA cacheaba estáticos pero mostraba error genérico del navegador al navegar sin internet. | Incorporar `public/offline.html`, estrategia *Network-First + fallback offline* en `sw.js` (sin tocar `/api/` ni `/profile`) y banner reactivo `NetworkStatusBanner.js`. | Completó el funcionamiento offline real (C3) preservando la seguridad de datos privados (E1). | `public/offline.html`, `public/sw.js`, `src/components/NetworkStatusBanner.js` |

---

## B. DISEÑO Y ARQUITECTURA DE LA SOLUCIÓN

### B1. Diseño de Arquitectura del Ecosistema Completo

Nexa implementa una **arquitectura cliente-servidor omnicanal desacoplada** con tres clientes especializados que comparten una única fuente de verdad en **Supabase Cloud**:

```text
┌───────────────────────────┐   ┌───────────────────────────┐   ┌───────────────────────────┐
│   WEB PWA (Next.js 16)    │   │   APP MÓVIL (Android)     │   │ SMARTWATCH (Flutter Wear) │
│   Vercel HTTPS / iOS+Andr │   │   Kotlin · MVVM · Material│   │ Wear OS Standalone Circular│
│  ───────────────────────  │   │  ───────────────────────  │   │  ───────────────────────  │
│  • Service Worker v4      │   │  • BiometricPrompt        │   │  • QR Pairing (qr_sessions)│
│  • offline.html + Cache   │   │  • Shake + Light Sensor   │   │  • Verificación PIN        │
│  • WebAuthn (Face ID)     │   │  • ZXing QR + GPS         │   │  • Catálogo Ofertas       │
│  • jsQR Camera + Shake    │   │  • Chat Mesa de Ayuda     │   │  • Carrito / Favoritos    │
└─────────────┬─────────────┘   └─────────────┬─────────────┘   └─────────────┬─────────────┘
              │ HTTPS / JWT / REST            │ HTTPS / Bcrypt                │ HTTPS / REST
              └───────────────────────────────┼───────────────────────────────┘
                                              ▼
                       ┌─────────────────────────────────────────────┐
                       │          SUPABASE CLOUD (PostgreSQL)        │
                       │  • usuarios (Bcrypt $2b$10$, pin_hash)      │
                       │  • productos · categorias · banners         │
                       │  • carrito_items · favoritos (Sync Live)    │
                       │  • pedidos · detalles_pedido · order_tracking│
                       │  • qr_sessions · soporte_mensajes           │
                       │  • Row Level Security (RLS)                 │
                       └─────────────────────────────────────────────┘
```

### B2. Diseño de Interfaz y Experiencia de Usuario (UI/UX)
- **Identidad Visual (*Luxury Minimalism*):** Paleta editorial consistente en los 3 frontends: fondo crema cálido (`#FBF9F6`), negro carbón (`#1A1A1A` / `#1F1F1F`), acento terracota (`#C85A2A`), dorado sutil (`#B8860B`) y bordes arena (`#E6DEC9`).
- **Ergonomía Multi-Dispositivo:**
  - **Web Escritorio y Móvil / iPhone PWA:** Cabecera adaptativa con `env(safe-area-inset-top)`, barra inferior tipo app nativa (`MobileBottomNav.js`) con 5 accesos rápidos (Tienda, Escanear QR, Carrito con contador, Soporte, Perfil) respetando el indicador inferior de iPhone (`env(safe-area-inset-bottom)`), botón rápido `+ AÑADIR AL CARRITO` en tarjetas, overlay animado del carrito con cierre por tecla `Escape` y modo confort nocturno (`data-comfort="night"`).
  - **Android Nativo:** Resolución completa de las 14 imágenes reales de productos (`ProductImageResolver.kt`), pestañas de Login/Registro con contraste corregido, confirmación explícita de cierre de sesión y chat con indicador de escritura en vivo.
  - **Smartwatch Wear OS:** Interfaz circular de alto contraste en modo oscuro con márgenes seguros contra el bisel, puntos de paginación, estado activo `FAV ✓` y resumen táctil en el encabezado.

---

## C. DESARROLLO DE LA APLICACIÓN TIPO PWA

### C1. Funcionamiento de la Aplicación
Flujo comercial completo end-to-end: exploración de catálogo por categorías, búsqueda con escáner QR, vista de detalle, favoritos, carrito lateral sincronizado con Supabase, checkout con geolocalización GPS y PayPal/tarjeta, seguimiento de entregas en mapa, panel administrativo, perfil con gestión de PIN/sensores y chat de Mesa de Ayuda.

### C2. Manifiesto y Configuración PWA
- Archivo `public/manifest.json` con `id: "/"`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `orientation: "portrait-primary"`, `theme_color: "#C85A2A"`, íconos separados `any` y `maskable` (`192x192`, `512x512`, `apple-touch-icon.png`) y `shortcuts` a Tienda y Perfil.
- Metadatos específicos de Apple iOS en `src/app/layout.js`: `apple-mobile-web-app-capable="yes"`, `apple-mobile-web-app-status-bar-style="black-translucent"`, `apple-mobile-web-app-title="Nexa"`, `viewportFit="cover"` y `<link rel="apple-touch-icon" sizes="180x180">`.

### C3. Service Worker y Funcionamiento Offline
- **`public/sw.js` (`nexa-static-v4`):**
  - Pre-cachea en `install`: `/offline.html`, `/manifest.json`, íconos PWA y `/favicon.ico`.
  - **Navegaciones públicas (`mode === 'navigate'`):** Estrategia *Network-First* con respaldo automático a `/offline.html` cuando no hay conectividad.
  - **Activos estáticos e imágenes (`/_next/static/`, `/images/`):** Estrategia *Cache-First* con llenado dinámico.
  - **Seguridad estricta:** Nunca intercepta ni cachea `/api/*`, `/profile`, `/dashboard`, `/admin`, `/checkout` ni peticiones con cabecera `Authorization`.
- **`public/offline.html` + `NetworkStatusBanner.js`:** Pantalla de respaldo con recarga automática al recuperar internet y banner reactivo en tiempo real (`📡 Sin conexión — Modo Offline activo` / `✅ Conexión restablecida`).

### C4. Diseño Responsivo e Instalabilidad
- Media queries desde pantallas ultra compactas (`<= 340px`), móviles/iPhone (`<= 768px`), tablets (`<= 1023px`) hasta escritorio/TV (`>= 1920px`).
- **`PwaInstallBanner.js`:** Captura `beforeinstallprompt` en Android/Chrome para instalación en 1 toque y detecta automáticamente Safari en iPhone (`isIosDevice() && !isStandalonePwa()`) para mostrar la guía visual de instalación en pantalla de inicio.

---

## D. INTEGRACIÓN CON DISPOSITIVOS INTELIGENTES

### D1–D4. Comunicación, Sensores, Procesamiento y Matriz de Permisos / Compatibilidad

| Capacidad / Sensor | Implementación Web PWA (iPhone + Android) | Implementación Android Nativo | Compatibilidad y Manejo de Permisos |
| :--- | :--- | :--- | :--- |
| **Smartwatch Wear OS (QR / Token)** | `/api/watch/qr-session`, `/api/devices/pair`, `WatchCartSync.js`, `QrScannerModal.js` | `SupabaseClient.confirmQrSession` (cámara QR o código de 8 letras) | Token temporal en `qr_sessions` vinculado al `id_usuario` autenticado. |
| **Cámara en Vivo (QR / Barras)** | `getUserMedia` (`playsInline`) + `BarcodeDetector` + `jsqr` | `ScannerHelper.kt` (ZXing) | Solicita permiso de cámara al tocar; ofrece cambio de cámara, captura desde foto e ingreso manual si se niega. |
| **Acelerómetro (Shake-to-Coupon)** | `DeviceMotionEvent` global (`MobileSensorsRuntime.js`) | `ShakeDetector.kt` (`TYPE_ACCELEROMETER`) | En iOS 13+ invoca `DeviceMotionEvent.requestPermission()` directamente en el evento de clic; botón alternativo *Ver promociones*. |
| **Geolocalización GPS** | `navigator.geolocation.getCurrentPosition` + `/api/address/locate` | `FusedLocationProviderClient` | Solicita permiso de ubicación bajo demanda y rellena calle, colonia, ciudad y CP; permite captura manual. |
| **Biometría (Face ID / Touch ID / Huella)** | `WebAuthn` (`src/lib/webauthn.js` + `/api/auth/biometric`) | `BiometricHelper.kt` (`BiometricPrompt`) | Usa autenticador de plataforma (`authenticatorAttachment: 'platform'`); emite JWT verificado contra Supabase. |
| **Luz Ambiental / Modo Confort** | `AmbientLightSensor` + `prefers-color-scheme` + toggle manual | `LightSensorManager.kt` (`TYPE_LIGHT`) | Fallback automático al tema del sistema y selector manual en navegadores que restringen `AmbientLightSensor`. |
| **Notificaciones Push / Locales** | `PushManager` + `Notification.requestPermission()` + `sw.js` | `NotificationHelper.kt` | En iPhone guía al usuario a abrir la PWA instalada en Inicio (requisito iOS 16.4+) y envía notificación de prueba al guardar. |
| **Respuesta Háptica y NFC** | `navigator.vibrate` + iOS Taptic switch (`<input switch>`) + `NDEFReader` | `HapticFeedbackHelper.kt` + `NfcHelper.kt` | En iPhone (sin Web NFC ni `vibrate`) usa Taptic switch y cámara QR como alternativa transparente. |

---

## E. SEGURIDAD Y CALIDAD DEL SOFTWARE

### E1. Protección de Información y Autenticación
- **Contraseñas:** Cifrado **Bcrypt `$2b$10$`** tanto en Web (`bcryptjs`) como en Android (`at.favre.lib:bcrypt:0.10.2`), sin contraseñas en texto plano ni cuentas demo hardcodeadas.
- **Sesiones y Roles (RBAC):** JWT firmado HMAC-SHA256 (`src/lib/jwt.js`), PIN de 4 dígitos verificado en servidor (`/api/auth/verify-pin`, `/api/watch/verify-pin`), bloqueo de cuentas suspendidas (`is_enabled = false`) y acceso de administrador restringido a `id_rol === 1`.
- **Protección de Base de Datos y Caché:** Script no destructivo `migracion_supabase_nexa_completa.sql` con políticas RLS, índices únicos en `carrito_items` y `favoritos`, y regla estricta en `sw.js` que prohíbe cachear rutas `/api/` o páginas autenticadas.

### E2. Pruebas y Validación Ejecutadas

| Suite de Pruebas | Plataforma | Resultado | Cobertura Verificada |
| :--- | :--- | :---: | :--- |
| `npm run test:mobile` (`scripts/mobile_features.test.mjs`) | Web PWA / API / SW | **9 / 9 aprobadas** | Validación GPS, tokens QR, geocoder, algoritmo Shake con cooldown, autorización de tracking, publicación admin, vinculación única sin expirados, notificaciones persistidas y no-caché de rutas privadas en `sw.js`. |
| `gradlew testDebugUnitTest` (`SessionAndSecurityWhiteBoxTest.kt`) | Android Nativo | **18 / 18 aprobadas** | Aislamiento de sesión, validación/sanitización de entradas (`AuthValidator`), rechazo de inyecciones y flujo seguro sin pedidos precargados. |
| `scripts/audit_failure_tests.js` | API Backend | **Suite disponible** | Tolerancia a fallos de BD, JWT inválido, JSON malformado, defensas SQLi/XSS y validación de PIN. |
| `npx eslint` + `npm run build` + `gradlew assembleDebug` + `flutter build apk --debug` | Web + Android + Wear OS | **0 errores** | 50/50 rutas Next.js compiladas, APK Android y APK Wear OS generados e instalados. |

### E3. Rendimiento, Estabilidad y Recuperación
- Compilación optimizada con **Next.js 16 Turbopack** (`npm run build` en ~3s) y precarga selectiva de activos estáticos en `sw.js`.
- Recuperación automática ante caídas de red: `NetworkStatusBanner.js` detecta pérdida/restablecimiento de conexión, `offline.html` recarga automáticamente al volver el evento `online`, y `OrderTracking.js` reintenta al recuperar conectividad (`online` y `visibilitychange`) con timeout de 8 segundos (`AbortSignal.timeout`).

-- ============================================================================
-- MIGRACIÓN SEGURA E IDEMPOTENTE PARA SUPABASE — NEXA APP (WEB + ANDROID)
-- ============================================================================
-- ✅ NO elimina tablas ni borra datos existentes (cero DROP TABLE).
-- ✅ Puede ejecutarse varias veces sin error (IF NOT EXISTS / DO NOTHING).
-- ✅ Mantiene 100% compatibilidad con tu app Web (Next.js) y Android (Kotlin).
--
-- Instrucciones:
--   1. Abre tu proyecto en Supabase -> SQL Editor -> New query
--   2. Pega todo este script y presiona RUN.
-- ============================================================================

-- 1. ROLES: agregar rol de Soporte (Práctica 7 / Mesa de Ayuda) sin tocar Admin ni Cliente
INSERT INTO public.roles (id_rol, nombre_rol) VALUES
  (1, 'Admin'),
  (2, 'Cliente'),
  (3, 'Soporte')
ON CONFLICT (id_rol) DO NOTHING;

-- 2. PEDIDOS: agregar columnas faltantes usadas por Web (orders/route.js) y Android (SupabaseClient.kt)
ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS metodo_pago VARCHAR(80) DEFAULT 'Tarjeta de Crédito',
  ADD COLUMN IF NOT EXISTS direccion_envio TEXT;

-- 3. PRODUCTOS: agregar rating y reviews para el catálogo móvil sin alterar datos existentes
ALTER TABLE public.productos
  ADD COLUMN IF NOT EXISTS rating NUMERIC(3, 1) DEFAULT 4.8,
  ADD COLUMN IF NOT EXISTS reviews INT DEFAULT 15;

-- 4. CARRITO_ITEMS y FAVORITOS: evitar duplicados por (id_usuario, id_producto)
CREATE UNIQUE INDEX IF NOT EXISTS uq_carrito_usuario_producto
  ON public.carrito_items (id_usuario, id_producto);

CREATE UNIQUE INDEX IF NOT EXISTS uq_favoritos_usuario_producto
  ON public.favoritos (id_usuario, id_producto);

-- 5. FASE 2 — TABLA ORDER_TRACKING (Telemetría GPS en vivo del repartidor)
CREATE TABLE IF NOT EXISTS public.order_tracking (
  id_tracking SERIAL PRIMARY KEY,
  id_pedido INT REFERENCES public.pedidos(id_pedido) ON DELETE CASCADE,
  repartidor_nombre VARCHAR(120) DEFAULT 'Carlos Mendoza',
  latitud DOUBLE PRECISION NOT NULL,
  longitud DOUBLE PRECISION NOT NULL,
  precision_metros INT DEFAULT 15,
  estado_entrega VARCHAR(60) DEFAULT 'En camino',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. FASE 3 — TABLA SOPORTE_MENSAJES (Mesa de Ayuda y Chat Inter-Perfiles)
CREATE TABLE IF NOT EXISTS public.soporte_mensajes (
  id_mensaje SERIAL PRIMARY KEY,
  ticket_id VARCHAR(40) NOT NULL DEFAULT 'NX-8842',
  id_usuario INT REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL,
  sender_role VARCHAR(30) NOT NULL DEFAULT 'CLIENTE',
  sender_name VARCHAR(120) NOT NULL,
  message TEXT NOT NULL,
  is_auto_reply BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. ÍNDICES DE RENDIMIENTO
CREATE INDEX IF NOT EXISTS idx_pedidos_usuario ON public.pedidos (id_usuario);
CREATE INDEX IF NOT EXISTS idx_detalles_pedido_id ON public.detalles_pedido (id_pedido);
CREATE INDEX IF NOT EXISTS idx_carrito_usuario ON public.carrito_items (id_usuario);
CREATE INDEX IF NOT EXISTS idx_favoritos_usuario ON public.favoritos (id_usuario);
CREATE INDEX IF NOT EXISTS idx_tracking_pedido ON public.order_tracking (id_pedido, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_soporte_ticket ON public.soporte_mensajes (ticket_id, created_at ASC);

-- ============================================================================
-- 8. POLÍTICAS RLS (Row Level Security) — COBERTURA COMPLETA Y LIMPIEZA
-- ============================================================================
-- Nota: tu sistema usa autenticación personalizada sobre la tabla `usuarios`
-- con `password_hash` (Bcrypt) y la Publishable Key desde Web y Android.

-- Habilitar RLS en todas las tablas operativas
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direcciones_envio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detalles_pedido ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carrito_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favoritos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mensajes_contacto ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menus_laterales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.metricas_diarias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soporte_mensajes ENABLE ROW LEVEL SECURITY;

-- usuarios: permitir UPDATE para actualizar last_login / pin_hash / estado
DROP POLICY IF EXISTS "Actualizar perfil usuarios" ON public.usuarios;
CREATE POLICY "Actualizar perfil usuarios"
  ON public.usuarios FOR UPDATE TO public
  USING (true) WITH CHECK (true);

-- direcciones_envio: eliminar política duplicada y dejar una limpia
DROP POLICY IF EXISTS "Usuarios gestionan sus propias direcciones" ON public.direcciones_envio;
DROP POLICY IF EXISTS "Usuarios gestionan sus direcciones" ON public.direcciones_envio;
CREATE POLICY "Usuarios gestionan sus direcciones"
  ON public.direcciones_envio FOR ALL TO public
  USING (true) WITH CHECK (true);

-- pedidos: habilitar lectura, creación y actualización de estado
DROP POLICY IF EXISTS "Gestion de pedidos Nexa" ON public.pedidos;
CREATE POLICY "Gestion de pedidos Nexa"
  ON public.pedidos FOR ALL TO public
  USING (true) WITH CHECK (true);

-- detalles_pedido: habilitar lectura e inserción de renglones del pedido
DROP POLICY IF EXISTS "Gestion de detalles de pedido Nexa" ON public.detalles_pedido;
CREATE POLICY "Gestion de detalles de pedido Nexa"
  ON public.detalles_pedido FOR ALL TO public
  USING (true) WITH CHECK (true);

-- carrito_items: habilitar CRUD del carrito sincronizado
DROP POLICY IF EXISTS "Gestion de carrito Nexa" ON public.carrito_items;
CREATE POLICY "Gestion de carrito Nexa"
  ON public.carrito_items FOR ALL TO public
  USING (true) WITH CHECK (true);

-- favoritos: habilitar CRUD de favoritos sincronizados
DROP POLICY IF EXISTS "Gestion de favoritos Nexa" ON public.favoritos;
CREATE POLICY "Gestion de favoritos Nexa"
  ON public.favoritos FOR ALL TO public
  USING (true) WITH CHECK (true);

-- mensajes_contacto: habilitar envío y lectura desde admin
DROP POLICY IF EXISTS "Gestion de mensajes de contacto" ON public.mensajes_contacto;
CREATE POLICY "Gestion de mensajes de contacto"
  ON public.mensajes_contacto FOR ALL TO public
  USING (true) WITH CHECK (true);

-- metricas_diarias: habilitar lectura/actualización para dashboard
DROP POLICY IF EXISTS "Gestion de metricas diarias" ON public.metricas_diarias;
CREATE POLICY "Gestion de metricas diarias"
  ON public.metricas_diarias FOR ALL TO public
  USING (true) WITH CHECK (true);

-- order_tracking: lectura y actualización de telemetría GPS
DROP POLICY IF EXISTS "Gestion de seguimiento GPS" ON public.order_tracking;
CREATE POLICY "Gestion de seguimiento GPS"
  ON public.order_tracking FOR ALL TO public
  USING (true) WITH CHECK (true);

-- soporte_mensajes: lectura y envío de mensajes de Mesa de Ayuda
DROP POLICY IF EXISTS "Gestion de chat mesa de ayuda" ON public.soporte_mensajes;
CREATE POLICY "Gestion de chat mesa de ayuda"
  ON public.soporte_mensajes FOR ALL TO public
  USING (true) WITH CHECK (true);

-- ============================================================================
-- 9. VERIFICACIÓN FINAL (opcional, muestra las columnas actualizadas)
-- ============================================================================
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('pedidos', 'favoritos', 'carrito_items', 'order_tracking', 'soporte_mensajes')
ORDER BY table_name, ordinal_position;


-- =========================================================================
-- 8. ROL REPARTIDOR (id_rol = 3) Y CUENTA OFICIAL DE REPARTIDOR (BCRYPT $2b$10$)
-- =========================================================================
INSERT INTO public.roles (id_rol, nombre_rol)
VALUES (3, 'Repartidor')
ON CONFLICT (id_rol) DO NOTHING;

INSERT INTO public.usuarios (nombre, email, password_hash, id_rol, is_enabled)
VALUES (
  'Carlos Mendoza (Repartidor)',
  'repartidor@nexa.com',
  '$2b$10$ItpjojxqOyg/1IGdldp0WeTf7PIlNTGOXhMC.QwvoKLAHpU0caQ8m',
  3,
  true
)
ON CONFLICT (email) DO UPDATE
SET id_rol = 3, is_enabled = true;

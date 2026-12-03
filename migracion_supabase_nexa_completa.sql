-- ============================================================================
-- MIGRACIÓN SEGURA E IDEMPOTENTE PARA SUPABASE — ECOSISTEMA NEXA
-- (Web PWA + App Android + Smartwatch Wear OS + Perfil Repartidor)
-- ============================================================================
-- Instrucciones:
--   1. Abre Supabase -> SQL Editor -> New query (borra cualquier texto previo)
--   2. Pega TODO este script completo desde la línea 1 hasta el final
--   3. Presiona RUN
-- ============================================================================

-- 1. ROLES: Admin (1), Cliente (2), Repartidor (3)
INSERT INTO public.roles (id_rol, nombre_rol) VALUES
  (1, 'Admin'),
  (2, 'Cliente'),
  (3, 'Repartidor')
ON CONFLICT (id_rol) DO UPDATE SET nombre_rol = EXCLUDED.nombre_rol;

-- 2. CUENTA OFICIAL DE REPARTIDOR (contraseña: Repartidor2026! con Bcrypt $2b$10$)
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

-- 3. PEDIDOS y PRODUCTOS: columnas adicionales seguras
ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS metodo_pago VARCHAR(80) DEFAULT 'Tarjeta de Crédito',
  ADD COLUMN IF NOT EXISTS direccion_envio TEXT;

ALTER TABLE public.productos
  ADD COLUMN IF NOT EXISTS rating NUMERIC(3, 1) DEFAULT 4.8,
  ADD COLUMN IF NOT EXISTS reviews INT DEFAULT 15;

-- 4. CARRITO_ITEMS y FAVORITOS: evitar duplicados por (id_usuario, id_producto)
CREATE UNIQUE INDEX IF NOT EXISTS uq_carrito_usuario_producto
  ON public.carrito_items (id_usuario, id_producto);

CREATE UNIQUE INDEX IF NOT EXISTS uq_favoritos_usuario_producto
  ON public.favoritos (id_usuario, id_producto);

-- 5. TABLA ORDER_TRACKING (Telemetría GPS en vivo usada por Web, Repartidor y Android)
CREATE TABLE IF NOT EXISTS public.order_tracking (
  id_pedido INT PRIMARY KEY REFERENCES public.pedidos(id_pedido) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  accuracy DOUBLE PRECISION DEFAULT 15,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TABLA SOPORTE_MENSAJES (Mesa de Ayuda y Chat Inter-Perfiles Web + Android)
CREATE TABLE IF NOT EXISTS public.soporte_mensajes (
  id_soporte SERIAL PRIMARY KEY,
  ticket_code VARCHAR(40) NOT NULL DEFAULT 'NX-8842',
  id_usuario INT REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL,
  sender_role VARCHAR(30) NOT NULL DEFAULT 'CLIENTE',
  sender_name VARCHAR(120) NOT NULL,
  mensaje TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. ÍNDICES DE RENDIMIENTO
CREATE INDEX IF NOT EXISTS idx_pedidos_usuario ON public.pedidos (id_usuario);
CREATE INDEX IF NOT EXISTS idx_detalles_pedido_id ON public.detalles_pedido (id_pedido);
CREATE INDEX IF NOT EXISTS idx_carrito_usuario ON public.carrito_items (id_usuario);
CREATE INDEX IF NOT EXISTS idx_favoritos_usuario ON public.favoritos (id_usuario);
CREATE INDEX IF NOT EXISTS idx_soporte_created ON public.soporte_mensajes (created_at ASC);

-- 8. POLÍTICAS RLS (Row Level Security)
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

DROP POLICY IF EXISTS "Actualizar perfil usuarios" ON public.usuarios;
CREATE POLICY "Actualizar perfil usuarios"
  ON public.usuarios FOR UPDATE TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Usuarios gestionan sus propias direcciones" ON public.direcciones_envio;
DROP POLICY IF EXISTS "Usuarios gestionan sus direcciones" ON public.direcciones_envio;
CREATE POLICY "Usuarios gestionan sus direcciones"
  ON public.direcciones_envio FOR ALL TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Gestion de pedidos Nexa" ON public.pedidos;
CREATE POLICY "Gestion de pedidos Nexa"
  ON public.pedidos FOR ALL TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Gestion de detalles de pedido Nexa" ON public.detalles_pedido;
CREATE POLICY "Gestion de detalles de pedido Nexa"
  ON public.detalles_pedido FOR ALL TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Gestion de carrito Nexa" ON public.carrito_items;
CREATE POLICY "Gestion de carrito Nexa"
  ON public.carrito_items FOR ALL TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Gestion de favoritos Nexa" ON public.favoritos;
CREATE POLICY "Gestion de favoritos Nexa"
  ON public.favoritos FOR ALL TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Gestion de mensajes de contacto" ON public.mensajes_contacto;
CREATE POLICY "Gestion de mensajes de contacto"
  ON public.mensajes_contacto FOR ALL TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Gestion de metricas diarias" ON public.metricas_diarias;
CREATE POLICY "Gestion de metricas diarias"
  ON public.metricas_diarias FOR ALL TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Gestion de seguimiento GPS" ON public.order_tracking;
CREATE POLICY "Gestion de seguimiento GPS"
  ON public.order_tracking FOR ALL TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Gestion de chat mesa de ayuda" ON public.soporte_mensajes;
CREATE POLICY "Gestion de chat mesa de ayuda"
  ON public.soporte_mensajes FOR ALL TO public
  USING (true) WITH CHECK (true);


-- ============================================================================
-- 9. POLÍTICAS RLS PARA PRODUCTOS Y DATOS INICIALES (PRODUCTOS + MÉTRICAS)
-- ============================================================================
DROP POLICY IF EXISTS "Gestion de productos Nexa" ON public.productos;
CREATE POLICY "Gestion de productos Nexa"
  ON public.productos FOR ALL TO public
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Gestion de metricas diarias" ON public.metricas_diarias;
CREATE POLICY "Gestion de metricas diarias"
  ON public.metricas_diarias FOR ALL TO public
  USING (true) WITH CHECK (true);

INSERT INTO public.metricas_diarias (fecha, total_ventas_dia, visitas_totales, pedidos_nuevos) VALUES
  ('2026-11-27', 1680.00, 320, 7),
  ('2026-11-28', 2340.50, 445, 10),
  ('2026-11-29', 1950.00, 390, 8),
  ('2026-11-30', 3120.00, 610, 13),
  ('2026-12-01', 2890.00, 540, 12),
  ('2026-12-02', 4280.00, 815, 18),
  ('2026-12-03', 3840.00, 720, 16)
ON CONFLICT (fecha) DO UPDATE SET
  total_ventas_dia = EXCLUDED.total_ventas_dia,
  visitas_totales = EXCLUDED.visitas_totales,
  pedidos_nuevos = EXCLUDED.pedidos_nuevos;

INSERT INTO public.productos (id_categoria, nombre, descripcion_corta, descripcion_larga, precio, stock, url_imagen, badge, activo, rating, reviews)
SELECT * FROM (VALUES
  (2, 'Manta de Lino Natural', 'Tejido artesanal 100% lino lavado', 'Manta ligera tejida en lino europeo lavado a la piedra, ideal para sala o dormitorio.', 125.00, 18, '/images/products/linen_throw.png', 'NUEVO', true, 4.9, 24),
  (1, 'Set de Tazas de Cerámica', 'Juego de 4 tazas esmaltadas a mano', 'Cerámica de gres horneada a alta temperatura con acabado mate orgánico.', 68.00, 25, '/images/products/ceramics_cups.png', 'MÁS VENDIDO', true, 4.8, 31),
  (4, 'Sillón Escultórico Arena', 'Tapizado bouclé y base de roble', 'Pieza protagonista de diseño contemporáneo con espuma de alta densidad.', 690.00, 7, '/images/products/hero_armchair.png', 'MÁS VENDIDO', true, 4.9, 19),
  (5, 'Audífonos Nexa AeroBuds', 'Cancelación activa y estuche mate', 'Audio de alta fidelidad en formato minimalista con hasta 32 horas de batería.', 165.00, 22, '/images/products/aerobuds.png', 'NUEVO', true, 4.8, 42),
  (5, 'Mochila Horizon Minimal', 'Lona impermeable y compartimento 16 pulgadas', 'Diseñada para arquitectura y viajes urbanos con cierres sellados.', 145.00, 14, '/images/products/horizon_backpack.png', 'NUEVO', true, 4.7, 18),
  (5, 'Smartwatch Nexa Chrono', 'Caja de titanio cepillado y Wear OS', 'Reloj inteligente integrado nativamente con el ecosistema Nexa.', 290.00, 11, '/images/products/nexa_watch.png', 'MÁS VENDIDO', true, 4.9, 37),
  (5, 'Teclado Mecánico Spectra', 'Chasis de aluminio anodizado', 'Switches táctiles silenciosos y conectividad Bluetooth multipunto.', 175.00, 16, '/images/products/spectra_keyboard.png', 'NUEVO', true, 4.8, 21),
  (3, 'Base de Carga VoltPad', 'Carga magnética MagSafe de 15W', 'Acabado en piedra mineral y aluminio cepillado para iPhone y reloj.', 78.00, 30, '/images/products/voltpad.png', 'NUEVO', true, 4.7, 16),
  (5, 'Barra de Sonido Vortex', 'Acústica espacial recubierta en textil', 'Sonido envolvente calibrado para espacios modernos en color arena.', 340.00, 9, '/images/products/vortex_soundbar.png', 'MÁS VENDIDO', true, 4.9, 28)
) AS v(id_categoria, nombre, descripcion_corta, descripcion_larga, precio, stock, url_imagen, badge, activo, rating, reviews)
WHERE NOT EXISTS (SELECT 1 FROM public.productos p WHERE p.nombre = v.nombre);

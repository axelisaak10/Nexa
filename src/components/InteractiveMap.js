'use client';

import { validCoordinates } from '@/lib/mobile';

const DEFAULT_START = { lat: 19.432608, lng: -99.133209 };
const DEFAULT_DEST = { lat: 19.427025, lng: -99.167665 };

export default function InteractiveMap({
  title = 'Mapa de Seguimiento en Vivo',
  location = null,
  error = '',
  checkedAt = null,
  now = 0,
  progress = 0,
  isDelivered = false,
  isSimulated = false,
}) {
  const hasRealLocation = Boolean(location && validCoordinates(location.latitude, location.longitude));
  const activeLat = hasRealLocation
    ? location.latitude
    : DEFAULT_START.lat + (DEFAULT_DEST.lat - DEFAULT_START.lat) * progress;
  const activeLng = hasRealLocation
    ? location.longitude
    : DEFAULT_START.lng + (DEFAULT_DEST.lng - DEFAULT_START.lng) * progress;
  const accuracy = hasRealLocation && Number.isFinite(location.accuracy) ? Math.round(location.accuracy) : 15;

  const updated = hasRealLocation ? Date.parse(location.updated_at) : now;
  const stale = hasRealLocation && (!Number.isFinite(updated) || (now > 0 && now - updated > 120000));

  // Coordenadas visuales del repartidor dentro del mapa SVG interactivo
  const clamped = Math.min(1, Math.max(0, isDelivered ? 1 : progress));
  const courierX = 88 + (312 - 88) * clamped;
  const courierY = 74 + (186 - 74) * clamped;

  let osmEmbedUrl = null;
  if (hasRealLocation && !isSimulated) {
    const bounds = [
      Math.max(-180, activeLng - 0.015),
      Math.max(-90, activeLat - 0.01),
      Math.min(180, activeLng + 0.015),
      Math.min(90, activeLat + 0.01),
    ].join(',');
    osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bounds)}&layer=mapnik&marker=${activeLat},${activeLng}`;
  }

  return (
    <section className="tracking-card" aria-label={title}>
      <div className="tracking-map-header">
        <div>
          <span className="tracking-eyebrow">TELEMETRÍA DE ENTREGA</span>
          <h3>{title}</h3>
        </div>
        <span className={`tracking-live-pill ${isDelivered ? 'delivered' : ''}`}>
          {isDelivered ? '✅ ENTREGADO' : isSimulated ? '🛵 SIMULACIÓN EN VIVO' : hasRealLocation ? '🟢 GPS EN VIVO' : '📍 RUTA ACTIVA'}
        </span>
      </div>

      {error && (
        <p className="tracking-error-note" role="alert">
          ⚠️ {error} Mostrando última posición disponible.
        </p>
      )}

      <div className="tracking-map-frame">
        {osmEmbedUrl ? (
          <iframe
            title="Ubicación del repartidor"
            src={osmEmbedUrl}
            className="delivery-map"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : (
          <svg
            className="tracking-svg-map"
            viewBox="0 0 400 260"
            preserveAspectRatio="xMidYMid slice"
            role="img"
            aria-label="Mapa de ruta del repartidor hacia tu domicilio"
          >
            <rect width="400" height="260" fill="#F4EFE8" />
            <rect x="20" y="18" width="95" height="65" rx="8" fill="#E4F0E2" />
            <rect x="275" y="165" width="105" height="72" rx="8" fill="#E4F0E2" />
            <g stroke="#E5DDD2" strokeWidth="8" fill="none">
              <line x1="0" y1="55" x2="400" y2="55" />
              <line x1="0" y1="130" x2="400" y2="130" />
              <line x1="0" y1="205" x2="400" y2="205" />
              <line x1="75" y1="0" x2="75" y2="260" />
              <line x1="195" y1="0" x2="195" y2="260" />
              <line x1="315" y1="0" x2="315" y2="260" />
            </g>
            <path d="M 0 220 L 400 40" stroke="#FFFFFF" strokeWidth="14" fill="none" />
            <path d="M 40 0 L 350 260" stroke="#FFFFFF" strokeWidth="11" fill="none" />
            <text x="205" y="122" fill="#8C8275" fontSize="8.5" fontWeight="700">
              AV. PASEO DE LA REFORMA
            </text>
            <text x="82" y="198" fill="#8C8275" fontSize="8">
              AV. INSURGENTES
            </text>
            <line
              x1={courierX}
              y1={courierY}
              x2="312"
              y2="186"
              stroke="#C85A2A"
              strokeWidth="3.5"
              strokeDasharray="7,6"
              strokeLinecap="round"
            />
            <circle cx={courierX} cy={courierY} r="18" fill="rgba(76,175,80,0.25)" />
            <circle cx={courierX} cy={courierY} r="14" fill="#1A1A1A" />
            <text x={courierX} y={courierY + 5} textAnchor="middle" fontSize="14">
              {isDelivered ? '✅' : '🛵'}
            </text>
            <circle cx="312" cy="186" r="14" fill="#C85A2A" />
            <text x="312" y="191" textAnchor="middle" fontSize="14">
              📍
            </text>
          </svg>
        )}
      </div>

      <div className="tracking-telemetry-bar">
        <p role="status" className={`tracking-status-line ${stale ? 'stale' : ''}`}>
          {isDelivered
            ? '🎉 Paquete entregado en el domicilio del cliente'
            : stale
              ? '⚠️ Última posición conocida · sin datos recientes (> 2 min)'
              : '🟢 Posición recibida recientemente'}
        </p>
        <p className="tracking-coords">
          Coordenadas: {activeLat.toFixed(4)}° N, {activeLng.toFixed(4)}° W · Precisión: {accuracy} m
        </p>
        <div className="tracking-telemetry-footer">
          <span className="mobile-help">
            Último reporte: {checkedAt ? new Date(checkedAt).toLocaleTimeString('es-MX') : new Date(updated).toLocaleTimeString('es-MX')} · Auto-refresco cada 10s
          </span>
          <a
            href={`https://www.openstreetmap.org/?mlat=${activeLat}&mlon=${activeLng}#map=16/${activeLat}/${activeLng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="tracking-osm-link"
          >
            Abrir en OpenStreetMap ↗
          </a>
        </div>
      </div>
    </section>
  );
}

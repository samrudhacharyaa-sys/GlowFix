import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import L from 'leaflet'
import { Minus, Plus, RotateCcw, X } from 'lucide-react'
import 'leaflet/dist/leaflet.css'

/* Control-room map built on Leaflet and OpenStreetMap tiles.
   Every report with GPS coordinates is plotted at its exact position; a report
   without GPS is placed near its ward centre and flagged as approximate. */

const CITY = { lat: 12.9716, lng: 77.5946 }

const WARD_ANCHORS = {
  'Ward 80 — Indiranagar': { lat: 12.9784, lng: 77.6408 },
  'Ward 154 — Jayanagar': { lat: 12.925, lng: 77.5938 },
  'Ward 110 — Shivajinagar': { lat: 12.9825, lng: 77.6075 },
  'Ward 112 — Domlur': { lat: 12.9611, lng: 77.6387 },
  'Ward 174 — HSR Layout': { lat: 12.9121, lng: 77.6446 },
  'Ward 111 — Richmond Town': { lat: 12.9629, lng: 77.6019 },
}

const STATUS_COLORS = {
  Pending: '#f59e0b',
  'In Progress': '#0ea5e9',
  Resolved: '#059669',
}

/* A positioned divIcon renders reliably everywhere and keeps the status
   colour, unlike an SVG circle that depends on the renderer's bounds. */
const pinIcon = (color, approx, selected) =>
  L.divIcon({
    className: 'fault-pin-wrap',
    html: `<span class="fault-pin${approx ? ' is-approx' : ''}${
      selected ? ' is-selected' : ''
    }" style="background:${color}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  })

const hash = (value) => {
  let result = 0
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) % 100000
  }
  return result
}

/** Adds a plot position to each complaint, flagged when it is approximate. */
/** Number(null) is 0, so a missing pin must stay missing. */
const coordinate = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export function toMapPoints(complaints = []) {
  return complaints.map((complaint) => {
    const lat = coordinate(complaint.coordinates?.lat)
    const lng = coordinate(complaint.coordinates?.lng)

    if (lat !== null && lng !== null) {
      return { ...complaint, lat, lng, approx: false }
    }

    const anchor = WARD_ANCHORS[complaint.location?.ward] || CITY
    const seed = hash(String(complaint.id || complaint.reference || complaint.title || ''))
    return {
      ...complaint,
      approx: true,
      lat: anchor.lat + ((seed % 9) - 4) * 0.0016,
      lng: anchor.lng + (((seed >> 4) % 9) - 4) * 0.0019,
    }
  })
}

export default function FaultMap({ points = [], height = 480 }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)
  const locatedRef = useRef([])
  const [selectedId, setSelectedId] = useState(null)
  const [ready, setReady] = useState(false)

  const located = useMemo(
    () => points.filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng)),
    [points],
  )

  locatedRef.current = located

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined

    const map = L.map(containerRef.current, {
      center: [CITY.lat, CITY.lng],
      zoom: 12,
      // The bar above the map already has zoom and reset buttons.
      zoomControl: false,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)

    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    setReady(true)

    const resize = () => map.invalidateSize()
    window.addEventListener('resize', resize)

    // Fit the city only once the container has a real size, otherwise
    // Leaflet computes an extreme zoom and the pins land off-screen.
    const timer = setTimeout(() => {
      map.invalidateSize()
      const visible = locatedRef.current
      if (visible.length) {
        map.fitBounds(
          visible.map((point) => [point.lat, point.lng]),
          { padding: [30, 30], maxZoom: 14 },
        )
      }
    }, 180)

    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', resize)
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return

    layer.clearLayers()

    for (const point of located) {
      const marker = L.marker([point.lat, point.lng], {
        icon: pinIcon(
          STATUS_COLORS[point.status] || '#64748b',
          point.approx,
          point.id === selectedId,
        ),
        title: `${point.reference} · ${point.title}`,
      })

      marker.bindTooltip(
        `${point.reference} · ${point.title}${point.approx ? ' (approximate)' : ''}`,
        { direction: 'top', offset: [0, -10] },
      )

      marker.on('click', () => setSelectedId(point.id))
      marker.addTo(layer)
    }
  }, [located, selectedId])

  useEffect(() => {
    if (selectedId && !located.some((point) => point.id === selectedId)) {
      setSelectedId(null)
    }
  }, [located, selectedId])

  const selected = located.find((point) => point.id === selectedId) || null

  const resetView = () => {
    const map = mapRef.current
    if (!map) return

    if (!located.length) {
      map.setView([CITY.lat, CITY.lng], 12)
      return
    }

    map.fitBounds(
      located.map((point) => [point.lat, point.lng]),
      { padding: [36, 36], maxZoom: 15 },
    )
  }

  return (
    <div className="fault-map">
      <div className="fault-map-bar">
        <span className="fault-map-legend">
          {Object.entries(STATUS_COLORS).map(([status, color]) => (
            <span key={status}>
              <i style={{ background: color }} aria-hidden="true" />
              {status}
            </span>
          ))}
          <span>
            <i className="approx" aria-hidden="true" />
            Approximate (no GPS)
          </span>
        </span>

        <div className="fault-map-zoom">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
          >
            <Minus size={15} />
          </button>
          <button type="button" onClick={resetView} aria-label="Reset view">
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div className="fault-map-canvas" style={{ height }}>
        <div ref={containerRef} className="fault-map-leaflet" />
        {ready && located.length === 0 && (
          <p className="fault-map-empty">
            No report with GPS coordinates yet — use the complaint queue to review
            the address.
          </p>
        )}
      </div>

      {selected && (
        <div className="fault-map-selected" role="status">
          <div>
            <strong>{selected.title}</strong>
            <span>
              {selected.reference} ·{' '}
              {selected.location?.street || selected.location?.address}
              {selected.location?.ward ? ` · ${selected.location.ward}` : ''}
              {selected.approx
                ? ' · approximate position'
                : ` · ${selected.lat.toFixed(5)}, ${selected.lng.toFixed(5)}`}
            </span>
          </div>
          <div className="fault-map-selected-actions">
            <span
              className={`badge badge-${
                selected.status === 'Resolved'
                  ? 'resolved'
                  : selected.status === 'In Progress'
                    ? 'progress'
                    : 'pending'
              }`}
            >
              {selected.status}
            </span>
            <Link to={`/admin/complaints/${selected.id}`} className="btn btn-outline btn-sm">
              Open record
            </Link>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSelectedId(null)}
              aria-label="Close"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

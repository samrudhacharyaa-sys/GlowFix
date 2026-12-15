import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

/* Interactive OpenStreetMap picker for the citizen report form.
   Citizens can tap the map to drop a pin and drag it onto the faulty street
   light; the coordinates stay in sync with the "Use my current location"
   button in both directions. The pin is optional — a report can be submitted
   with manual location details only. */

export const CITY_CENTER = { lat: 12.9716, lng: 77.5946 }

const pinIcon = L.divIcon({
  className: 'glowfix-pin',
  html: '<span class="glowfix-pin-dot" aria-hidden="true"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

export default function LocationPicker({ value, onChange, height = 300 }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const onChangeRef = useRef(onChange)

  onChangeRef.current = onChange

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined

    const map = L.map(containerRef.current, {
      center: [CITY_CENTER.lat, CITY_CENTER.lng],
      zoom: 13,
      scrollWheelZoom: false,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)

    map.on('click', (event) => {
      onChangeRef.current?.({
        lat: Number(event.latlng.lat.toFixed(6)),
        lng: Number(event.latlng.lng.toFixed(6)),
      })
    })

    mapRef.current = map

    const resize = () => map.invalidateSize()
    window.addEventListener('resize', resize)
    const timer = setTimeout(resize, 150)

    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', resize)
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (!value || !Number.isFinite(value.lat) || !Number.isFinite(value.lng)) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }

    const latlng = [value.lat, value.lng]

    if (!markerRef.current) {
      const marker = L.marker(latlng, {
        draggable: true,
        icon: pinIcon,
        title: 'Faulty street light',
        alt: 'Faulty street light',
      })

      marker.on('dragend', () => {
        const point = marker.getLatLng()
        onChangeRef.current?.({
          lat: Number(point.lat.toFixed(6)),
          lng: Number(point.lng.toFixed(6)),
        })
      })

      marker.addTo(map)
      markerRef.current = marker
    } else {
      markerRef.current.setLatLng(latlng)
    }

    map.setView(latlng, Math.max(map.getZoom(), 16))
  }, [value])

  return (
    <div className="location-picker">
      <div ref={containerRef} className="location-picker-map" style={{ height }} />
      <p className="geo-note">
        {value
          ? `Pin at ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)} — drag it onto the faulty pole.`
          : 'Optional. Tap the map to drop a pin on the faulty street light.'}
      </p>
    </div>
  )
}

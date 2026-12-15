import { useCallback, useEffect, useState } from 'react'
import { Lightbulb, Plus, QrCode, RefreshCw, Search, Trash2, X } from 'lucide-react'
import { api } from '../lib/api.js'
import QRCodeBadge from '../components/QRCodeBadge.jsx'
import { poleQrPayload, PUBLIC_APP_URL } from '../lib/appUrl.js'
import { useToast } from '../context/ToastContext.jsx'
import { formatDate } from '../lib/format.js'
import PageHeader from '../components/PageHeader.jsx'
import Field from '../components/Field.jsx'
import Spinner from '../components/Spinner.jsx'

const POLE_STATUSES = ['Working', 'Faulty', 'Under repair', 'Retired']

const EMPTY = {
  code: '',
  ward: '',
  street: '',
  address: '',
  status: 'Working',
  lat: '',
  lng: '',
  notes: '',
  lastInspectedAt: '',
}

export default function AdminPoles() {
  const { pushToast } = useToast()
  const [poles, setPoles] = useState([])
  const [wards, setWards] = useState([])
  const [filters, setFilters] = useState({ ward: '', status: '', q: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [formErrors, setFormErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [qrPole, setQrPole] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value)
      })
      const [poleData, wardData] = await Promise.all([
        api(`/admin/poles?${params.toString()}`),
        api('/admin/wards'),
      ])
      setPoles(poleData.poles || [])
      setWards(wardData.wards || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    const timer = setTimeout(load, 250)
    return () => clearTimeout(timer)
  }, [load])

  const startCreate = () => {
    setEditing('new')
    setForm({ ...EMPTY, ward: wards[0]?.name || '' })
    setFormErrors({})
  }

  const startEdit = (pole) => {
    setQrPole(null)
    setEditing(pole.id)
    setForm({
      code: pole.code || '',
      ward: pole.ward || '',
      street: pole.street || '',
      address: pole.address || '',
      status: pole.status || 'Working',
      lat: pole.lat ?? '',
      lng: pole.lng ?? '',
      notes: pole.notes || '',
      lastInspectedAt: pole.lastInspectedAt || '',
    })
    setFormErrors({})
  }

  const close = () => {
    setEditing(null)
    setFormErrors({})
  }

  const update = (key) => (event) => {
    const { value } = event.target
    setForm((current) => ({ ...current, [key]: value }))
    setFormErrors((current) => ({ ...current, [key]: undefined }))
  }

  const save = async (event) => {
    event.preventDefault()
    setBusy(true)
    setFormErrors({})
    try {
      const result =
        editing === 'new'
          ? await api('/admin/poles', { method: 'POST', body: form })
          : await api(`/admin/poles/${editing}`, { method: 'PATCH', body: form })
      pushToast(result.message)
      close()
      await load()
    } catch (requestError) {
      setFormErrors(requestError.errors || {})
      pushToast(requestError.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (pole) => {
    if (!window.confirm(`Remove pole ${pole.code} from the directory?`)) return
    try {
      const result = await api(`/admin/poles/${pole.id}`, { method: 'DELETE' })
      pushToast(result.message)
      await load()
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Street light assets"
        title="Poles & fittings"
        subtitle="The pole register the field crews and the map are matched against."
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button type="button" className="btn btn-primary" onClick={startCreate}>
              <Plus size={16} /> Add pole
            </button>
          </>
        }
      />

      {qrPole && (
        <section className="card" style={{ marginBottom: 18 }}>
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <QrCode size={15} aria-hidden="true" /> Pole {qrPole.code} QR sticker
              </h2>
              <p className="card-sub">
                Print this and attach it to the pole. A citizen scans it to open the report
                form with this pole’s number, ward, street and address already filled in.
              </p>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setQrPole(null)}
              aria-label="Close pole QR code"
            >
              <X size={16} />
            </button>
          </div>
          <div className="card-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
            <QRCodeBadge
              url={poleQrPayload(qrPole.code)}
              size={200}
              onDownload={() => pushToast(`QR code for pole ${qrPole.code} downloaded. Print it and attach it to the pole.`)}
              onCopy={() => pushToast(`Link for pole ${qrPole.code} copied to the clipboard.`)}
              onError={(text) => pushToast(text, 'error')}
            />
            <div>
              <strong>{qrPole.code}</strong>
              <p className="muted" style={{ margin: '4px 0' }}>
                {[qrPole.ward, qrPole.street, qrPole.address].filter(Boolean).join(' · ') ||
                  'No location details recorded yet.'}
              </p>
              <p className="field-hint">
                Opens {PUBLIC_APP_URL}/report with this pole selected. Download the SVG to print.
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="adm-filterbar">
        <div className="search-input adm-search">
          <Search size={16} aria-hidden="true" />
          <input
            className="input"
            type="search"
            placeholder="Pole number, street or note…"
            value={filters.q}
            onChange={(event) =>
              setFilters((current) => ({ ...current, q: event.target.value }))
            }
          />
        </div>

        <select
          className="select"
          value={filters.ward}
          onChange={(event) =>
            setFilters((current) => ({ ...current, ward: event.target.value }))
          }
        >
          <option value="">All wards</option>
          {wards.map((ward) => (
            <option key={ward.id} value={ward.name}>
              {ward.name}
            </option>
          ))}
        </select>

        <select
          className="select"
          value={filters.status}
          onChange={(event) =>
            setFilters((current) => ({ ...current, status: event.target.value }))
          }
        >
          <option value="">All pole states</option>
          {POLE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      {editing && (
        <section className="card" style={{ marginBottom: 18 }}>
          <div className="card-head">
            <div>
              <h2 className="card-title">
                {editing === 'new' ? 'Register a pole' : `Edit pole ${form.code}`}
              </h2>
              <p className="card-sub">
                Coordinates are optional; they place the pole on the control room map.
              </p>
            </div>
            <button type="button" className="icon-btn" onClick={close} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <div className="card-body">
            <form className="form-grid" onSubmit={save} noValidate>
              <Field label="Pole number" htmlFor="pole-code" error={formErrors.code} required>
                <input
                  id="pole-code"
                  className={`input${formErrors.code ? ' has-error' : ''}`}
                  value={form.code}
                  onChange={update('code')}
                  maxLength={30}
                />
              </Field>

              <Field label="Ward" htmlFor="pole-ward" error={formErrors.ward} required>
                <select
                  id="pole-ward"
                  className={`select${formErrors.ward ? ' has-error' : ''}`}
                  value={form.ward}
                  onChange={update('ward')}
                >
                  <option value="">Choose a ward</option>
                  {wards.map((ward) => (
                    <option key={ward.id} value={ward.name}>
                      {ward.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Street" htmlFor="pole-street" error={formErrors.street}>
                <input
                  id="pole-street"
                  className="input"
                  value={form.street}
                  onChange={update('street')}
                  maxLength={120}
                />
              </Field>

              <Field label="Address" htmlFor="pole-address" error={formErrors.address}>
                <input
                  id="pole-address"
                  className="input"
                  value={form.address}
                  onChange={update('address')}
                  maxLength={180}
                />
              </Field>

              <Field label="State" htmlFor="pole-status" error={formErrors.status}>
                <select
                  id="pole-status"
                  className="select"
                  value={form.status}
                  onChange={update('status')}
                >
                  {POLE_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Last inspected" htmlFor="pole-inspected" error={formErrors.lastInspectedAt}>
                <input
                  id="pole-inspected"
                  className="input"
                  type="date"
                  value={form.lastInspectedAt}
                  onChange={update('lastInspectedAt')}
                />
              </Field>

              <Field label="Latitude" htmlFor="pole-lat" error={formErrors.lat}>
                <input
                  id="pole-lat"
                  className="input"
                  inputMode="decimal"
                  value={form.lat}
                  onChange={update('lat')}
                />
              </Field>

              <Field label="Longitude" htmlFor="pole-lng" error={formErrors.lng}>
                <input
                  id="pole-lng"
                  className="input"
                  inputMode="decimal"
                  value={form.lng}
                  onChange={update('lng')}
                />
              </Field>

              <div className="span-2">
                <Field label="Notes" htmlFor="pole-notes" error={formErrors.notes}>
                  <input
                    id="pole-notes"
                    className="input"
                    value={form.notes}
                    onChange={update('notes')}
                    maxLength={400}
                  />
                </Field>
              </div>

              <div className="span-2 form-actions">
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : editing === 'new' ? 'Add pole' : 'Save changes'}
                </button>
                <button type="button" className="btn btn-outline" onClick={close}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">
              <Lightbulb size={15} aria-hidden="true" /> {poles.length} poles
            </h2>
            <p className="card-sub">Street light poles registered across the city.</p>
          </div>
        </div>
        <div className="card-body">
          {loading && <Spinner />}

          {!loading && error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {!loading && !error && poles.length === 0 && (
            <p className="muted">No poles match these filters.</p>
          )}

          {!loading && !error && poles.length > 0 && (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Pole</th>
                    <th>Ward</th>
                    <th>Street</th>
                    <th>State</th>
                    <th>Inspected</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {poles.map((pole) => (
                    <tr key={pole.id}>
                      <td>
                        <span className="cell-title">{pole.code}</span>
                        <span className="cell-sub">
                          {pole.lat !== null && pole.lng !== null
                            ? `${pole.lat}, ${pole.lng}`
                            : 'No GPS'}
                        </span>
                      </td>
                      <td>
                        <span className="cell-sub">{pole.ward || '—'}</span>
                      </td>
                      <td>
                        <span className="cell-sub">{pole.street || pole.address || '—'}</span>
                      </td>
                      <td>
                        <span
                          className={`badge badge-${
                            pole.status === 'Working'
                              ? 'resolved'
                              : pole.status === 'Under repair'
                                ? 'progress'
                                : 'pending'
                          }`}
                        >
                          <span className="dot" aria-hidden="true" />
                          {pole.status}
                        </span>
                      </td>
                      <td>
                        <span className="cell-sub">{formatDate(pole.lastInspectedAt)}</span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditing(null)
                              setQrPole(pole)
                            }}
                            title={`Show the printable QR sticker for pole ${pole.code}`}
                          >
                            <QrCode size={13} /> QR
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => startEdit(pole)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => remove(pole)}
                          >
                            <Trash2 size={13} /> Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  )
}

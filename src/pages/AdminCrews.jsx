import { useCallback, useEffect, useState } from 'react'
import { Plus, RefreshCw, Trash2, UserPlus, Users, Wrench, X } from 'lucide-react'
import { api } from '../lib/api.js'
import { useToast } from '../context/ToastContext.jsx'
import PageHeader from '../components/PageHeader.jsx'
import Field from '../components/Field.jsx'
import Spinner from '../components/Spinner.jsx'

const CREW_STATUSES = ['Available', 'On assignment', 'On leave']

const EMPTY_CREW = { name: '', ward: '', lead: '', phone: '', members: 3, status: 'Available' }
const EMPTY_TECH = { name: '', email: '', phone: '', password: '' }

export default function AdminCrews() {
  const { pushToast } = useToast()
  const [wards, setWards] = useState([])
  const [crews, setCrews] = useState([])
  const [technicians, setTechnicians] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [crewForm, setCrewForm] = useState(EMPTY_CREW)
  const [crewEditing, setCrewEditing] = useState(null)
  const [crewErrors, setCrewErrors] = useState({})
  const [showCrewForm, setShowCrewForm] = useState(false)

  const [techForm, setTechForm] = useState(EMPTY_TECH)
  const [techErrors, setTechErrors] = useState({})
  const [showTechForm, setShowTechForm] = useState(false)
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [crewData, techData, wardData] = await Promise.all([
        api('/admin/crews'),
        api('/admin/technicians'),
        api('/admin/wards'),
      ])
      setCrews(crewData.crews || [])
      setTechnicians(techData.technicians || [])
      setWards(wardData.wards || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const startCrew = (crew = null) => {
    setCrewEditing(crew?.id || 'new')
    setCrewForm(
      crew
        ? {
            name: crew.name || '',
            ward: crew.ward || '',
            lead: crew.lead || '',
            phone: crew.phone || '',
            members: crew.members ?? 3,
            status: crew.status || 'Available',
          }
        : { ...EMPTY_CREW, ward: wards[0]?.name || '' },
    )
    setCrewErrors({})
    setShowCrewForm(true)
  }

  const saveCrew = async (event) => {
    event.preventDefault()
    setBusy('crew')
    setCrewErrors({})
    try {
      const result =
        crewEditing === 'new'
          ? await api('/admin/crews', { method: 'POST', body: crewForm })
          : await api(`/admin/crews/${crewEditing}`, { method: 'PATCH', body: crewForm })
      pushToast(result.message)
      setShowCrewForm(false)
      await load()
    } catch (requestError) {
      setCrewErrors(requestError.errors || {})
      pushToast(requestError.message, 'error')
    } finally {
      setBusy('')
    }
  }

  const removeCrew = async (crew) => {
    if (!window.confirm(`Remove ${crew.name}? Existing assignments keep their record.`)) return
    setBusy(crew.id)
    try {
      const result = await api(`/admin/crews/${crew.id}`, { method: 'DELETE' })
      pushToast(result.message)
      await load()
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    } finally {
      setBusy('')
    }
  }

  const createTechnician = async (event) => {
    event.preventDefault()
    setBusy('tech')
    setTechErrors({})
    try {
      const result = await api('/admin/technicians', { method: 'POST', body: techForm })
      pushToast(result.message)
      setTechForm(EMPTY_TECH)
      setShowTechForm(false)
      await load()
    } catch (requestError) {
      setTechErrors(requestError.errors || {})
      pushToast(requestError.message, 'error')
    } finally {
      setBusy('')
    }
  }

  const setTechStatus = async (technician) => {
    const status = technician.status === 'active' ? 'deactivated' : 'active'
    setBusy(technician.id)
    try {
      const result = await api(`/admin/technicians/${technician.id}`, {
        method: 'PATCH',
        body: { status },
      })
      pushToast(result.message)
      await load()
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    } finally {
      setBusy('')
    }
  }

  const removeTechnician = async (technician) => {
    if (!window.confirm(`Remove technician ${technician.name} permanently?`)) return
    setBusy(technician.id)
    try {
      const result = await api(`/admin/technicians/${technician.id}`, { method: 'DELETE' })
      pushToast(result.message)
      await load()
    } catch (requestError) {
      pushToast(requestError.message, 'error')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Field operations"
        title="Crews & technicians"
        subtitle="Repair crews on the ground and the technician accounts that update assigned jobs."
        actions={
          <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      {showCrewForm && (
        <section className="card" style={{ marginBottom: 18 }}>
          <div className="card-head">
            <div>
              <h2 className="card-title">
                {crewEditing === 'new' ? 'Add a repair crew' : `Edit ${crewForm.name}`}
              </h2>
              <p className="card-sub">Crews are assigned to reports from the complaint queue.</p>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowCrewForm(false)}
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
          <div className="card-body">
            <form className="form-grid" onSubmit={saveCrew} noValidate>
              <Field label="Crew name" htmlFor="crew-name" error={crewErrors.name} required>
                <input
                  id="crew-name"
                  className={`input${crewErrors.name ? ' has-error' : ''}`}
                  value={crewForm.name}
                  onChange={(event) =>
                    setCrewForm((current) => ({ ...current, name: event.target.value }))
                  }
                  maxLength={80}
                />
              </Field>

              <Field label="Ward" htmlFor="crew-ward" error={crewErrors.ward} required>
                <select
                  id="crew-ward"
                  className="select"
                  value={crewForm.ward}
                  onChange={(event) =>
                    setCrewForm((current) => ({ ...current, ward: event.target.value }))
                  }
                >
                  <option value="">Choose a ward</option>
                  {wards.map((ward) => (
                    <option key={ward.id} value={ward.name}>
                      {ward.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Crew lead" htmlFor="crew-lead" error={crewErrors.lead}>
                <input
                  id="crew-lead"
                  className="input"
                  value={crewForm.lead}
                  onChange={(event) =>
                    setCrewForm((current) => ({ ...current, lead: event.target.value }))
                  }
                  maxLength={80}
                />
              </Field>

              <Field label="Phone" htmlFor="crew-phone" error={crewErrors.phone}>
                <input
                  id="crew-phone"
                  className="input"
                  inputMode="numeric"
                  value={crewForm.phone}
                  onChange={(event) =>
                    setCrewForm((current) => ({ ...current, phone: event.target.value }))
                  }
                />
              </Field>

              <Field label="Crew size" htmlFor="crew-members" error={crewErrors.members}>
                <input
                  id="crew-members"
                  className="input"
                  type="number"
                  min="1"
                  max="40"
                  value={crewForm.members}
                  onChange={(event) =>
                    setCrewForm((current) => ({ ...current, members: event.target.value }))
                  }
                />
              </Field>

              <Field label="Availability" htmlFor="crew-status" error={crewErrors.status}>
                <select
                  id="crew-status"
                  className="select"
                  value={crewForm.status}
                  onChange={(event) =>
                    setCrewForm((current) => ({ ...current, status: event.target.value }))
                  }
                >
                  {CREW_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </Field>

              <div className="span-2 form-actions">
                <button type="submit" className="btn btn-primary" disabled={busy === 'crew'}>
                  {busy === 'crew' ? 'Saving…' : crewEditing === 'new' ? 'Add crew' : 'Save crew'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowCrewForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      <div className="adm-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <Wrench size={15} aria-hidden="true" /> Repair crews
              </h2>
              <p className="card-sub">{crews.length} crews registered.</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => startCrew()}
            >
              <Plus size={14} /> Add crew
            </button>
          </div>
          <div className="card-body">
            {loading && <Spinner />}

            {!loading && crews.length === 0 && <p className="muted">No crews yet.</p>}

            {!loading && crews.length > 0 && (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Crew</th>
                      <th>Ward</th>
                      <th>Availability</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {crews.map((crew) => (
                      <tr key={crew.id}>
                        <td>
                          <span className="cell-title">{crew.name}</span>
                          <span className="cell-sub">
                            {crew.lead || 'No lead'} · {crew.members} member(s)
                          </span>
                        </td>
                        <td>
                          <span className="cell-sub">{crew.ward || '—'}</span>
                        </td>
                        <td>
                          <span
                            className={`badge badge-${
                              crew.status === 'Available'
                                ? 'resolved'
                                : crew.status === 'On assignment'
                                  ? 'progress'
                                  : 'pending'
                            }`}
                          >
                            <span className="dot" aria-hidden="true" />
                            {crew.status}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => startCrew(crew)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busy === crew.id}
                              onClick={() => removeCrew(crew)}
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

        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <Users size={15} aria-hidden="true" /> Technician accounts
              </h2>
              <p className="card-sub">
                Technicians sign in at the staff entrance and only see jobs assigned to them.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setShowTechForm((value) => !value)
                setTechErrors({})
              }}
            >
              <UserPlus size={14} /> New technician
            </button>
          </div>
          <div className="card-body">
            {showTechForm && (
              <form className="adm-form" onSubmit={createTechnician} noValidate style={{ marginBottom: 20 }}>
                <div className="adm-form-row">
                  <Field label="Full name" htmlFor="tech-name" error={techErrors.name} required>
                    <input
                      id="tech-name"
                      className={`input${techErrors.name ? ' has-error' : ''}`}
                      value={techForm.name}
                      onChange={(event) =>
                        setTechForm((current) => ({ ...current, name: event.target.value }))
                      }
                    />
                  </Field>

                  <Field label="Email" htmlFor="tech-email" error={techErrors.email} required>
                    <input
                      id="tech-email"
                      className={`input${techErrors.email ? ' has-error' : ''}`}
                      type="email"
                      autoComplete="off"
                      value={techForm.email}
                      onChange={(event) =>
                        setTechForm((current) => ({ ...current, email: event.target.value }))
                      }
                    />
                  </Field>
                </div>

                <div className="adm-form-row">
                  <Field label="Phone" htmlFor="tech-phone" error={techErrors.phone}>
                    <input
                      id="tech-phone"
                      className="input"
                      inputMode="numeric"
                      value={techForm.phone}
                      onChange={(event) =>
                        setTechForm((current) => ({ ...current, phone: event.target.value }))
                      }
                    />
                  </Field>

                  <Field
                    label="First password"
                    htmlFor="tech-password"
                    error={techErrors.password}
                    hint="At least 10 characters with a letter and a number."
                    required
                  >
                    <input
                      id="tech-password"
                      className={`input${techErrors.password ? ' has-error' : ''}`}
                      type="password"
                      autoComplete="new-password"
                      value={techForm.password}
                      onChange={(event) =>
                        setTechForm((current) => ({ ...current, password: event.target.value }))
                      }
                    />
                  </Field>
                </div>

                <div className="adm-button-row">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={busy === 'tech'}>
                    {busy === 'tech' ? 'Creating…' : 'Create technician account'}
                  </button>
                </div>
              </form>
            )}

            {loading && <Spinner />}

            {!loading && technicians.length === 0 && (
              <p className="muted">No technician accounts yet.</p>
            )}

            {!loading && technicians.length > 0 && (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Technician</th>
                      <th>Phone</th>
                      <th>Status</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {technicians.map((technician) => (
                      <tr key={technician.id}>
                        <td>
                          <span className="cell-title">{technician.name}</span>
                          <span className="cell-sub">{technician.email}</span>
                        </td>
                        <td>
                          <span className="cell-sub">{technician.phone || '—'}</span>
                        </td>
                        <td>
                          <span
                            className={`badge badge-${
                              technician.status === 'active' ? 'resolved' : 'pending'
                            }`}
                          >
                            <span className="dot" aria-hidden="true" />
                            {technician.status === 'active' ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={busy === technician.id}
                              onClick={() => setTechStatus(technician)}
                            >
                              {technician.status === 'active' ? 'Deactivate' : 'Reactivate'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busy === technician.id}
                              onClick={() => removeTechnician(technician)}
                            >
                              <Trash2 size={13} />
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
      </div>
    </>
  )
}

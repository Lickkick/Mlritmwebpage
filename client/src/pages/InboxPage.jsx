import React, { useEffect, useState } from 'react';
import { Check, X, Edit3, Send, Copy, ExternalLink, Search, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function InboxPage({ user, onCirculateOpportunity }) {
  const isSuper = user?.role === 'super_admin';
  const [opportunities, setOpportunities] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({ status: 'all', source: 'all', category: 'all', search: '' });
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  async function load() {
    const qs = new URLSearchParams();
    if (filters.status !== 'all') qs.set('status', filters.status);
    if (filters.source !== 'all') qs.set('source', filters.source);
    if (filters.category !== 'all') qs.set('category', filters.category);
    if (filters.search) qs.set('search', filters.search);

    const [oppsRes, catRes] = await Promise.all([
      api(`/api/opportunities?${qs.toString()}`),
      api('/api/opportunities/categories')
    ]);
    setOpportunities(oppsRes.opportunities);
    setCategories(catRes.categories);
  }

  useEffect(() => {
    load();
  }, [filters.status, filters.source, filters.category]);

  async function handleAction(id, action) {
    try {
      await api(`/api/opportunities/${id}/${action}`, { method: 'POST' });
      setToast(`Opportunity ${action}d successfully.`);
      load();
    } catch (e) {
      setToast(e.message);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this opportunity permanently?')) return;
    await api(`/api/opportunities/${id}`, { method: 'DELETE' });
    setToast('Opportunity deleted.');
    load();
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (creating) {
      await api('/api/opportunities', { method: 'POST', body: editing });
      setToast('Opportunity added to Inbox.');
    } else {
      await api(`/api/opportunities/${editing.id}`, { method: 'PUT', body: editing });
      setToast('Opportunity updated (follow-up date synced if event date changed).');
    }
    setEditing(null);
    setCreating(false);
    load();
  }

  function copyFormLink(id) {
    const url = `${window.location.origin}/apply/${id}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {toast && (
        <div className="alert alert-info" style={{ justifyContent: 'space-between' }}>
          <span>{toast}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setToast('')}>Dismiss</button>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: 1 }}>
            <div style={{ position: 'relative', minWidth: 220, flex: 1 }}>
              <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="Search title, organizer..."
                value={filters.search}
                onChange={e => setFilters({ ...filters, search: e.target.value })}
                onKeyDown={e => e.key === 'Enter' && load()}
                style={{ paddingLeft: 32 }}
              />
            </div>

            <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })} style={{ width: 'auto', minWidth: 145 }}>
              <option value="all">All Statuses</option>
              <option value="pending">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="circulated">Circulated</option>
              <option value="rejected">Rejected</option>
            </select>

            <select value={filters.source} onChange={e => setFilters({ ...filters, source: e.target.value })} style={{ width: 'auto', minWidth: 135 }}>
              <option value="all">All Sources</option>
              <option value="gmail">Gmail</option>
              <option value="linkedin">LinkedIn</option>
              <option value="manual">Manual</option>
            </select>

            <select value={filters.category} onChange={e => setFilters({ ...filters, category: e.target.value })} style={{ width: 'auto', minWidth: 170 }}>
              <option value="all">All Categories</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>

            <button className="btn btn-outline" onClick={load}>Filter</button>
          </div>

          {isSuper && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setCreating(true);
                setEditing({
                  title: '', organizer: '', category: 'Hackathons', description: '',
                  eligibility: 'B.Tech / M.Tech / MBA students', registration_deadline: '',
                  event_date: '', participation_requirements: '', benefits: '', official_url: '', contact_info: ''
                });
              }}
            >
              <Plus size={15} /> Add Opportunity
            </button>
          )}
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Opportunity &amp; Organizer</th>
                <th>Category</th>
                <th>Source</th>
                <th>Deadline / Event</th>
                <th>Registrations</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {opportunities.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--text-subtle)' }}>No opportunities match these filters.</td></tr>
              ) : opportunities.map(opp => (
                <tr key={opp.id}>
                  <td style={{ maxWidth: 320 }}>
                    <div style={{ fontWeight: 700, marginBottom: 2 }}>{opp.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>{opp.organizer || 'Unknown Organizer'}</div>
                    {opp.official_url && (
                      <a href={opp.official_url} target="_blank" rel="noreferrer" style={{ fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                        Official Site <ExternalLink size={11} />
                      </a>
                    )}
                  </td>
                  <td><span className="badge badge-neutral">{opp.category}</span></td>
                  <td><span className={`badge ${opp.source === 'linkedin' ? 'badge-linkedin' : 'badge-info'}`}>{opp.source.toUpperCase()}</span></td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                    <div>Deadline: <strong>{opp.registration_deadline || '—'}</strong></div>
                    <div>Event: <strong>{opp.event_date || '—'}</strong></div>
                  </td>
                  <td style={{ fontWeight: 700 }}>{opp.registration_count} student(s)</td>
                  <td><StatusBadge status={opp.status} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {isSuper && (
                        <>
                          <button className="btn btn-outline btn-sm" title="Edit details" onClick={() => { setCreating(false); setEditing({ ...opp }); }}>
                            <Edit3 size={13} /> Edit
                          </button>
                          {opp.status === 'pending' && (
                            <>
                              <button className="btn btn-success btn-sm" onClick={() => handleAction(opp.id, 'approve')}>
                                <Check size={13} /> Approve
                              </button>
                              <button className="btn btn-danger btn-sm" onClick={() => handleAction(opp.id, 'reject')}>
                                <X size={13} /> Reject
                              </button>
                            </>
                          )}
                          {(opp.status === 'approved' || opp.status === 'circulated') && (
                            <>
                              <button className="btn btn-primary btn-sm" onClick={() => onCirculateOpportunity(opp.id)}>
                                <Send size={13} /> Circulate
                              </button>
                              <button className="btn btn-outline btn-sm" onClick={() => copyFormLink(opp.id)}>
                                <Copy size={13} /> {copiedId === opp.id ? 'Copied Link!' : 'Form Link'}
                              </button>
                            </>
                          )}
                          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(opp.id)}>
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                      {!isSuper && (opp.status === 'approved' || opp.status === 'circulated') && (
                        <button className="btn btn-outline btn-sm" onClick={() => copyFormLink(opp.id)}>
                          <Copy size={13} /> {copiedId === opp.id ? 'Copied!' : 'Copy Student Form Link'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="card-header">
              <h3>{creating ? 'Add New Opportunity' : 'Review & Edit Opportunity'}</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveEdit} className="form-grid">
              <div className="form-group full">
                <label>Opportunity Title *</label>
                <input type="text" value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Organizer</label>
                <input type="text" value={editing.organizer} onChange={e => setEditing({ ...editing, organizer: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Category</label>
                <select value={editing.category} onChange={e => setEditing({ ...editing, category: e.target.value })}>
                  {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Registration Deadline</label>
                <input type="date" value={editing.registration_deadline || ''} onChange={e => setEditing({ ...editing, registration_deadline: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Event / Competition Date (sets Next-Day Follow-up)</label>
                <input type="date" value={editing.event_date || ''} onChange={e => setEditing({ ...editing, event_date: e.target.value })} />
              </div>
              <div className="form-group full">
                <label>Official Registration URL</label>
                <input type="url" value={editing.official_url || ''} onChange={e => setEditing({ ...editing, official_url: e.target.value })} placeholder="https://..." />
              </div>
              <div className="form-group full">
                <label>Eligibility</label>
                <input type="text" value={editing.eligibility || ''} onChange={e => setEditing({ ...editing, eligibility: e.target.value })} />
              </div>
              <div className="form-group full">
                <label>Benefits / Prize Money</label>
                <input type="text" value={editing.benefits || ''} onChange={e => setEditing({ ...editing, benefits: e.target.value })} />
              </div>
              <div className="form-group full">
                <label>Participation Requirements</label>
                <input type="text" value={editing.participation_requirements || ''} onChange={e => setEditing({ ...editing, participation_requirements: e.target.value })} />
              </div>
              <div className="form-group full">
                <label>Contact Info</label>
                <input type="text" value={editing.contact_info || ''} onChange={e => setEditing({ ...editing, contact_info: e.target.value })} />
              </div>
              <div className="form-group full">
                <label>Description</label>
                <textarea rows={3} value={editing.description || ''} onChange={e => setEditing({ ...editing, description: e.target.value })} />
              </div>
              <div className="form-group full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

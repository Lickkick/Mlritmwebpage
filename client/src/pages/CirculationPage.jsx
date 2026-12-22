import React, { useEffect, useState } from 'react';
import { Send, Mail, MessageSquare, SendHorizontal, CheckCircle2, AlertTriangle, ExternalLink, PauseCircle, XCircle, Copy, KeyRound, Plus } from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function CirculationPage({ preselectedOpportunityId, onCirculated }) {
  const [opportunities, setOpportunities] = useState([]);
  const [groups, setGroups] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [logs, setLogs] = useState([]);

  const [opportunityId, setOpportunityId] = useState(preselectedOpportunityId ? String(preselectedOpportunityId) : '');
  const [channel, setChannel] = useState('email');
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [customRecipientsText, setCustomRecipientsText] = useState('');
  const [subject, setSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Quick WhatsApp API Key & Group Creator
  const [waCreds, setWaCreds] = useState({ token: '', phoneNumberId: '', relayUrl: '' });
  const [savingWa, setSavingWa] = useState(false);
  const [showAddWaGroup, setShowAddWaGroup] = useState(false);
  const [newWaGroup, setNewWaGroup] = useState({ name: '', targets: '' });

  async function loadAll() {
    const [oppsRes, grpRes, logRes] = await Promise.all([
      api('/api/opportunities'),
      api('/api/circulation/groups'),
      api('/api/circulation/logs')
    ]);
    const eligible = oppsRes.opportunities.filter(o => o.status === 'approved' || o.status === 'circulated');
    setOpportunities(eligible);
    setGroups(grpRes.groups);
    setStatuses(grpRes.statuses);
    setLogs(logRes.logs);

    if (!opportunityId && eligible.length) {
      setOpportunityId(String(eligible[0].id));
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (preselectedOpportunityId) setOpportunityId(String(preselectedOpportunityId));
  }, [preselectedOpportunityId]);

  useEffect(() => {
    if (!opportunityId) return;
    api('/api/circulation/preview', {
      method: 'POST',
      body: { opportunityId: Number(opportunityId), channel }
    }).then(p => {
      setSubject(p.subject);
      setMessageBody(p.body);
      setFormUrl(p.formUrl);
      setConfirmed(false);
    }).catch(() => {});
  }, [opportunityId, channel]);

  const channelGroups = groups.filter(g => g.channel === channel);

  function toggleGroup(id) {
    setSelectedGroupIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }

  async function handleSend(scheduleOnly = false) {
    setError('');
    setResult(null);
    setSending(true);
    try {
      const customRecipients = customRecipientsText.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
      const idempotencyKey = `circ-${opportunityId}-${channel}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await api('/api/circulation/send', {
        method: 'POST',
        body: {
          opportunityId: Number(opportunityId),
          channel,
          groupIds: selectedGroupIds,
          customRecipients,
          subject,
          messageBody,
          confirmed,
          scheduleOnly,
          idempotencyKey
        }
      });
      setResult(res);
      setConfirmed(false);
      loadAll();
      if (onCirculated) onCirculated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  async function handleSaveWaCreds(e) {
    e.preventDefault();
    setSavingWa(true);
    setError('');
    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        body: {
          whatsapp_cloud_token: waCreds.token.trim(),
          whatsapp_phone_number_id: waCreds.phoneNumberId.trim(),
          whatsapp_webhook_relay_url: waCreds.relayUrl.trim()
        }
      });
      setResult({ ok: true, message: 'WhatsApp API settings saved and active.' });
      loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingWa(false);
    }
  }

  async function handleQuickAddWaGroup(e) {
    e.preventDefault();
    if (!newWaGroup.name.trim() || !newWaGroup.targets.trim()) return;
    await api('/api/admin/groups', {
      method: 'POST',
      body: {
        name: newWaGroup.name.trim(),
        channel: 'whatsapp',
        group_type: 'other_iic',
        department: 'ALL',
        program: 'ALL',
        targets: newWaGroup.targets
      }
    });
    setNewWaGroup({ name: '', targets: '' });
    setShowAddWaGroup(false);
    setResult({ ok: true, message: 'WhatsApp group/chat added.' });
    loadAll();
  }

  async function updateLogStatus(id, status) {
    await api(`/api/circulation/${id}/status`, { method: 'POST', body: { status } });
    loadAll();
  }

  const channelStatus = statuses[channel];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {error && (
        <div className="alert alert-danger">
          <AlertTriangle size={16} /> <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="alert alert-success" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={17} />
            <span>{result.message || `Circulation ${result.status}.`}</span>
          </div>
          {result.shareUrl && (
            <a className="btn btn-success btn-sm" href={result.shareUrl} target="_blank" rel="noreferrer">
              Open WhatsApp Share <ExternalLink size={13} />
            </a>
          )}
        </div>
      )}

      <div className="grid-2">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <h3>1. Select Opportunity &amp; Channel</h3>
            {channelStatus && <StatusBadge status={channelStatus.status || channelStatus.mode} />}
          </div>

          <div className="form-group">
            <label>Approved Opportunity</label>
            <select value={opportunityId} onChange={e => setOpportunityId(e.target.value)}>
              {opportunities.length === 0 && <option value="">No approved opportunities available</option>}
              {opportunities.map(o => (
                <option key={o.id} value={o.id}>#{o.id} — {o.title} ({o.status})</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Delivery Channel</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[
                { id: 'email', label: 'Gmail / Email', icon: Mail },
                { id: 'whatsapp', label: 'WhatsApp Groups', icon: MessageSquare },
                { id: 'telegram', label: 'Telegram Bot', icon: SendHorizontal }
              ].map(ch => {
                const Icon = ch.icon;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`btn ${channel === ch.id ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => { setChannel(ch.id); setSelectedGroupIds([]); }}
                  >
                    <Icon size={14} /> {ch.label}
                  </button>
                );
              })}
            </div>
          </div>

          {channel === 'whatsapp' && (
            <div style={{ padding: 12, borderRadius: 10, border: '1px solid #bfdbfe', background: '#eff6ff', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, color: '#1e3a8a' }}>
                  <KeyRound size={15} /> Connect WhatsApp API Key (or use WhatsApp Web Share below)
                </strong>
                <StatusBadge status={channelStatus?.mode} />
              </div>
              <form onSubmit={handleSaveWaCreds} className="form-grid" style={{ gap: 8 }}>
                <div className="form-group">
                  <label>Meta Cloud API Token</label>
                  <input type="password" placeholder="EAAG..." value={waCreds.token} onChange={e => setWaCreds({ ...waCreds, token: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>WhatsApp Phone Number ID</label>
                  <input type="text" placeholder="e.g., 104298..." value={waCreds.phoneNumberId} onChange={e => setWaCreds({ ...waCreds, phoneNumberId: e.target.value })} />
                </div>
                <div className="form-group full">
                  <label>OR Group Webhook Relay URL (optional)</label>
                  <input type="url" placeholder="https://..." value={waCreds.relayUrl} onChange={e => setWaCreds({ ...waCreds, relayUrl: e.target.value })} />
                </div>
                <div className="form-group full" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>Leave blank to post free via WhatsApp Web Share.</span>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={savingWa}>
                    {savingWa ? 'Saving...' : 'Save WhatsApp Key'}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label style={{ margin: 0 }}>Select {channel.toUpperCase()} Groups &amp; Chats</label>
              {channel === 'whatsapp' && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAddWaGroup(v => !v)}>
                  <Plus size={13} /> Add Group / Chat
                </button>
              )}
            </div>
            {channel === 'whatsapp' && showAddWaGroup && (
              <form onSubmit={handleQuickAddWaGroup} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder="Group / Chat Name"
                  value={newWaGroup.name}
                  onChange={e => setNewWaGroup({ ...newWaGroup, name: e.target.value })}
                  style={{ flex: 1, minWidth: 150 }}
                  required
                />
                <input
                  type="text"
                  placeholder="+919876543210, +91..."
                  value={newWaGroup.targets}
                  onChange={e => setNewWaGroup({ ...newWaGroup, targets: e.target.value })}
                  style={{ flex: 1, minWidth: 150 }}
                  required
                />
                <button type="submit" className="btn btn-success btn-sm">Add</button>
              </form>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto', padding: 4 }}>
              {channelGroups.map(g => (
                <label
                  key={g.id}
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px',
                    border: `1px solid ${selectedGroupIds.includes(g.id) ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 8, background: selectedGroupIds.includes(g.id) ? 'var(--primary-soft)' : 'var(--surface-alt)',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedGroupIds.includes(g.id)}
                    onChange={() => toggleGroup(g.id)}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text)' }}>{g.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>
                      {g.group_type.toUpperCase()} · {g.targets.length} target(s): {g.targets.slice(0, 2).join(', ')}{g.targets.length > 2 ? '...' : ''}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Additional Individual {channel === 'email' ? 'Email Addresses' : channel === 'whatsapp' ? 'WhatsApp Numbers (+91...)' : 'Telegram Chat IDs'} (comma or newline separated)</label>
            <textarea
              rows={2}
              placeholder={channel === 'email' ? 'mentor@mlritm.ac.in, lead@mlritm.ac.in' : '+919876543210'}
              value={customRecipientsText}
              onChange={e => setCustomRecipientsText(e.target.value)}
            />
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <h3>2. Preview, Approve &amp; Send</h3>
            {formUrl && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => navigator.clipboard.writeText(formUrl)}
              >
                <Copy size={13} /> Copy Student Form Link
              </button>
            )}
          </div>

          {channel === 'email' && (
            <div className="form-group">
              <label>Email Subject</label>
              <input type="text" value={subject} onChange={e => setSubject(e.target.value)} />
            </div>
          )}

          <div className="form-group">
            <label>Announcement Preview (includes Direct Student IIC Interest Form link)</label>
            <textarea rows={12} value={messageBody} onChange={e => setMessageBody(e.target.value)} />
          </div>

          <label style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
            borderRadius: 8, background: '#fef3c7', border: '1px solid #fde68a', cursor: 'pointer', color: '#78350f'
          }}>
            <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
            <span>
              <strong>Admin Approval Confirmation:</strong> I have reviewed the selected recipient groups and message preview and approve sending.
            </span>
          </label>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={!confirmed || sending || !opportunityId}
              onClick={() => handleSend(false)}
            >
              <Send size={15} /> {sending ? 'Sending...' : `Approve & Send via ${channel.toUpperCase()}`}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={!confirmed || sending || !opportunityId}
              onClick={() => handleSend(true)}
            >
              Queue Scheduled
            </button>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="card-header" style={{ padding: '16px 20px 0' }}>
          <h3>Communication &amp; Receivers Delivery Log</h3>
        </div>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Date / Time</th>
                <th>Opportunity</th>
                <th>Channel</th>
                <th>Receivers (Email / WhatsApp)</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Delivery Summary</th>
                <th>Controls</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: 'var(--text-subtle)' }}>No circulation records yet.</td></tr>
              ) : logs.map(l => (
                <tr key={l.id}>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{(l.sent_at || l.created_at || '').replace('T', ' ').slice(0, 16)}</td>
                  <td style={{ fontWeight: 600 }}>{l.opportunity_title}</td>
                  <td style={{ textTransform: 'capitalize' }}>{l.channel}</td>
                  <td style={{ fontSize: 12, maxWidth: 280 }}>
                    {l.recipient_groups?.length > 0 && (
                      <div style={{ fontWeight: 600, marginBottom: 2 }}>{l.recipient_groups.join(', ')}</div>
                    )}
                    <div style={{ color: 'var(--text-subtle)' }}>
                      {l.recipient_targets?.length ? l.recipient_targets.join(', ') : '—'}
                    </div>
                  </td>
                  <td><StatusBadge status={l.mode} /></td>
                  <td><StatusBadge status={l.status} /></td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 260 }}>{l.delivery_summary}</td>
                  <td>
                    {(l.status === 'scheduled' || l.status === 'paused') && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        {l.status === 'scheduled' && (
                          <button className="btn btn-outline btn-sm" onClick={() => updateLogStatus(l.id, 'paused')}>
                            <PauseCircle size={13} /> Pause
                          </button>
                        )}
                        <button className="btn btn-danger btn-sm" onClick={() => updateLogStatus(l.id, 'cancelled')}>
                          <XCircle size={13} /> Cancel
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

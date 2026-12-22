import React, { useEffect, useState } from 'react';
import { Mail, RefreshCw, KeyRound, CheckCircle2, AlertTriangle, Filter, Users, Plus, Download, ExternalLink } from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function GmailSyncPage({ onImported }) {
  const [status, setStatus] = useState(null);
  const [gmailUser, setGmailUser] = useState('iic@mlritm.ac.in');
  const [appPassword, setAppPassword] = useState('');
  const [activationDate, setActivationDate] = useState('2026-12-03');
  const [savingCreds, setSavingCreds] = useState(false);

  const [syncResult, setSyncResult] = useState(null);
  const [testResult, setTestResult] = useState(null);
  const [simResult, setSimResult] = useState(null);
  const [simError, setSimError] = useState('');
  const [busy, setBusy] = useState(false);

  // Live Email Inbox Viewer + Event Filter
  const [mailData, setMailData] = useState({ mode: 'demo', messages: [] });
  const [eventOnly, setEventOnly] = useState(true);
  const [mailSearch, setMailSearch] = useState('');
  const [loadingMails, setLoadingMails] = useState(false);

  // Discovered HOD / Mailing Groups from Email
  const [discovered, setDiscovered] = useState([]);
  const [selectedDiscovered, setSelectedDiscovered] = useState([]);
  const [groupSaveMsg, setGroupSaveMsg] = useState('');

  async function loadStatus() {
    const s = await api('/api/opportunities/gmail/status');
    setStatus(s);
    if (s.user) setGmailUser(s.user);
    if (s.activationDate) setActivationDate(s.activationDate);
  }

  async function loadMessages(onlyEvents = eventOnly) {
    setLoadingMails(true);
    try {
      const res = await api(`/api/opportunities/gmail/messages?eventOnly=${onlyEvents}`);
      setMailData(res);
    } finally {
      setLoadingMails(false);
    }
  }

  useEffect(() => {
    loadStatus().catch(() => {});
  }, []);

  useEffect(() => {
    loadMessages(eventOnly);
  }, [eventOnly]);

  async function handleSaveGmailCreds(e) {
    e.preventDefault();
    setSavingCreds(true);
    setTestResult(null);
    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        body: {
          gmail_user: gmailUser.trim(),
          gmail_app_password: appPassword.trim(),
          gmail_activation_date: activationDate
        }
      });
      await loadStatus();
      const test = await api('/api/opportunities/gmail/test', { method: 'POST' });
      setTestResult(test);
      if (test.ok) {
        setAppPassword('');
        loadMessages(eventOnly);
      }
    } catch (err) {
      setTestResult({ ok: false, message: err.message });
    } finally {
      setSavingCreds(false);
    }
  }

  async function handleSync() {
    setBusy(true);
    setSyncResult(null);
    try {
      const res = await api('/api/opportunities/gmail/sync', { method: 'POST' });
      setSyncResult(res);
      loadMessages(eventOnly);
      if (res.imported > 0 && onImported) onImported();
    } finally {
      setBusy(false);
    }
  }

  async function handleImportSingleMail(msg) {
    setSimError('');
    setSimResult(null);
    try {
      const res = await api('/api/opportunities/gmail/simulate', {
        method: 'POST',
        body: {
          subject: msg.subject,
          sender: msg.from,
          receivedAt: msg.date,
          body: msg.body
        }
      });
      setSimResult(res);
      loadMessages(eventOnly);
      if (onImported) onImported();
    } catch (err) {
      setSimError(err.message);
    }
  }

  async function handleDiscoverGroups() {
    setGroupSaveMsg('');
    const res = await api('/api/opportunities/gmail/discover-groups', { method: 'POST' });
    setDiscovered(res.discovered || []);
    setSelectedDiscovered((res.discovered || []).filter(d => d.isHod).map(d => d.email));
  }

  async function handleSaveDiscoveredGroup() {
    if (!selectedDiscovered.length) return;
    await api('/api/admin/groups', {
      method: 'POST',
      body: {
        name: `Gmail HOD Group (${new Date().toISOString().slice(0, 10)})`,
        channel: 'email',
        group_type: 'hod',
        department: 'ALL',
        program: 'ALL',
        targets: selectedDiscovered,
        description: 'Discovered from iic@mlritm.ac.in Gmail'
      }
    });
    setGroupSaveMsg(`Saved ${selectedDiscovered.length} email(s) as an HOD Email Group in WhatsApp & Email Send.`);
  }

  const visibleMessages = (mailData.messages || []).filter(m =>
    !mailSearch ||
    m.subject.toLowerCase().includes(mailSearch.toLowerCase()) ||
    m.from.toLowerCase().includes(mailSearch.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Step 1: Enter 16-Digit Google App Password right here */}
      <div className="card" style={{ borderColor: '#bfdbfe', background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)' }}>
        <div className="card-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={18} color="#1e3a8a" /> Step 1: Enter Your 16-Digit Gmail App Password
          </h3>
          {status && <StatusBadge status={status.status} />}
        </div>

        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 0 }}>
          Google Account → Security → 2-Step Verification → App Passwords → generate a 16-character code and paste it below to load live emails from <strong>{gmailUser}</strong>.
        </p>

        <form onSubmit={handleSaveGmailCreds} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="form-group">
            <label>Gmail Address</label>
            <input type="email" value={gmailUser} onChange={e => setGmailUser(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>16-Digit Google App Password</label>
            <input
              type="password"
              placeholder={status?.configured ? 'Already saved (enter new 16-digit code to replace)' : 'xxxx xxxx xxxx xxxx'}
              value={appPassword}
              onChange={e => setAppPassword(e.target.value)}
              required={!status?.configured}
            />
          </div>
          <div className="form-group">
            <label>Read Emails From Date (No Old Mails)</label>
            <input type="date" value={activationDate} onChange={e => setActivationDate(e.target.value)} required />
          </div>
          <div className="form-group" style={{ flexDirection: 'row', gap: 8 }}>
            <button className="btn btn-primary" type="submit" disabled={savingCreds}>
              <Mail size={15} /> {savingCreds ? 'Connecting...' : 'Save & Connect Gmail'}
            </button>
          </div>
        </form>

        {testResult && (
          <div className={`alert ${testResult.ok ? 'alert-success' : 'alert-warning'}`} style={{ marginTop: 14 }}>
            <span>{testResult.message}</span>
          </div>
        )}
      </div>

      {/* Step 2: Live Event Emails with Extracted Event Details */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Filter size={17} color="#0284c7" /> Step 2: Live Event Emails ({mailData.mode === 'live' ? 'Live Inbox' : 'Demo Preview'})
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--text-subtle)' }}>
              Filtered to show event &amp; opportunity details only (or switch to All New Mails).
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="Search subject or sender..."
              value={mailSearch}
              onChange={e => setMailSearch(e.target.value)}
              style={{ width: 190 }}
            />
            <button
              type="button"
              className={`btn btn-sm ${eventOnly ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setEventOnly(true)}
            >
              Event Details Only
            </button>
            <button
              type="button"
              className={`btn btn-sm ${!eventOnly ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setEventOnly(false)}
            >
              All New Mails
            </button>
            <button className="btn btn-outline btn-sm" onClick={handleSync} disabled={busy}>
              <RefreshCw size={13} /> Sync Now
            </button>
            <button className="btn btn-outline btn-sm" onClick={handleDiscoverGroups} disabled={busy}>
              <Users size={13} /> Find HOD Groups
            </button>
          </div>
        </div>

        {syncResult && (
          <div className={`alert ${syncResult.ok ? 'alert-success' : 'alert-warning'}`} style={{ marginBottom: 14 }}>
            <span>
              {syncResult.message || `Scanned: ${syncResult.scanned} | Imported: ${syncResult.imported} | Duplicates skipped: ${syncResult.skippedDuplicates}`}
            </span>
          </div>
        )}
        {simError && (
          <div className="alert alert-danger" style={{ marginBottom: 14 }}>
            <AlertTriangle size={16} /> <span>{simError}</span>
          </div>
        )}
        {simResult && (
          <div className="alert alert-success" style={{ marginBottom: 14 }}>
            <CheckCircle2 size={16} />
            <span>Imported &ldquo;<strong>{simResult.opportunity.title}</strong>&rdquo; to Inbox &amp; Approval.</span>
          </div>
        )}

        {loadingMails ? (
          <p style={{ fontSize: 13, color: 'var(--text-subtle)' }}>Loading emails...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Sender</th>
                  <th>Email Subject</th>
                  <th>Extracted Event Details</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleMessages.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-subtle)' }}>No event emails match the filter.</td></tr>
                ) : visibleMessages.map(m => (
                  <tr key={m.messageId}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{(m.date || '').slice(0, 10)}</td>
                    <td style={{ fontSize: 12 }}>{m.from}</td>
                    <td style={{ maxWidth: 260 }}>
                      <div style={{ fontWeight: 700 }}>{m.subject}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>{m.snippet}</div>
                    </td>
                    <td style={{ fontSize: 12, minWidth: 240 }}>
                      {m.eventDetails ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <div><StatusBadge status="success" label={m.eventDetails.category} /></div>
                          <div><strong>Organizer:</strong> {m.eventDetails.organizer || '—'}</div>
                          <div><strong>Deadline:</strong> {m.eventDetails.registration_deadline || '—'} · <strong>Event:</strong> {m.eventDetails.event_date || '—'}</div>
                          <div><strong>Benefits:</strong> {m.eventDetails.benefits || '—'}</div>
                          {m.eventDetails.official_url && (
                            <a href={m.eventDetails.official_url} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              Official Link <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      ) : (
                        <StatusBadge status="neutral" label="General / Non-Event" />
                      )}
                    </td>
                    <td>
                      {m.alreadyImported ? (
                        <StatusBadge status="info" label="In Inbox" />
                      ) : (
                        <button className="btn btn-primary btn-sm" onClick={() => handleImportSingleMail(m)}>
                          <Download size={13} /> Import
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Discovered HOD / Mailing Groups */}
      {discovered.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3>HOD &amp; Institutional Email Addresses Found in Gmail</h3>
            <button className="btn btn-success btn-sm" onClick={handleSaveDiscoveredGroup} disabled={!selectedDiscovered.length}>
              <Plus size={14} /> Save Selected as HOD Group ({selectedDiscovered.length})
            </button>
          </div>
          {groupSaveMsg && <div className="alert alert-success" style={{ marginBottom: 12 }}>{groupSaveMsg}</div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {discovered.map(d => (
              <label key={d.email} style={{
                display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px',
                borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface-alt)', cursor: 'pointer', fontSize: 12.5
              }}>
                <input
                  type="checkbox"
                  checked={selectedDiscovered.includes(d.email)}
                  onChange={() => setSelectedDiscovered(prev => prev.includes(d.email) ? prev.filter(x => x !== d.email) : [...prev, d.email])}
                />
                <span><strong>{d.email}</strong> ({d.label})</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

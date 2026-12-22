import React, { useEffect, useState } from 'react';
import { Users, CalendarCheck2, Mail, Bell, PauseCircle, PlayCircle, XCircle, RefreshCw, Copy, ExternalLink, Edit3 } from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function ParticipationPage({ user, onFollowupSent }) {
  const isSuper = user?.role === 'super_admin';
  const [events, setEvents] = useState([]);
  const [followups, setFollowups] = useState([]);
  const [expandedOppId, setExpandedOppId] = useState(null);
  const [editingFollowup, setEditingFollowup] = useState(null);
  const [toast, setToast] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function load() {
    const [pRes, fRes] = await Promise.all([
      api('/api/tracking/participation'),
      api('/api/tracking/followups')
    ]);
    setEvents(pRes.events);
    setFollowups(fRes.followups);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCheckNow() {
    const res = await api('/api/tracking/followups/check-now', { method: 'POST' });
    setToast(res.message);
    load();
  }

  async function handleApproveSend(id) {
    setBusyId(id);
    try {
      const res = await api(`/api/tracking/followups/${id}/approve-send`, { method: 'POST' });
      setToast(res.message);
      load();
      if (onFollowupSent) onFollowupSent();
    } catch (err) {
      setToast(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemind(id) {
    setBusyId(id);
    try {
      const res = await api(`/api/tracking/followups/${id}/remind`, { method: 'POST' });
      setToast(res.message);
      load();
    } catch (err) {
      setToast(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleFollowupStatus(id, status) {
    await api(`/api/tracking/followups/${id}/status`, { method: 'POST', body: { status } });
    setToast(`Follow-up batch marked ${status}.`);
    load();
  }

  async function handleSaveTemplate(e) {
    e.preventDefault();
    await api(`/api/tracking/followups/${editingFollowup.id}`, {
      method: 'PUT',
      body: {
        email_subject: editingFollowup.email_subject,
        email_body: editingFollowup.email_body
      }
    });
    setEditingFollowup(null);
    setToast('Follow-up email template updated.');
    load();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {toast && (
        <div className="alert alert-info" style={{ justifyContent: 'space-between' }}>
          <span>{toast}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setToast('')}>Dismiss</button>
        </div>
      )}

      {/* Event-wise Participation Table */}
      <div className="card" style={{ padding: 0 }}>
        <div className="card-header" style={{ padding: '18px 20px 10px' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={18} color="#1e3a8a" /> Event-wise Student Participation Tracking
          </h3>
        </div>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Competition / Event</th>
                <th>Event Date</th>
                <th>Status</th>
                <th>Interested</th>
                <th>Individuals / Teams</th>
                <th>Departments &amp; Programs</th>
                <th>Mentors</th>
                <th>Reports</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {events.map(ev => (
                <React.Fragment key={ev.opportunity.id}>
                  <tr>
                    <td>
                      <div style={{ fontWeight: 700 }}>{ev.opportunity.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>{ev.opportunity.organizer}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{ev.opportunity.event_date || '—'}</td>
                    <td>
                      <StatusBadge status={ev.completionStatus === 'Completed' ? 'success' : 'info'} label={ev.completionStatus} />
                    </td>
                    <td style={{ fontWeight: 700 }}>{ev.totalRegistered}</td>
                    <td style={{ fontSize: 12 }}>
                      {ev.individualCount} Ind · {ev.teamCount} Team(s)
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {Object.entries(ev.byDepartment).map(([d, c]) => `${d}:${c}`).join(', ') || '—'}
                      {Object.keys(ev.byProgram).length > 0 && (
                        <div style={{ color: 'var(--text-subtle)' }}>
                          ({Object.entries(ev.byProgram).map(([p, c]) => `${p}:${c}`).join(', ')})
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: 12 }}>{ev.facultyMentors.join(', ') || '—'}</td>
                    <td style={{ fontWeight: 700 }}>{ev.achievementCount} / {ev.totalRegistered}</td>
                    <td>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => setExpandedOppId(expandedOppId === ev.opportunity.id ? null : ev.opportunity.id)}
                      >
                        {expandedOppId === ev.opportunity.id ? 'Hide' : `Students (${ev.students.length})`}
                      </button>
                    </td>
                  </tr>
                  {expandedOppId === ev.opportunity.id && (
                    <tr>
                      <td colSpan={9} style={{ background: '#f8fafc', padding: 14 }}>
                        {ev.students.length === 0 ? (
                          <div style={{ fontSize: 13, color: 'var(--text-subtle)' }}>No students have registered interest for this competition yet.</div>
                        ) : (
                          <table style={{ background: '#fff', border: '1px solid var(--border)' }}>
                            <thead>
                              <tr>
                                <th>Student</th>
                                <th>Roll No</th>
                                <th>Program / Dept</th>
                                <th>Type / Team</th>
                                <th>Mentor</th>
                                <th>Unique Achievement Link</th>
                              </tr>
                            </thead>
                            <tbody>
                              {ev.students.map(s => {
                                const achUrl = `${window.location.origin}/achievement/${s.achievement_token}`;
                                return (
                                  <tr key={s.id}>
                                    <td>
                                      <div style={{ fontWeight: 600 }}>{s.full_name}</div>
                                      <div style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>{s.college_email} · {s.mobile_number}</div>
                                    </td>
                                    <td>{s.roll_number}</td>
                                    <td>{s.program} · {s.department} ({s.year_of_study})</td>
                                    <td>{s.participation_type}{s.team_name ? ` (${s.team_name}, ${s.team_size})` : ''}</td>
                                    <td>{s.faculty_mentor || '—'}</td>
                                    <td>
                                      <div style={{ display: 'flex', gap: 6 }}>
                                        <button className="btn btn-outline btn-sm" onClick={() => navigator.clipboard.writeText(achUrl)}>
                                          <Copy size={12} /> Copy Link
                                        </button>
                                        <a className="btn btn-ghost btn-sm" href={achUrl} target="_blank" rel="noreferrer">
                                          Open <ExternalLink size={12} />
                                        </a>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Automated Next-Day Post-Competition Follow-up Queue */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarCheck2 size={18} color="#15803d" /> Automatic Next-Day Follow-up Email Queue
            </h3>
            <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--text-subtle)' }}>
              Scheduled automatically for <strong>Event Date + 1 Day</strong>. Follow-ups are sent <strong>only</strong> to students who registered for that specific competition after Admin approval.
            </p>
          </div>
          {isSuper && (
            <button className="btn btn-outline btn-sm" onClick={handleCheckNow}>
              <RefreshCw size={13} /> Sync Schedule Now
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {followups.length === 0 ? (
            <p style={{ color: 'var(--text-subtle)', fontSize: 13 }}>No follow-up batches scheduled yet.</p>
          ) : followups.map(f => (
            <div key={f.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 16, background: 'var(--surface-alt)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 15 }}>{f.competition_name}</strong>
                    <StatusBadge status={f.status} />
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-subtle)', marginTop: 4 }}>
                    Event Date: <strong>{f.event_date}</strong> → Follow-up Date: <strong>{f.scheduled_date}</strong> ·
                    Targeted Participants: <strong>{f.recipients.length}</strong> ·
                    Submitted Reports: <strong>{f.submittedCount}/{f.recipients.length}</strong>
                  </div>
                </div>

                {isSuper && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="btn btn-outline btn-sm" onClick={() => setEditingFollowup({ ...f })}>
                      <Edit3 size={13} /> Review / Edit Email
                    </button>
                    {f.status !== 'sent' && f.status !== 'cancelled' && f.status !== 'paused' && (
                      <button
                        className="btn btn-success btn-sm"
                        disabled={busyId === f.id}
                        onClick={() => handleApproveSend(f.id)}
                      >
                        <Mail size={13} /> {busyId === f.id ? 'Sending...' : 'Approve & Send Follow-up'}
                      </button>
                    )}
                    {f.status === 'sent' && f.submittedCount < f.recipients.length && (
                      <button
                        className="btn btn-primary btn-sm"
                        disabled={busyId === f.id}
                        onClick={() => handleRemind(f.id)}
                      >
                        <Bell size={13} /> Resend Reminder ({f.recipients.length - f.submittedCount} pending)
                      </button>
                    )}
                    {f.status !== 'sent' && f.status !== 'cancelled' && (
                      f.status === 'paused' ? (
                        <button className="btn btn-outline btn-sm" onClick={() => handleFollowupStatus(f.id, 'pending_approval')}>
                          <PlayCircle size={13} /> Resume
                        </button>
                      ) : (
                        <button className="btn btn-outline btn-sm" onClick={() => handleFollowupStatus(f.id, 'paused')}>
                          <PauseCircle size={13} /> Pause
                        </button>
                      )
                    )}
                    {f.status !== 'sent' && f.status !== 'cancelled' && (
                      <button className="btn btn-danger btn-sm" onClick={() => handleFollowupStatus(f.id, 'cancelled')}>
                        <XCircle size={13} /> Cancel
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="table-wrap" style={{ background: '#fff' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Participant</th>
                      <th>Roll No &amp; Dept</th>
                      <th>Email</th>
                      <th>Delivery / Submission</th>
                      <th>Reminders</th>
                      <th>Achievement Form</th>
                    </tr>
                  </thead>
                  <tbody>
                    {f.recipients.map(r => (
                      <tr key={r.id}>
                        <td style={{ fontWeight: 600 }}>{r.student_name}</td>
                        <td>{r.roll_number} · {r.department}</td>
                        <td>{r.student_email}</td>
                        <td><StatusBadge status={r.has_submitted ? 'submitted' : r.status} /></td>
                        <td>{r.reminder_count}</td>
                        <td>
                          <a href={`/achievement/${r.token}`} target="_blank" rel="noreferrer" style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            Open Unique Form <ExternalLink size={11} />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>

      {editingFollowup && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="card-header">
              <h3>Review Follow-up Email Template</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditingFollowup(null)}>Close</button>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text-subtle)', marginTop: 0 }}>
              Placeholders <code>{'{{student_name}}'}</code> and <code>{'{{achievement_link}}'}</code> are automatically personalized per registered participant.
            </p>
            <form onSubmit={handleSaveTemplate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-group">
                <label>Email Subject</label>
                <input
                  type="text"
                  value={editingFollowup.email_subject}
                  onChange={e => setEditingFollowup({ ...editingFollowup, email_subject: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Email Body</label>
                <textarea
                  rows={8}
                  value={editingFollowup.email_body}
                  onChange={e => setEditingFollowup({ ...editingFollowup, email_body: e.target.value })}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditingFollowup(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Template</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

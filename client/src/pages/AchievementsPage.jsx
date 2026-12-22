import React, { useEffect, useState } from 'react';
import { Download, Unlock, Lock, FileText, Search } from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function AchievementsPage({ user }) {
  const isSuper = user?.role === 'super_admin';
  const [achievements, setAchievements] = useState([]);
  const [eventsList, setEventsList] = useState([]);
  const [mentorsList, setMentorsList] = useState([]);
  const [filters, setFilters] = useState({
    opportunityId: 'ALL',
    department: 'ALL',
    program: 'ALL',
    mentor: 'ALL',
    position: 'ALL',
    search: ''
  });

  function buildQueryString() {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'ALL') qs.set(k, v);
    });
    return qs.toString();
  }

  async function load() {
    const data = await api(`/api/achievements?${buildQueryString()}`);
    setAchievements(data.achievements);
    setEventsList(data.eventsList);
    setMentorsList(data.mentorsList);
  }

  useEffect(() => {
    load();
  }, [filters.opportunityId, filters.department, filters.program, filters.mentor, filters.position]);

  async function toggleEdit(id) {
    await api(`/api/achievements/${id}/toggle-edit`, { method: 'POST' });
    load();
  }

  const exportQuery = buildQueryString();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div>
            <h3 style={{ fontSize: 16 }}>Central Event-wise Achievement Sheet (18 Columns)</h3>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--text-subtle)' }}>
              Automatically populated when students submit post-competition achievement reports.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a className="btn btn-success btn-sm" href={`/api/achievements/export/xlsx?${exportQuery}`}>
              <Download size={14} /> Export Excel (.xlsx)
            </a>
            <a className="btn btn-outline btn-sm" href={`/api/achievements/export/csv?${exportQuery}`}>
              <Download size={14} /> Export CSV
            </a>
            <a className="btn btn-primary btn-sm" href={`/api/achievements/export/pdf?${exportQuery}`}>
              <FileText size={14} /> Export PDF
            </a>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: 200, flex: 1 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: '#94a3b8' }} />
            <input
              type="text"
              placeholder="Search student, roll no, project..."
              value={filters.search}
              onChange={e => setFilters({ ...filters, search: e.target.value })}
              onKeyDown={e => e.key === 'Enter' && load()}
              style={{ paddingLeft: 32 }}
            />
          </div>

          <select value={filters.opportunityId} onChange={e => setFilters({ ...filters, opportunityId: e.target.value })} style={{ width: 'auto' }}>
            <option value="ALL">All Competitions</option>
            {eventsList.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
          </select>

          <select value={filters.program} onChange={e => setFilters({ ...filters, program: e.target.value })} style={{ width: 'auto' }}>
            <option value="ALL">All Programs</option>
            <option value="B.Tech">B.Tech</option>
            <option value="M.Tech">M.Tech</option>
            <option value="MBA">MBA</option>
          </select>

          {isSuper && (
            <select value={filters.department} onChange={e => setFilters({ ...filters, department: e.target.value })} style={{ width: 'auto' }}>
              <option value="ALL">All Departments</option>
              {['CSE', 'CSM', 'CSD', 'CIVIL', 'EEE', 'ECE', 'MECH', 'CAD/CAM', 'ES', 'SE', 'MBA'].map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          )}

          <select value={filters.mentor} onChange={e => setFilters({ ...filters, mentor: e.target.value })} style={{ width: 'auto' }}>
            <option value="ALL">All Mentors</option>
            {mentorsList.map(m => <option key={m} value={m}>{m}</option>)}
          </select>

          <select value={filters.position} onChange={e => setFilters({ ...filters, position: e.target.value })} style={{ width: 'auto' }}>
            <option value="ALL">All Positions</option>
            {['Winner', 'First Runner-up', 'Second Runner-up', 'Finalist', 'Participant', 'Other'].map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <button className="btn btn-outline" onClick={load}>Apply</button>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Competition Name</th>
                <th>Student Name</th>
                <th>Roll Number</th>
                <th>Program</th>
                <th>Department</th>
                <th>Year</th>
                <th>Team Name</th>
                <th>Faculty Mentor</th>
                <th>Participation Status</th>
                <th>Qualification Status</th>
                <th>Award / Achievement</th>
                <th>Position</th>
                <th>Project Title</th>
                <th>Description of Achievement</th>
                <th>Skills Gained</th>
                <th>Certificate / Evidence</th>
                <th>Submission Date</th>
                {isSuper && <th>Correction</th>}
              </tr>
            </thead>
            <tbody>
              {achievements.length === 0 ? (
                <tr><td colSpan={isSuper ? 19 : 18} style={{ textAlign: 'center', padding: 28, color: 'var(--text-subtle)' }}>No achievement reports match these filters.</td></tr>
              ) : achievements.map((a, idx) => (
                <tr key={a.id}>
                  <td>{idx + 1}</td>
                  <td style={{ fontWeight: 600, minWidth: 180 }}>{a.competition_name}</td>
                  <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{a.student_name}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{a.roll_number}</td>
                  <td>{a.program}</td>
                  <td>{a.department}</td>
                  <td>{a.year_of_study || '—'}</td>
                  <td>{a.team_name || 'Individual'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{a.faculty_mentor || '—'}</td>
                  <td>
                    <StatusBadge status={a.participated === 'Yes' ? 'success' : 'neutral'} label={a.participated === 'Yes' ? 'Participated' : 'Did Not Participate'} />
                  </td>
                  <td>
                    <StatusBadge status={a.qualified_next_round === 'Yes' ? 'info' : 'neutral'} label={a.qualified_next_round === 'Yes' ? 'Qualified' : 'No'} />
                  </td>
                  <td>{a.won_award === 'Yes' ? (a.prize_award || a.achievement_category || 'Award Won') : 'None'}</td>
                  <td><span className={`badge ${a.won_award === 'Yes' ? 'badge-success' : 'badge-neutral'}`}>{a.position}</span></td>
                  <td style={{ minWidth: 150 }}>{a.project_title || '—'}</td>
                  <td style={{ minWidth: 220, fontSize: 12 }}>{a.brief_description || a.key_outcomes || '—'}</td>
                  <td style={{ minWidth: 150, fontSize: 12 }}>{a.skills_gained || '—'}</td>
                  <td style={{ minWidth: 160, fontSize: 12 }}>
                    {a.documents?.length ? a.documents.map((d, i) => (
                      <div key={i}>
                        {d.filename ? (
                          <a href={`/api/achievements/file/${encodeURIComponent(d.filename)}`} target="_blank" rel="noreferrer">
                            {d.originalName}
                          </a>
                        ) : (
                          <span>{d.originalName}</span>
                        )}
                      </div>
                    )) : 'None'}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{(a.submitted_at || '').slice(0, 10)}</td>
                  {isSuper && (
                    <td>
                      <button
                        className={`btn btn-sm ${a.allow_edit ? 'btn-success' : 'btn-outline'}`}
                        onClick={() => toggleEdit(a.id)}
                        title="Enable or lock student edit correction"
                      >
                        {a.allow_edit ? <><Unlock size={12} /> Unlocked</> : <><Lock size={12} /> Locked</>}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

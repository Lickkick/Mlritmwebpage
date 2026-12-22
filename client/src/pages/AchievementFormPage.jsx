import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Upload, AlertCircle, Lock } from 'lucide-react';
import { api } from '../api';

export default function AchievementFormPage() {
  const { token } = useParams();
  const [context, setContext] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmationMsg, setConfirmationMsg] = useState('');

  const [form, setForm] = useState({
    student_name: '',
    roll_number: '',
    department: '',
    program: '',
    college_email: '',
    mobile_number: '',
    competition_name: '',
    organizer: '',
    event_date: '',
    participation_type: 'Individual',
    team_name: '',
    faculty_mentor: '',
    participated: 'Yes',
    qualified_next_round: 'No',
    won_award: 'No',
    achievement_category: '',
    prize_award: '',
    position: 'Participant',
    project_title: '',
    brief_description: '',
    skills_gained: '',
    challenges_faced: '',
    key_outcomes: ''
  });

  const [files, setFiles] = useState({
    certificate: null,
    awardPhoto: null,
    projectPhoto: null,
    resultScreenshot: null,
    otherDocs: null
  });

  useEffect(() => {
    api(`/api/forms/achievement/${token}`)
      .then(d => {
        setContext(d);
        const r = d.registration;
        const e = d.existingSubmission;
        setForm({
          student_name: e?.student_name || r.full_name || '',
          roll_number: e?.roll_number || r.roll_number || '',
          department: e?.department || r.department || '',
          program: e?.program || r.program || '',
          college_email: e?.college_email || r.college_email || '',
          mobile_number: e?.mobile_number || r.mobile_number || '',
          competition_name: e?.competition_name || r.competition_name || '',
          organizer: e?.organizer || r.organizer || '',
          event_date: e?.event_date || r.event_date || '',
          participation_type: e?.participation_type || r.participation_type || 'Individual',
          team_name: e?.team_name ?? r.team_name ?? '',
          faculty_mentor: e?.faculty_mentor ?? r.faculty_mentor ?? '',
          participated: e?.participated || 'Yes',
          qualified_next_round: e?.qualified_next_round || 'No',
          won_award: e?.won_award || 'No',
          achievement_category: e?.achievement_category || '',
          prize_award: e?.prize_award || '',
          position: e?.position || 'Participant',
          project_title: e?.project_title || '',
          brief_description: e?.brief_description || '',
          skills_gained: e?.skills_gained || '',
          challenges_faced: e?.challenges_faced || '',
          key_outcomes: e?.key_outcomes || ''
        });
      })
      .catch(err => setLoadError(err.message));
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v ?? ''));
      Object.entries(files).forEach(([field, fileList]) => {
        if (fileList) {
          Array.from(fileList).forEach(f => fd.append(field, f));
        }
      });

      const res = await api(`/api/forms/achievement/${token}`, {
        method: 'POST',
        body: fd
      });
      setConfirmationMsg(res.message);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) {
    return (
      <div className="public-page">
        <div className="public-container">
          <div className="card">
            <div className="alert alert-danger"><AlertCircle size={18} /> <span>{loadError}</span></div>
          </div>
        </div>
      </div>
    );
  }

  if (!context) {
    return (
      <div className="public-page">
        <div className="public-container">
          <div className="card">Loading your achievement reporting form...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="public-page">
      <div className="public-container">
        <div className="public-header">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.16)', padding: '5px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, marginBottom: 10 }}>
            <ShieldCheck size={14} /> IIC – MLRITM · Post-Competition Achievement Report
          </div>
          <h1>{form.competition_name}</h1>
          <p>Submit your participation outcome, project summary, awards, and certificates to update institutional IIC records.</p>
        </div>

        {confirmationMsg ? (
          <div className="card" style={{ textAlign: 'center', padding: 36 }}>
            <CheckCircle2 size={50} color="#15803d" style={{ marginBottom: 12 }} />
            <h2 style={{ fontSize: 21, marginBottom: 8 }}>{confirmationMsg}</h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-muted)', maxWidth: 520, margin: '0 auto' }}>
              Your response has been recorded in the central IIC – MLRITM Achievement Data Sheet. If you need to make a correction later, please contact the IIC Administrator to unlock edits.
            </p>
          </div>
        ) : !context.canSubmit ? (
          <div className="card" style={{ textAlign: 'center', padding: 32 }}>
            <Lock size={40} color="#475569" style={{ marginBottom: 10 }} />
            <h2 style={{ fontSize: 19, marginBottom: 8 }}>Achievement Report Already Submitted</h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
              Submitted on {(context.existingSubmission?.submitted_at || '').slice(0, 10)}. Only one submission is allowed unless the IIC Administrator enables corrections.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {submitError && (
              <div className="alert alert-danger"><AlertCircle size={16} /> <span>{submitError}</span></div>
            )}

            <div className="card">
              <div className="card-header"><h3>Student &amp; Competition Information</h3></div>
              <div className="form-grid">
                <div className="form-group"><label>Student Name</label><input type="text" value={form.student_name} onChange={e => setForm({ ...form, student_name: e.target.value })} required /></div>
                <div className="form-group"><label>Roll Number</label><input type="text" value={form.roll_number} onChange={e => setForm({ ...form, roll_number: e.target.value })} required /></div>
                <div className="form-group"><label>Program</label><input type="text" value={form.program} onChange={e => setForm({ ...form, program: e.target.value })} required /></div>
                <div className="form-group"><label>Department</label><input type="text" value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} required /></div>
                <div className="form-group"><label>College Email</label><input type="email" value={form.college_email} onChange={e => setForm({ ...form, college_email: e.target.value })} required /></div>
                <div className="form-group"><label>Mobile Number</label><input type="tel" value={form.mobile_number} onChange={e => setForm({ ...form, mobile_number: e.target.value })} required /></div>
                <div className="form-group full"><label>Competition Name</label><input type="text" value={form.competition_name} readOnly style={{ background: '#f1f5f9' }} /></div>
                <div className="form-group"><label>Organizer</label><input type="text" value={form.organizer} readOnly style={{ background: '#f1f5f9' }} /></div>
                <div className="form-group"><label>Event Date</label><input type="text" value={form.event_date} readOnly style={{ background: '#f1f5f9' }} /></div>
                <div className="form-group"><label>Participation Type</label><input type="text" value={form.participation_type} onChange={e => setForm({ ...form, participation_type: e.target.value })} /></div>
                <div className="form-group"><label>Team Name</label><input type="text" value={form.team_name} onChange={e => setForm({ ...form, team_name: e.target.value })} /></div>
                <div className="form-group full"><label>Faculty Mentor</label><input type="text" value={form.faculty_mentor} onChange={e => setForm({ ...form, faculty_mentor: e.target.value })} /></div>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h3>Achievement Information</h3></div>
              <div className="form-grid">
                <div className="form-group">
                  <label>Did you participate? *</label>
                  <select value={form.participated} onChange={e => setForm({ ...form, participated: e.target.value })}>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Did you qualify for the next round? *</label>
                  <select value={form.qualified_next_round} onChange={e => setForm({ ...form, qualified_next_round: e.target.value })}>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Did you win an award? *</label>
                  <select value={form.won_award} onChange={e => setForm({ ...form, won_award: e.target.value })}>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Position *</label>
                  <select value={form.position} onChange={e => setForm({ ...form, position: e.target.value })}>
                    {['Winner', 'First Runner-up', 'Second Runner-up', 'Finalist', 'Participant', 'Other'].map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Achievement Category</label>
                  <input type="text" placeholder="e.g., Best Hardware Prototype, CleanTech" value={form.achievement_category} onChange={e => setForm({ ...form, achievement_category: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Prize / Award Received</label>
                  <input type="text" placeholder="e.g., ₹50,000 Cash Prize + Trophy" value={form.prize_award} onChange={e => setForm({ ...form, prize_award: e.target.value })} />
                </div>
                <div className="form-group full">
                  <label>Project or Solution Title</label>
                  <input type="text" value={form.project_title} onChange={e => setForm({ ...form, project_title: e.target.value })} />
                </div>
                <div className="form-group full">
                  <label>Brief Description of the Work</label>
                  <textarea rows={3} value={form.brief_description} onChange={e => setForm({ ...form, brief_description: e.target.value })} />
                </div>
                <div className="form-group full">
                  <label>Skills &amp; Knowledge Gained</label>
                  <input type="text" value={form.skills_gained} onChange={e => setForm({ ...form, skills_gained: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Challenges Faced</label>
                  <textarea rows={2} value={form.challenges_faced} onChange={e => setForm({ ...form, challenges_faced: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Key Outcomes &amp; Achievements</label>
                  <textarea rows={2} value={form.key_outcomes} onChange={e => setForm({ ...form, key_outcomes: e.target.value })} />
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Upload size={17} /> Supporting Documents</h3>
              </div>
              <div className="form-grid">
                {[
                  { key: 'certificate', label: 'Certificate Upload (PDF/Image)' },
                  { key: 'awardPhoto', label: 'Award Photograph' },
                  { key: 'projectPhoto', label: 'Project Photograph' },
                  { key: 'resultScreenshot', label: 'Result Screenshot' },
                  { key: 'otherDocs', label: 'Other Supporting Documents' }
                ].map(item => (
                  <div className="form-group" key={item.key}>
                    <label>{item.label}</label>
                    <input
                      type="file"
                      multiple={item.key === 'otherDocs'}
                      onChange={e => setFiles({ ...files, [item.key]: e.target.files })}
                    />
                  </div>
                ))}
              </div>
            </div>

            <button className="btn btn-success" type="submit" disabled={submitting} style={{ padding: '13px 20px', fontSize: 15 }}>
              {submitting ? 'Submitting Achievement Report...' : 'Submit Achievement Report to IIC – MLRITM'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

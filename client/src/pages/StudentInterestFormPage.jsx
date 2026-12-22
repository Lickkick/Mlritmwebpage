import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Calendar, Award, Users, ShieldCheck, AlertCircle } from 'lucide-react';
import { api } from '../api';

export default function StudentInterestFormPage() {
  const { opportunityId } = useParams();
  const [opp, setOpp] = useState(null);
  const [programDepartments, setProgramDepartments] = useState({
    'B.Tech': ['CSE', 'CSM', 'CSD', 'CIVIL', 'EEE', 'ECE', 'MECH'],
    'M.Tech': ['CAD/CAM', 'ES', 'CSE', 'SE'],
    'MBA': ['MBA']
  });
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [countdown, setCountdown] = useState(4);

  const [form, setForm] = useState({
    full_name: '',
    roll_number: '',
    program: 'B.Tech',
    department: 'CSE',
    year_of_study: '3rd Year',
    mobile_number: '',
    college_email: '',
    participation_type: 'Individual',
    team_name: '',
    team_size: 2,
    faculty_mentor: '',
    dpdp_consent: false
  });

  useEffect(() => {
    api(`/api/forms/interest/${opportunityId}`)
      .then(d => {
        setOpp(d.opportunity);
        if (d.programDepartments) setProgramDepartments(d.programDepartments);
      })
      .catch(e => setLoadError(e.message));
  }, [opportunityId]);

  useEffect(() => {
    if (!submitted?.officialUrl) return;
    if (countdown <= 0) {
      window.location.href = submitted.officialUrl;
      return;
    }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [submitted, countdown]);

  function handleProgramChange(prog) {
    const depts = programDepartments[prog] || [];
    setForm({ ...form, program: prog, department: depts[0] || '' });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await api(`/api/forms/interest/${opportunityId}`, {
        method: 'POST',
        body: form
      });
      setSubmitted(res);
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

  if (!opp) {
    return (
      <div className="public-page">
        <div className="public-container">
          <div className="card">Loading opportunity details...</div>
        </div>
      </div>
    );
  }

  const depts = programDepartments[form.program] || [];

  return (
    <div className="public-page">
      <div className="public-container">
        <div className="public-header">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.16)', padding: '5px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, marginBottom: 10 }}>
            <ShieldCheck size={14} /> Institution&apos;s Innovation Council (IIC) · MLRITM
          </div>
          <h1>Student Institutional Interest Registration</h1>
          <p>Submit your MLRITM participation interest to proceed to the official external registration website.</p>
        </div>

        {/* Opportunity Brief */}
        <div className="card" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <span className="badge badge-info" style={{ marginBottom: 6 }}>{opp.category}</span>
              <h2 style={{ fontSize: 20 }}>{opp.title}</h2>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>Organized by {opp.organizer}</p>
            </div>
          </div>
          {opp.description && <p style={{ fontSize: 13.5, color: 'var(--text)', marginTop: 12 }}>{opp.description}</p>}
          <div className="grid-3" style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)', fontSize: 12.5 }}>
            <div><Calendar size={13} /> <strong>Deadline:</strong> {opp.registration_deadline || 'See official portal'}</div>
            <div><Calendar size={13} /> <strong>Event Date:</strong> {opp.event_date || 'TBA'}</div>
            <div><Award size={13} /> <strong>Benefits:</strong> {opp.benefits || 'Prizes & Certificates'}</div>
          </div>
        </div>

        {submitted ? (
          <div className="card" style={{ textAlign: 'center', padding: 32 }}>
            <CheckCircle2 size={48} color="#15803d" style={{ marginBottom: 12 }} />
            <h2 style={{ fontSize: 21, marginBottom: 8 }}>{submitted.message}</h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-muted)', maxWidth: 520, margin: '0 auto 20px' }}>
              Note: This records your institutional interest with IIC – MLRITM. Please complete your official team/individual registration on the external organizer portal now.
            </p>
            {submitted.officialUrl ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)' }}>
                  Redirecting to official event website in {countdown}s...
                </p>
                <a className="btn btn-primary" href={submitted.officialUrl}>
                  Proceed to Official Registration Website <ExternalLink size={15} />
                </a>
              </div>
            ) : (
              <p style={{ fontSize: 13, color: 'var(--text-subtle)' }}>No external registration URL was attached to this opportunity.</p>
            )}
          </div>
        ) : (
          <div className="card">
            <div className="alert alert-info" style={{ marginBottom: 16 }}>
              <Users size={16} style={{ flexShrink: 0 }} />
              <span>
                Submitting this form records your IIC institutional interest and unlocks next-day competition support. Do not enter external registration IDs here.
              </span>
            </div>

            {submitError && (
              <div className="alert alert-danger" style={{ marginBottom: 16 }}>
                <AlertCircle size={16} /> <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="form-grid">
              <div className="form-group full">
                <label>Opportunity Name</label>
                <input type="text" value={opp.title} readOnly style={{ background: '#f1f5f9', fontWeight: 600 }} />
              </div>

              <div className="form-group">
                <label>Student Full Name *</label>
                <input type="text" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required />
              </div>

              <div className="form-group">
                <label>Roll Number *</label>
                <input type="text" placeholder="e.g., 23R21A0501" value={form.roll_number} onChange={e => setForm({ ...form, roll_number: e.target.value })} required />
              </div>

              <div className="form-group">
                <label>Program *</label>
                <select value={form.program} onChange={e => handleProgramChange(e.target.value)}>
                  {Object.keys(programDepartments).map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label>Department / Specialization *</label>
                <select value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}>
                  {depts.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label>Year of Study *</label>
                <select value={form.year_of_study} onChange={e => setForm({ ...form, year_of_study: e.target.value })}>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>
              </div>

              <div className="form-group">
                <label>Mobile Number *</label>
                <input type="tel" placeholder="10-digit mobile number" value={form.mobile_number} onChange={e => setForm({ ...form, mobile_number: e.target.value })} required />
              </div>

              <div className="form-group full">
                <label>College Email ID *</label>
                <input type="email" placeholder="rollno@mlritm.ac.in" value={form.college_email} onChange={e => setForm({ ...form, college_email: e.target.value })} required />
              </div>

              <div className="form-group">
                <label>Participation Type *</label>
                <select value={form.participation_type} onChange={e => setForm({ ...form, participation_type: e.target.value })}>
                  <option value="Individual">Individual</option>
                  <option value="Team">Team</option>
                </select>
              </div>

              <div className="form-group">
                <label>Faculty Mentor (if applicable)</label>
                <input type="text" placeholder="Dr. / Prof. Name" value={form.faculty_mentor} onChange={e => setForm({ ...form, faculty_mentor: e.target.value })} />
              </div>

              {form.participation_type === 'Team' && (
                <>
                  <div className="form-group">
                    <label>Team Name *</label>
                    <input type="text" value={form.team_name} onChange={e => setForm({ ...form, team_name: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>Team Size *</label>
                    <input type="number" min={2} max={10} value={form.team_size} onChange={e => setForm({ ...form, team_size: e.target.value })} required />
                  </div>
                </>
              )}

              <div className="form-group full">
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border)', cursor: 'pointer', fontWeight: 500 }}>
                  <input
                    type="checkbox"
                    checked={form.dpdp_consent}
                    onChange={e => setForm({ ...form, dpdp_consent: e.target.checked })}
                    required
                    style={{ marginTop: 3 }}
                  />
                  <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    I consent to IIC – MLRITM collecting and processing my institutional details (name, roll number, email, phone) for event coordination and post-competition achievement follow-up in accordance with India&apos;s DPDP Act.
                  </span>
                </label>
              </div>

              <div className="form-group full" style={{ marginTop: 6 }}>
                <button className="btn btn-primary" type="submit" disabled={submitting} style={{ padding: '12px 18px', fontSize: 14 }}>
                  {submitting ? 'Recording Details...' : 'Submit IIC Interest & Proceed to Official Website'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

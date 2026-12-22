import React, { useEffect, useState } from 'react';
import { Linkedin, Sparkles, Upload, AlertTriangle, CheckCircle2, Save } from 'lucide-react';
import { api } from '../api';

export default function LinkedInInputPage({ onSaved }) {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    linkedinUrl: '',
    manualTitle: '',
    manualOrganizer: '',
    manualRegistrationLink: '',
    pastedText: ''
  });
  const [screenshot, setScreenshot] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parseNote, setParseNote] = useState(null);
  const [duplicate, setDuplicate] = useState(null);
  const [extracted, setExtracted] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/opportunities/categories').then(d => setCategories(d.categories)).catch(() => {});
  }, []);

  async function handleExtract(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setParseNote(null);
    setDuplicate(null);
    setParsing(true);
    try {
      const res = await api('/api/opportunities/linkedin/parse', {
        method: 'POST',
        body: form
      });
      setExtracted({
        ...res.extracted,
        linkedin_url: form.linkedinUrl,
        raw_content: form.pastedText
      });
      setDuplicate(res.duplicate);
      if (res.publicMeta && !res.publicMeta.accessible && res.publicMeta.reason) {
        setParseNote(res.publicMeta.reason);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setParsing(false);
    }
  }

  async function handleSaveToInbox(e) {
    e.preventDefault();
    if (!extracted?.title) return;
    setError('');
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(extracted).forEach(([k, v]) => fd.append(k, v ?? ''));
      if (screenshot) fd.append('screenshot', screenshot);
      if (duplicate) fd.append('ignoreDuplicate', 'true');

      const res = await api('/api/opportunities/linkedin/save', {
        method: 'POST',
        body: fd
      });
      setMessage(`Saved "${res.opportunity.title}" to Opportunity Inbox for Admin Review.`);
      setExtracted(null);
      setForm({ linkedinUrl: '', manualTitle: '', manualOrganizer: '', manualRegistrationLink: '', pastedText: '' });
      setScreenshot(null);
      if (onSaved) onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {message && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} /> <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="alert alert-danger">
          <AlertTriangle size={16} /> <span>{error}</span>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Linkedin size={18} color="#0a66c2" /> Step 1: Paste Website or LinkedIn Link
            </h3>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-subtle)', marginTop: 0 }}>
            Paste any competition website link or public LinkedIn post URL. Students will ONLY receive the gated IIC form link and will unlock the official website after submitting their details.
          </p>

          <form onSubmit={handleExtract} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label>Competition Website URL or LinkedIn Post URL</label>
              <input
                type="url"
                placeholder="https://... (website or LinkedIn post link)"
                value={form.linkedinUrl}
                onChange={e => setForm({ ...form, linkedinUrl: e.target.value })}
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label>Opportunity Title (optional manual override)</label>
                <input
                  type="text"
                  placeholder="e.g., Flipkart GRiD 7.0"
                  value={form.manualTitle}
                  onChange={e => setForm({ ...form, manualTitle: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Organizer (optional)</label>
                <input
                  type="text"
                  placeholder="e.g., Flipkart"
                  value={form.manualOrganizer}
                  onChange={e => setForm({ ...form, manualOrganizer: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Official Registration Link (optional)</label>
              <input
                type="url"
                placeholder="https://..."
                value={form.manualRegistrationLink}
                onChange={e => setForm({ ...form, manualRegistrationLink: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Fallback: Paste LinkedIn Post Text</label>
              <textarea
                rows={4}
                placeholder="If LinkedIn restricts public fetch, paste the post caption/details here for AI extraction..."
                value={form.pastedText}
                onChange={e => setForm({ ...form, pastedText: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Fallback: Upload Post Screenshot (PNG/JPG)</label>
              <label style={{
                border: '1px dashed var(--border-strong)', borderRadius: 8, padding: '12px 14px',
                display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', background: 'var(--surface-alt)'
              }}>
                <Upload size={16} />
                <span style={{ fontSize: 13 }}>{screenshot ? screenshot.name : 'Choose screenshot file (optional)'}</span>
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => setScreenshot(e.target.files?.[0] || null)} />
              </label>
            </div>

            <button className="btn btn-primary" type="submit" disabled={parsing}>
              <Sparkles size={15} /> {parsing ? 'Extracting Opportunity Details...' : 'Extract & Preview Opportunity'}
            </button>
          </form>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Step 2: Verify Extracted Record &amp; Save</h3>
          </div>

          {parseNote && (
            <div className="alert alert-warning" style={{ marginBottom: 14 }}>
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <span>{parseNote}</span>
            </div>
          )}

          {duplicate && (
            <div className="alert alert-warning" style={{ marginBottom: 14 }}>
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <span>
                Possible duplicate of <strong>#{duplicate.id}: {duplicate.title}</strong> ({duplicate.source}). Verify before saving.
              </span>
            </div>
          )}

          {!extracted ? (
            <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: 13.5 }}>
              Run &ldquo;Extract &amp; Preview Opportunity&rdquo; on the left to inspect AI-extracted fields before saving to the Opportunity Inbox.
            </div>
          ) : (
            <form onSubmit={handleSaveToInbox} className="form-grid">
              <div className="form-group full">
                <label>Opportunity Title *</label>
                <input type="text" value={extracted.title} onChange={e => setExtracted({ ...extracted, title: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Organizer</label>
                <input type="text" value={extracted.organizer} onChange={e => setExtracted({ ...extracted, organizer: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Category</label>
                <select value={extracted.category} onChange={e => setExtracted({ ...extracted, category: e.target.value })}>
                  {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Registration Deadline</label>
                <input type="date" value={extracted.registration_deadline || ''} onChange={e => setExtracted({ ...extracted, registration_deadline: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Event Date</label>
                <input type="date" value={extracted.event_date || ''} onChange={e => setExtracted({ ...extracted, event_date: e.target.value })} />
              </div>
              <div className="form-group full">
                <label>Official Registration Link</label>
                <input type="url" value={extracted.official_url || ''} onChange={e => setExtracted({ ...extracted, official_url: e.target.value })} />
              </div>
              <div className="form-group full">
                <label>Eligibility</label>
                <input type="text" value={extracted.eligibility || ''} onChange={e => setExtracted({ ...extracted, eligibility: e.target.value })} />
              </div>
              <div className="form-group full">
                <label>Benefits / Prizes</label>
                <input type="text" value={extracted.benefits || ''} onChange={e => setExtracted({ ...extracted, benefits: e.target.value })} />
              </div>
              <div className="form-group full">
                <label>Description</label>
                <textarea rows={3} value={extracted.description || ''} onChange={e => setExtracted({ ...extracted, description: e.target.value })} />
              </div>
              <div className="form-group full">
                <button className="btn btn-success" type="submit" disabled={saving}>
                  <Save size={15} /> {saving ? 'Saving...' : 'Save to Opportunity Inbox'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

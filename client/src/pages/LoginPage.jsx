import React, { useState } from 'react';
import { ShieldCheck, Lock, Mail, AlertCircle } from 'lucide-react';
import { api } from '../api';

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('iic@mlritm.ac.in');
  const [password, setPassword] = useState('IIC@2026');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { email, password }
      });
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="public-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 460 }}>
        <div className="public-header" style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.14)', padding: '6px 14px', borderRadius: 999, fontSize: 12, fontWeight: 700, marginBottom: 12 }}>
            <ShieldCheck size={15} /> Institution&apos;s Innovation Council · MLRITM
          </div>
          <h1>IIC – MLRITM Opportunity Management Portal</h1>
          <p>Admin &amp; HOD Command Dashboard · Gmail &amp; WhatsApp Automation</p>
        </div>

        <div className="card" style={{ padding: 28 }}>
          <h2 style={{ fontSize: 18, marginBottom: 4 }}>Institutional Sign In</h2>
          <p style={{ fontSize: 13, color: 'var(--text-subtle)', marginTop: 0, marginBottom: 18 }}>
            Sign in as Super Admin or Department HOD. Students access Interest &amp; Achievement forms via direct links sent on WhatsApp &amp; Gmail.
          </p>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 16 }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label>Institutional Email</label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} style={{ position: 'absolute', left: 11, top: 12, color: '#94a3b8' }} />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  style={{ paddingLeft: 34 }}
                  placeholder="iic@mlritm.ac.in"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{ position: 'absolute', left: 11, top: 12, color: '#94a3b8' }} />
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  style={{ paddingLeft: 34 }}
                  required
                />
              </div>
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading} style={{ padding: '11px 16px', marginTop: 4 }}>
              {loading ? 'Signing in...' : 'Sign In to Dashboard'}
            </button>
          </form>

          <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)', fontSize: 12, color: 'var(--text-subtle)' }}>
            <div style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text-muted)' }}>Quick Demo Accounts</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => { setEmail('iic@mlritm.ac.in'); setPassword('IIC@2026'); }}
              >
                Super Admin (iic@mlritm.ac.in)
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => { setEmail('hod.cse@mlritm.ac.in'); setPassword('HOD@2026'); }}
              >
                HOD CSE (hod.cse@mlritm.ac.in)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

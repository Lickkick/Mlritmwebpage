import React, { useEffect, useState } from 'react';
import { Save, CheckCircle2, Mail, MessageSquare, Bot, SendHorizontal } from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [statuses, setStatuses] = useState({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    api('/api/admin/settings').then(d => {
      setSettings(d.settings);
      setStatuses(d.statuses);
    });
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await api('/api/admin/settings', { method: 'PUT', body: settings });
      setStatuses(res.statuses);
      setSavedMsg('Settings saved. Live connection statuses updated.');
    } finally {
      setSaving(false);
    }
  }

  if (!settings) return <div className="card">Loading integration settings...</div>;

  return (
    <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {savedMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} /> <span>{savedMsg}</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Mail size={17} /> Gmail Integration (IMAP + SMTP)</h3>
          <StatusBadge status={statuses.gmail?.status} />
        </div>
        <div className="form-grid">
          <div className="form-group">
            <label>Institutional Gmail Address</label>
            <input type="email" value={settings.gmail_user || ''} onChange={e => setSettings({ ...settings, gmail_user: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Activation Date (Process emails strictly from this date onward)</label>
            <input type="date" value={settings.gmail_activation_date || ''} onChange={e => setSettings({ ...settings, gmail_activation_date: e.target.value })} />
          </div>
          <div className="form-group full">
            <label>Gmail App Password (16-character Google App Password)</label>
            <input type="password" value={settings.gmail_app_password || ''} onChange={e => setSettings({ ...settings, gmail_app_password: e.target.value })} placeholder="xxxx xxxx xxxx xxxx" />
          </div>
          <div className="form-group">
            <label>IMAP Host</label>
            <input type="text" value={settings.gmail_imap_host || ''} onChange={e => setSettings({ ...settings, gmail_imap_host: e.target.value })} />
          </div>
          <div className="form-group">
            <label>SMTP Host</label>
            <input type="text" value={settings.gmail_smtp_host || ''} onChange={e => setSettings({ ...settings, gmail_smtp_host: e.target.value })} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><MessageSquare size={17} /> WhatsApp Business Integration</h3>
          <StatusBadge status={statuses.whatsapp?.mode} />
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--text-subtle)', marginTop: 0 }}>
          Connect Meta WhatsApp Cloud API credentials or an authorized WhatsApp Webhook Relay (for automated group broadcasting). Without credentials, circulation logs broadcasts and provides WhatsApp Web share links.
        </p>
        <div className="form-grid">
          <div className="form-group">
            <label>Meta Cloud API Access Token</label>
            <input type="password" value={settings.whatsapp_cloud_token || ''} onChange={e => setSettings({ ...settings, whatsapp_cloud_token: e.target.value })} />
          </div>
          <div className="form-group">
            <label>WhatsApp Phone Number ID</label>
            <input type="text" value={settings.whatsapp_phone_number_id || ''} onChange={e => setSettings({ ...settings, whatsapp_phone_number_id: e.target.value })} />
          </div>
          <div className="form-group full">
            <label>Authorized WhatsApp Group Webhook Relay URL (Optional)</label>
            <input type="url" value={settings.whatsapp_webhook_relay_url || ''} onChange={e => setSettings({ ...settings, whatsapp_webhook_relay_url: e.target.value })} placeholder="https://your-whatsapp-gateway.mlritm.ac.in/broadcast" />
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><SendHorizontal size={17} /> Telegram Bot API</h3>
            <StatusBadge status={statuses.telegram?.status} />
          </div>
          <div className="form-group">
            <label>Telegram Bot Token</label>
            <input type="password" value={settings.telegram_bot_token || ''} onChange={e => setSettings({ ...settings, telegram_bot_token: e.target.value })} placeholder="123456:ABC-DEF..." />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Bot size={17} /> AI Extraction &amp; Portal URL</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="form-group">
              <label>Gemini API Key (Optional — falls back to built-in structured parser)</label>
              <input type="password" value={settings.gemini_api_key || ''} onChange={e => setSettings({ ...settings, gemini_api_key: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Public Portal Base URL (used in WhatsApp &amp; Email form links)</label>
              <input type="url" value={settings.app_base_url || ''} onChange={e => setSettings({ ...settings, app_base_url: e.target.value })} />
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn btn-primary" type="submit" disabled={saving}>
          <Save size={15} /> {saving ? 'Saving...' : 'Save Integration Settings'}
        </button>
      </div>
    </form>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Inbox, CheckCircle2, Send, Users, Activity, Flag, Award, Trophy,
  Sparkles, Mail, MessageSquare, Bot, ArrowRight, Clock
} from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function OverviewPage({ user, onNavigate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/opportunities/overview').then(setData).catch(e => setError(e.message));
  }, []);

  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!data) return <div className="card">Loading overview...</div>;

  const { stats, integrations, recentInbox, recentCirculations } = data;
  const kpis = [
    { label: 'Total Opportunities Received', value: stats.totalOpportunities, icon: Sparkles, bg: '#eff6ff', fg: '#1e3a8a' },
    { label: 'New Opportunities (Pending)', value: stats.newOpportunities, icon: Inbox, bg: '#fef3c7', fg: '#b45309' },
    { label: 'Approved Opportunities', value: stats.approvedOpportunities, icon: CheckCircle2, bg: '#e0f2fe', fg: '#0369a1' },
    { label: 'Opportunities Circulated', value: stats.opportunitiesCirculated, icon: Send, bg: '#dcfce7', fg: '#15803d' },
    { label: 'Student Registrations', value: stats.studentRegistrations, icon: Users, bg: '#ede9fe', fg: '#6d28d9' },
    { label: 'Students Participating', value: stats.studentsParticipating, icon: Activity, bg: '#e0f2fe', fg: '#0284c7' },
    { label: 'Completed Competitions', value: stats.completedCompetitions, icon: Flag, bg: '#f1f5f9', fg: '#334155' },
    { label: 'Achievement Reports Received', value: stats.achievementReportsReceived, icon: Award, bg: '#fef3c7', fg: '#b45309' },
    { label: 'Awards & Recognitions', value: stats.awardsAndRecognitions, icon: Trophy, bg: '#dcfce7', fg: '#15803d' }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {(stats.newOpportunities > 0 || stats.pendingFollowups > 0) && (
        <div className="alert alert-info" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Clock size={18} />
            <span>
              <strong>Action Required:</strong>{' '}
              {stats.newOpportunities > 0 && `${stats.newOpportunities} new opportunity item(s) awaiting review. `}
              {stats.pendingFollowups > 0 && `${stats.pendingFollowups} post-competition follow-up batch(es) ready for next-day approval.`}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {stats.newOpportunities > 0 && (
              <button className="btn btn-primary btn-sm" onClick={() => onNavigate('inbox')}>
                Review Inbox <ArrowRight size={14} />
              </button>
            )}
            {stats.pendingFollowups > 0 && (
              <button className="btn btn-success btn-sm" onClick={() => onNavigate('participation')}>
                Approve Follow-ups <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Simple 4-Step Daily Workflow */}
      {user?.role === 'super_admin' && (
        <div className="card" style={{ background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)', borderColor: '#bfdbfe' }}>
          <div className="card-header" style={{ marginBottom: 10 }}>
            <h3>Quick Workflow — How to Run IIC Daily</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            {[
              { step: '1. Receive', title: 'Add from LinkedIn or Gmail', desc: 'Paste LinkedIn post or sync new emails', tab: 'linkedin' },
              { step: '2. Approve', title: 'Review Inbox', desc: 'Edit details & approve before sending', tab: 'inbox' },
              { step: '3. Circulate', title: 'Send to WhatsApp & Gmail', desc: 'Pick HOD/student groups & confirm send', tab: 'circulation' },
              { step: '4. Track & Sheet', title: 'Next-Day Follow-up & Excel', desc: 'Approve event-day+1 emails & export', tab: 'participation' }
            ].map(item => (
              <button
                key={item.step}
                type="button"
                onClick={() => onNavigate(item.tab)}
                style={{
                  textAlign: 'left', padding: 12, borderRadius: 10, border: '1px solid #cbd5e1',
                  background: '#ffffff', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 3
                }}
              >
                <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--primary)', textTransform: 'uppercase' }}>{item.step}</span>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>{item.title}</span>
                <span style={{ fontSize: 12, color: 'var(--text-subtle)' }}>{item.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="stats-grid">
        {kpis.map(k => {
          const Icon = k.icon;
          return (
            <div className="stat-card" key={k.label}>
              <div>
                <div className="stat-label">{k.label}</div>
                <div className="stat-value">{k.value}</div>
              </div>
              <div className="stat-icon" style={{ background: k.bg, color: k.fg }}>
                <Icon size={20} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Integration Health Banner */}
      <div className="card">
        <div className="card-header">
          <h3>Automation &amp; Integration Status</h3>
          {user?.role === 'super_admin' && (
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('settings')}>
              Configure Credentials
            </button>
          )}
        </div>
        <div className="grid-3">
          <div style={{ padding: 14, border: '1px solid var(--border)', borderRadius: 10, background: 'var(--surface-alt)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Mail size={15} /> Gmail ({integrations.gmail.user})
              </span>
              <StatusBadge status={integrations.gmail.status} />
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
              Activation filter: <strong>{integrations.gmail.activationDate}</strong> onward (no historical scan).
            </div>
          </div>

          <div style={{ padding: 14, border: '1px solid var(--border)', borderRadius: 10, background: 'var(--surface-alt)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <MessageSquare size={15} /> WhatsApp Circulation
              </span>
              <StatusBadge status={integrations.whatsapp.mode} />
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
              {integrations.whatsapp.configured
                ? 'Authorized Business API / Webhook Relay active.'
                : 'Awaiting Cloud API / Webhook credentials — WhatsApp Web share fallback ready.'}
            </div>
          </div>

          <div style={{ padding: 14, border: '1px solid var(--border)', borderRadius: 10, background: 'var(--surface-alt)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Bot size={15} /> AI Extractor &amp; Telegram
              </span>
              <StatusBadge status={integrations.ai.provider === 'local_parser' ? 'demo' : 'connected'} label={integrations.ai.provider === 'local_parser' ? 'Local Parser' : integrations.ai.provider.toUpperCase()} />
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
              Telegram Bot: <StatusBadge status={integrations.telegram.status} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3>Recent Opportunity Inbox</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('inbox')}>View All</button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Opportunity</th>
                  <th>Source</th>
                  <th>Event Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentInbox.map(item => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{item.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>{item.organizer} · {item.category}</div>
                    </td>
                    <td><StatusBadge status={item.source === 'linkedin' ? 'linkedin' : 'neutral'} label={item.source.toUpperCase()} /></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{item.event_date || '—'}</td>
                    <td><StatusBadge status={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Recent Circulation Log</h3>
            {user?.role === 'super_admin' && (
              <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('circulation')}>Open Send Center</button>
            )}
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Opportunity</th>
                  <th>Channel</th>
                  <th>Mode</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentCirculations.length === 0 ? (
                  <tr><td colSpan={4} style={{ color: 'var(--text-subtle)' }}>No circulations yet.</td></tr>
                ) : recentCirculations.map(c => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 600 }}>{c.opportunity_title}</td>
                    <td style={{ textTransform: 'capitalize' }}>{c.channel}</td>
                    <td><StatusBadge status={c.mode} /></td>
                    <td><StatusBadge status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

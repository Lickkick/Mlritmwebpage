import React, { useState } from 'react';
import {
  LayoutDashboard, Inbox, Linkedin, Mail, Send, Users, Award,
  BarChart3, Settings, LogOut, Menu, X, CalendarCheck2, Shield
} from 'lucide-react';

export default function DashboardLayout({ user, activeTab, onSelectTab, pendingCounts = {}, onLogout, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isSuper = user?.role === 'super_admin';

  const sections = [
    {
      label: 'Command Center',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'inbox', label: 'Inbox & Approval', icon: Inbox, badge: pendingCounts.inbox },
      ]
    },
    ...(isSuper ? [{
      label: 'Opportunity Intake',
      items: [
        { id: 'linkedin', label: 'LinkedIn Input', icon: Linkedin },
        { id: 'gmail', label: 'Gmail Integration', icon: Mail }
      ]
    }] : []),
    {
      label: 'Automation & Tracking',
      items: [
        ...(isSuper ? [{ id: 'circulation', label: 'WhatsApp & Email Send', icon: Send }] : []),
        { id: 'participation', label: 'Participation & Follow-ups', icon: CalendarCheck2, badge: pendingCounts.followups },
        { id: 'achievements', label: 'Achievement Sheet', icon: Award },
        { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 }
      ]
    },
    ...(isSuper ? [{
      label: 'Administration',
      items: [
        { id: 'groups', label: 'Groups & Users', icon: Users },
        { id: 'settings', label: 'Integrations & Settings', icon: Settings }
      ]
    }] : [])
  ];

  const titles = {
    overview: ['Dashboard Overview', 'Real-time IIC opportunity lifecycle, approvals, and automation health'],
    inbox: ['Opportunity Inbox & Approval Centre', 'Review, edit, approve, or reject opportunities from Gmail & LinkedIn'],
    linkedin: ['LinkedIn Opportunity Input', 'Extract structured opportunities from LinkedIn posts, text, or screenshots'],
    gmail: ['Gmail Integration (iic@mlritm.ac.in)', 'New emails only from activation date onward — zero historical scan'],
    circulation: ['Opportunity Circulation', 'Approval-controlled broadcasting via Gmail, WhatsApp Groups & Telegram'],
    participation: ['Competition Participation & Follow-ups', 'Event-wise tracking and next-day achievement email approval queue'],
    achievements: ['Achievement Data Sheet', 'Central 18-column IIC achievement records with Excel, CSV & PDF exports'],
    analytics: ['Analytics & Reports', 'Department-wise participation, finalists, winners, and institutional impact'],
    groups: ['Recipient Groups & Users', 'Manage HODs, B.Tech/M.Tech/MBA WhatsApp, Email & Telegram lists'],
    settings: ['Integrations & Settings', 'Configure Gmail App Password, WhatsApp Business API, AI keys & activation date']
  };

  const [title, subtitle] = titles[activeTab] || ['IIC – MLRITM', ''];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="brand-badge"><Shield size={12} /> IIC · MLRITM</div>
            <button
              className="btn btn-ghost btn-sm mobile-toggle"
              style={{ color: '#fff', padding: 4 }}
              onClick={() => setSidebarOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <h1>Opportunity Management</h1>
          <p>Admin &amp; Automation Console</p>
        </div>

        <nav className="sidebar-nav">
          {sections.map(sec => (
            <div key={sec.label}>
              <div className="nav-section-label">{sec.label}</div>
              {sec.items.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                    onClick={() => { onSelectTab(item.id); setSidebarOpen(false); }}
                  >
                    <span className="nav-item-left">
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </span>
                    {item.badge > 0 && <span className="nav-pill">{item.badge}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{user?.name}</div>
          <div style={{ fontSize: 11.5, color: '#94a3b8', marginBottom: 10 }}>
            {user?.role === 'super_admin' ? 'Super Admin' : `HOD · ${user?.department}`} · {user?.email}
          </div>
          <button
            className="btn btn-outline btn-sm"
            style={{ width: '100%', background: 'rgba(255,255,255,0.08)', color: '#fff', borderColor: 'rgba(255,255,255,0.18)' }}
            onClick={onLogout}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="btn btn-outline btn-sm mobile-toggle" onClick={() => setSidebarOpen(true)}>
              <Menu size={18} />
            </button>
            <div className="topbar-title">
              <h2>{title}</h2>
              <p>{subtitle}</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-info">
              {isSuper ? 'Super Admin Access' : `HOD View (${user?.department})`}
            </span>
          </div>
        </header>

        <main className="content">
          {children}
        </main>
      </div>
    </div>
  );
}

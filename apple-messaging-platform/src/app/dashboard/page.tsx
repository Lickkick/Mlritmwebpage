'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard, Users, FileText, CalendarClock, ScrollText, Settings,
  Sparkles, Menu, X, Plus, Upload, Send, CheckCircle2, AlertCircle, Clock, Search, LogOut
} from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import { useToast } from '@/components/ToastProvider';
import {
  INITIAL_CONTACTS, INITIAL_TEMPLATES, INITIAL_CAMPAIGNS, INITIAL_LOGS, SEVEN_DAY_STATS,
  Contact, Template, Campaign, MessageLog
} from '@/lib/mockData';

type Tab = 'overview' | 'contacts' | 'templates' | 'campaigns' | 'logs' | 'settings';

export default function DashboardPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [contacts, setContacts] = useState<Contact[]>(INITIAL_CONTACTS);
  const [templates, setTemplates] = useState<Template[]>(INITIAL_TEMPLATES);
  const [campaigns, setCampaigns] = useState<Campaign[]>(INITIAL_CAMPAIGNS);
  const [logs, setLogs] = useState<MessageLog[]>(INITIAL_LOGS);

  // Contacts state
  const [contactSearch, setContactSearch] = useState('');
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContact, setNewContact] = useState({ name: '', email: '', phone: '', optIn: true });

  // Templates state
  const [selectedTemplate, setSelectedTemplate] = useState<Template>(INITIAL_TEMPLATES[0]);
  const [newTpl, setNewTpl] = useState({ name: '', channel: 'whatsapp' as 'whatsapp' | 'email', subject: '', body: '' });

  // Campaign / Scheduler state
  const [campForm, setCampForm] = useState({
    name: 'December Opportunity Broadcast',
    channel: 'both' as 'whatsapp' | 'email' | 'both',
    templateId: INITIAL_TEMPLATES[0].id,
    selectedContactIds: INITIAL_CONTACTS.filter(c => c.optIn).map(c => c.id),
    scheduledAt: '2026-12-07T09:30'
  });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);

  // Logs filter
  const [logFilter, setLogFilter] = useState<'all' | 'delivered' | 'sent' | 'failed'>('all');

  // Settings
  const [settings, setSettings] = useState({
    businessName: 'Pulse Workspace',
    notifyFailures: true,
    dailyDigest: true,
    whatsappPhoneId: '',
    resendKey: ''
  });

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 350);
    return () => clearTimeout(t);
  }, []);

  const navItems: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'contacts', label: 'Contacts', icon: Users },
    { id: 'templates', label: 'Templates', icon: FileText },
    { id: 'campaigns', label: 'Campaigns', icon: CalendarClock },
    { id: 'logs', label: 'Message Logs', icon: ScrollText },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const sentCount = logs.filter(l => l.status === 'sent' || l.status === 'delivered').length;
  const deliveredCount = logs.filter(l => l.status === 'delivered').length;
  const failedCount = logs.filter(l => l.status === 'failed').length;
  const scheduledCount = campaigns.filter(c => c.status === 'scheduled').length;

  function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    const created: Contact = {
      id: `c-${Date.now()}`,
      name: newContact.name.trim(),
      email: newContact.email.trim(),
      phone: newContact.phone.trim(),
      optIn: newContact.optIn,
      tags: ['Imported']
    };
    setContacts(prev => [created, ...prev]);
    setNewContact({ name: '', email: '', phone: '', optIn: true });
    setShowAddContact(false);
    showToast(`${created.name} added to contacts`);
  }

  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const imported: Contact[] = [];
      for (const line of lines.slice(1)) {
        const [name, email, phone] = line.split(',').map(s => s?.trim() || '');
        if (name) {
          imported.push({
            id: `csv-${Date.now()}-${Math.random()}`,
            name,
            email,
            phone,
            optIn: true,
            tags: ['CSV']
          });
        }
      }
      if (imported.length) {
        setContacts(prev => [...imported, ...prev]);
        showToast(`Imported ${imported.length} contact(s) from CSV`);
      } else {
        showToast('No valid rows found in CSV (expected: name,email,phone)', 'error');
      }
    };
    reader.readAsText(file);
  }

  function handleSaveTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTpl.name || !newTpl.body) return;
    const created: Template = {
      id: `t-${Date.now()}`,
      name: newTpl.name,
      channel: newTpl.channel,
      subject: newTpl.channel === 'email' ? newTpl.subject : undefined,
      body: newTpl.body
    };
    setTemplates(prev => [created, ...prev]);
    setSelectedTemplate(created);
    setNewTpl({ name: '', channel: 'whatsapp', subject: '', body: '' });
    showToast('Template saved');
  }

  async function handleConfirmSend() {
    setSending(true);
    try {
      const tpl = templates.find(t => t.id === campForm.templateId) || templates[0];
      const targetContacts = contacts.filter(c => campForm.selectedContactIds.includes(c.id) && c.optIn);

      const res = await fetch('/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignName: campForm.name,
          channel: campForm.channel,
          template: tpl,
          recipients: targetContacts,
          scheduledAt: campForm.scheduledAt,
          idempotencyKey: `camp-${Date.now()}`
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to schedule');

      const newCamp: Campaign = {
        id: `cmp-${Date.now()}`,
        name: campForm.name,
        channel: campForm.channel,
        templateName: tpl.name,
        recipientCount: targetContacts.length,
        scheduledAt: campForm.scheduledAt.replace('T', ' '),
        status: 'scheduled'
      };
      setCampaigns(prev => [newCamp, ...prev]);
      const newLogEntries: MessageLog[] = targetContacts.map(c => ({
        id: `log-${Date.now()}-${c.id}`,
        recipientName: c.name,
        recipient: campForm.channel === 'email' ? c.email : c.phone,
        channel: campForm.channel === 'email' ? 'email' : 'whatsapp',
        templateName: tpl.name,
        status: data.mode === 'live' ? 'sent' : 'scheduled',
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ')
      }));
      setLogs(prev => [...newLogEntries, ...prev]);
      setConfirmOpen(false);
      showToast(data.message || 'Campaign scheduled');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Send failed', 'error');
    } finally {
      setSending(false);
    }
  }

  const filteredContacts = contacts.filter(c =>
    [c.name, c.email, c.phone].some(v => v.toLowerCase().includes(contactSearch.toLowerCase()))
  );

  const filteredLogs = logs.filter(l => logFilter === 'all' || l.status === logFilter);

  return (
    <div className="min-h-screen flex">
      {/* Left Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-[#1C1C1E] border-r border-black/[0.06] dark:border-white/[0.08] flex flex-col transition-transform duration-300 lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-16 px-5 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08]">
          <Link href="/" className="flex items-center gap-2 font-semibold text-base tracking-tight">
            <span className="w-7 h-7 rounded-lg bg-[#0071E3] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <span>Pulse</span>
          </Link>
          <button className="lg:hidden p-1" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setTab(item.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-[#0071E3] text-white shadow-sm'
                    : 'text-[#86868B] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-black/[0.06] dark:border-white/[0.08]">
          <Link href="/login" className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white">
            <LogOut className="w-4 h-4" /> Sign out
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-6 backdrop-blur-xl bg-[#F5F5F7]/80 dark:bg-black/80 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-2 rounded-xl bg-white dark:bg-[#1C1C1E]" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar">
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold capitalize tracking-tight">{tab}</h1>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button onClick={() => setTab('campaigns')} className="apple-btn-primary py-2 px-4 text-xs sm:text-sm">
              <Send className="w-3.5 h-3.5" /> New Campaign
            </button>
          </div>
        </header>

        <main className="p-6 max-w-6xl w-full mx-auto space-y-6">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="apple-card p-6 h-28 animate-pulse bg-black/[0.04] dark:bg-white/[0.06]" />
              ))}
            </div>
          ) : (
            <>
              {/* OVERVIEW */}
              {tab === 'overview' && (
                <div className="space-y-6 animate-fade-up">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Messages Sent', value: 1605 + sentCount, icon: Send, tone: 'text-[#0071E3]' },
                      { label: 'Delivered', value: 1573 + deliveredCount, icon: CheckCircle2, tone: 'text-emerald-500' },
                      { label: 'Failed', value: 32 + failedCount, icon: AlertCircle, tone: 'text-rose-500' },
                      { label: 'Scheduled', value: scheduledCount, icon: Clock, tone: 'text-amber-500' }
                    ].map(stat => {
                      const Icon = stat.icon;
                      return (
                        <div key={stat.label} className="apple-card-hover p-6">
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-medium text-[#86868B]">{stat.label}</span>
                            <Icon className={`w-4 h-4 ${stat.tone}`} />
                          </div>
                          <div className="text-3xl font-bold tracking-tight">{stat.value.toLocaleString()}</div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 7-Day Activity Chart */}
                  <div className="apple-card p-6 sm:p-8">
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h2 className="text-base font-semibold">Last 7 Days</h2>
                        <p className="text-xs text-[#86868B]">Daily WhatsApp &amp; Email delivery volume</p>
                      </div>
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">98.0% delivery rate</span>
                    </div>
                    <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4">
                      {SEVEN_DAY_STATS.map(d => {
                        const pct = Math.round((d.sent / 320) * 100);
                        return (
                          <div key={d.day} className="flex flex-col items-center gap-2 h-full justify-end">
                            <span className="text-[11px] font-medium text-[#86868B]">{d.sent}</span>
                            <div className="w-full max-w-[38px] bg-black/[0.05] dark:bg-white/[0.08] rounded-xl h-full flex items-end overflow-hidden">
                              <div
                                className="w-full bg-[#0071E3] rounded-xl transition-all duration-500"
                                style={{ height: `${pct}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium">{d.day}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* CONTACTS */}
              {tab === 'contacts' && (
                <div className="space-y-5 animate-fade-up">
                  <div className="apple-card p-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="w-4 h-4 text-[#86868B] absolute left-3.5 top-3" />
                      <input
                        type="text"
                        placeholder="Search name, email, or phone..."
                        className="apple-input pl-10"
                        value={contactSearch}
                        onChange={e => setContactSearch(e.target.value)}
                      />
                    </div>
                    <div className="flex items-center gap-2.5">
                      <label className="apple-btn-secondary cursor-pointer">
                        <Upload className="w-4 h-4" /> Import CSV
                        <input type="file" accept=".csv" className="hidden" onChange={handleCsvUpload} />
                      </label>
                      <button onClick={() => setShowAddContact(v => !v)} className="apple-btn-primary">
                        <Plus className="w-4 h-4" /> Add Contact
                      </button>
                    </div>
                  </div>

                  {showAddContact && (
                    <form onSubmit={handleAddContact} className="apple-card p-6 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-xs text-[#86868B] mb-1">Full Name *</label>
                        <input className="apple-input" value={newContact.name} onChange={e => setNewContact({ ...newContact, name: e.target.value })} required />
                      </div>
                      <div>
                        <label className="block text-xs text-[#86868B] mb-1">Email</label>
                        <input type="email" className="apple-input" value={newContact.email} onChange={e => setNewContact({ ...newContact, email: e.target.value })} />
                      </div>
                      <div>
                        <label className="block text-xs text-[#86868B] mb-1">WhatsApp (+91...)</label>
                        <input className="apple-input" value={newContact.phone} onChange={e => setNewContact({ ...newContact, phone: e.target.value })} />
                      </div>
                      <button type="submit" className="apple-btn-primary">Save Contact</button>
                    </form>
                  )}

                  <div className="apple-card overflow-hidden">
                    {filteredContacts.length === 0 ? (
                      <div className="p-12 text-center text-sm text-[#86868B]">
                        No contacts found. Add a contact or import a CSV to get started.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-[#86868B]">
                            <tr>
                              <th className="py-3.5 px-5 font-medium">Name</th>
                              <th className="py-3.5 px-5 font-medium">Email</th>
                              <th className="py-3.5 px-5 font-medium">WhatsApp</th>
                              <th className="py-3.5 px-5 font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                            {filteredContacts.map(c => (
                              <tr key={c.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                                <td className="py-3.5 px-5 font-medium">{c.name}</td>
                                <td className="py-3.5 px-5 text-[#86868B]">{c.email || '—'}</td>
                                <td className="py-3.5 px-5 text-[#86868B]">{c.phone || '—'}</td>
                                <td className="py-3.5 px-5">
                                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${c.optIn ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'}`}>
                                    {c.optIn ? 'Opted In' : 'Opted Out'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TEMPLATES */}
              {tab === 'templates' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-up">
                  <div className="apple-card p-6 space-y-4">
                    <h2 className="text-base font-semibold">Create Template</h2>
                    <form onSubmit={handleSaveTemplate} className="space-y-4">
                      <div>
                        <label className="block text-xs text-[#86868B] mb-1">Template Name</label>
                        <input className="apple-input" placeholder="e.g., Event Reminder" value={newTpl.name} onChange={e => setNewTpl({ ...newTpl, name: e.target.value })} required />
                      </div>
                      <div>
                        <label className="block text-xs text-[#86868B] mb-1">Channel</label>
                        <select className="apple-input" value={newTpl.channel} onChange={e => setNewTpl({ ...newTpl, channel: e.target.value as 'whatsapp' | 'email' })}>
                          <option value="whatsapp">WhatsApp</option>
                          <option value="email">Email</option>
                        </select>
                      </div>
                      {newTpl.channel === 'email' && (
                        <div>
                          <label className="block text-xs text-[#86868B] mb-1">Email Subject</label>
                          <input className="apple-input" value={newTpl.subject} onChange={e => setNewTpl({ ...newTpl, subject: e.target.value })} required />
                        </div>
                      )}
                      <div>
                        <label className="block text-xs text-[#86868B] mb-1">Message Body (supports {'{{name}}'})</label>
                        <textarea rows={4} className="apple-input" value={newTpl.body} onChange={e => setNewTpl({ ...newTpl, body: e.target.value })} required />
                      </div>
                      <button type="submit" className="apple-btn-primary w-full">Save Template</button>
                    </form>
                  </div>

                  <div className="space-y-4">
                    <div className="apple-card p-6">
                      <h2 className="text-base font-semibold mb-3">Saved Templates</h2>
                      <div className="space-y-2">
                        {templates.map(t => (
                          <button
                            key={t.id}
                            onClick={() => setSelectedTemplate(t)}
                            className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                              selectedTemplate.id === t.id
                                ? 'border-[#0071E3] bg-[#0071E3]/5'
                                : 'border-black/[0.06] dark:border-white/[0.08]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-sm">{t.name}</span>
                              <span className="text-[11px] uppercase tracking-wider text-[#86868B]">{t.channel}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="apple-card p-6">
                      <div className="text-xs font-medium text-[#86868B] mb-2">Live Preview ({selectedTemplate.channel.toUpperCase()})</div>
                      {selectedTemplate.subject && (
                        <div className="text-sm font-semibold mb-2">Subject: {selectedTemplate.subject.replace('{{event_name}}', 'Smart India Hackathon')}</div>
                      )}
                      <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-black text-sm whitespace-pre-wrap leading-relaxed">
                        {selectedTemplate.body.replace(/\{\{name\}\}/g, 'Aarav').replace(/\{\{event_name\}\}/g, 'Smart India Hackathon')}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* CAMPAIGNS / SCHEDULER */}
              {tab === 'campaigns' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-up">
                  <div className="apple-card p-6 space-y-4">
                    <h2 className="text-base font-semibold">Schedule Broadcast</h2>
                    <div>
                      <label className="block text-xs text-[#86868B] mb-1">Campaign Name</label>
                      <input className="apple-input" value={campForm.name} onChange={e => setCampForm({ ...campForm, name: e.target.value })} />
                    </div>
                    <div>
                      <label className="block text-xs text-[#86868B] mb-1">Channel</label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['whatsapp', 'email', 'both'] as const).map(ch => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setCampForm({ ...campForm, channel: ch })}
                            className={campForm.channel === ch ? 'apple-btn-primary py-2' : 'apple-btn-secondary py-2'}
                          >
                            {ch === 'both' ? 'Both' : ch === 'whatsapp' ? 'WhatsApp' : 'Email'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#86868B] mb-1">Template</label>
                      <select className="apple-input" value={campForm.templateId} onChange={e => setCampForm({ ...campForm, templateId: e.target.value })}>
                        {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-[#86868B] mb-1">Send Date &amp; Time</label>
                      <input type="datetime-local" className="apple-input" value={campForm.scheduledAt} onChange={e => setCampForm({ ...campForm, scheduledAt: e.target.value })} />
                    </div>
                    <div>
                      <label className="block text-xs text-[#86868B] mb-1">Opted-In Recipients ({campForm.selectedContactIds.length} selected)</label>
                      <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                        {contacts.filter(c => c.optIn).map(c => (
                          <label key={c.id} className="flex items-center gap-2.5 text-sm cursor-pointer p-1">
                            <input
                              type="checkbox"
                              checked={campForm.selectedContactIds.includes(c.id)}
                              onChange={() => {
                                setCampForm(prev => ({
                                  ...prev,
                                  selectedContactIds: prev.selectedContactIds.includes(c.id)
                                    ? prev.selectedContactIds.filter(id => id !== c.id)
                                    : [...prev.selectedContactIds, c.id]
                                }));
                              }}
                            />
                            <span>{c.name}</span>
                            <span className="text-xs text-[#86868B] ml-auto">{c.phone}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={campForm.selectedContactIds.length === 0}
                      onClick={() => setConfirmOpen(true)}
                      className="apple-btn-primary w-full py-3"
                    >
                      <Send className="w-4 h-4" /> Review &amp; Schedule Campaign
                    </button>
                  </div>

                  <div className="apple-card p-6 space-y-3">
                    <h2 className="text-base font-semibold">Scheduled &amp; Recent Campaigns</h2>
                    {campaigns.map(c => (
                      <div key={c.id} className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-black/50 flex items-center justify-between">
                        <div>
                          <div className="font-medium text-sm">{c.name}</div>
                          <div className="text-xs text-[#86868B]">{c.channel.toUpperCase()} · {c.recipientCount} recipients · {c.scheduledAt}</div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${c.status === 'completed' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-[#0071E3]/10 text-[#0071E3]'}`}>
                          {c.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* MESSAGE LOGS */}
              {tab === 'logs' && (
                <div className="space-y-4 animate-fade-up">
                  <div className="flex gap-2">
                    {(['all', 'delivered', 'sent', 'failed'] as const).map(f => (
                      <button
                        key={f}
                        onClick={() => setLogFilter(f)}
                        className={logFilter === f ? 'apple-btn-primary py-1.5 px-4 text-xs' : 'apple-btn-secondary py-1.5 px-4 text-xs'}
                      >
                        {f.toUpperCase()}
                      </button>
                    ))}
                  </div>

                  <div className="apple-card overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-[#86868B]">
                          <tr>
                            <th className="py-3.5 px-5 font-medium">Recipient</th>
                            <th className="py-3.5 px-5 font-medium">Channel</th>
                            <th className="py-3.5 px-5 font-medium">Template</th>
                            <th className="py-3.5 px-5 font-medium">Status</th>
                            <th className="py-3.5 px-5 font-medium">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                          {filteredLogs.map(l => (
                            <tr key={l.id}>
                              <td className="py-3.5 px-5">
                                <div className="font-medium">{l.recipientName}</div>
                                <div className="text-xs text-[#86868B]">{l.recipient}</div>
                              </td>
                              <td className="py-3.5 px-5 uppercase text-xs text-[#86868B]">{l.channel}</td>
                              <td className="py-3.5 px-5">{l.templateName}</td>
                              <td className="py-3.5 px-5">
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  l.status === 'delivered' ? 'bg-emerald-500/10 text-emerald-600' :
                                  l.status === 'failed' ? 'bg-rose-500/10 text-rose-600' :
                                  'bg-[#0071E3]/10 text-[#0071E3]'
                                }`}>
                                  {l.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-5 text-xs text-[#86868B]">{l.timestamp}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* SETTINGS */}
              {tab === 'settings' && (
                <div className="apple-card p-6 sm:p-8 max-w-2xl space-y-5 animate-fade-up">
                  <h2 className="text-base font-semibold">Workspace &amp; API Settings</h2>
                  <div>
                    <label className="block text-xs text-[#86868B] mb-1">Workspace Name</label>
                    <input className="apple-input" value={settings.businessName} onChange={e => setSettings({ ...settings, businessName: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs text-[#86868B] mb-1">WhatsApp Phone Number ID (stored in .env in production)</label>
                    <input className="apple-input" placeholder="Configured via WHATSAPP_PHONE_NUMBER_ID" value={settings.whatsappPhoneId} onChange={e => setSettings({ ...settings, whatsappPhoneId: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs text-[#86868B] mb-1">Resend API Key (stored in .env in production)</label>
                    <input type="password" className="apple-input" placeholder="Configured via RESEND_API_KEY" value={settings.resendKey} onChange={e => setSettings({ ...settings, resendKey: e.target.value })} />
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-sm">Alert me on delivery failures</span>
                    <input type="checkbox" checked={settings.notifyFailures} onChange={e => setSettings({ ...settings, notifyFailures: e.target.checked })} />
                  </div>
                  <button
                    type="button"
                    onClick={() => showToast('Preferences saved')}
                    className="apple-btn-primary"
                  >
                    Save Settings
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Confirmation Dialog before Bulk Send */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="apple-card rounded-3xl p-7 max-w-md w-full space-y-4 animate-fade-up">
            <h3 className="text-lg font-bold">Confirm Bulk Send</h3>
            <p className="text-sm text-[#86868B] leading-relaxed">
              You are about to schedule <strong>{campForm.name}</strong> via <strong>{campForm.channel.toUpperCase()}</strong> to{' '}
              <strong>{campForm.selectedContactIds.length}</strong> opted-in contact(s).
            </p>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setConfirmOpen(false)} className="apple-btn-secondary flex-1">
                Cancel
              </button>
              <button type="button" disabled={sending} onClick={handleConfirmSend} className="apple-btn-primary flex-1">
                {sending ? 'Scheduling...' : 'Confirm & Send'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

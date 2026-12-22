import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { api } from './api';
import LoginPage from './pages/LoginPage';
import DashboardLayout from './pages/DashboardLayout';
import OverviewPage from './pages/OverviewPage';
import InboxPage from './pages/InboxPage';
import LinkedInInputPage from './pages/LinkedInInputPage';
import GmailSyncPage from './pages/GmailSyncPage';
import CirculationPage from './pages/CirculationPage';
import ParticipationPage from './pages/ParticipationPage';
import AchievementsPage from './pages/AchievementsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import GroupsUsersPage from './pages/GroupsUsersPage';
import SettingsPage from './pages/SettingsPage';
import StudentInterestFormPage from './pages/StudentInterestFormPage';
import AchievementFormPage from './pages/AchievementFormPage';

function AdminPortal() {
  const [user, setUser] = useState(undefined);
  const [activeTab, setActiveTab] = useState('overview');
  const [circulateOppId, setCirculateOppId] = useState(null);
  const [pendingCounts, setPendingCounts] = useState({ inbox: 0, followups: 0 });

  function refreshCounts() {
    api('/api/opportunities/overview')
      .then(d => setPendingCounts({
        inbox: d.stats.newOpportunities,
        followups: d.stats.pendingFollowups
      }))
      .catch(() => {});
  }

  useEffect(() => {
    api('/api/auth/me')
      .then(d => {
        setUser(d.user);
        refreshCounts();
      })
      .catch(() => setUser(null));
  }, []);

  async function handleLogout() {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
  }

  if (user === undefined) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#475569' }}>Loading IIC – MLRITM Portal...</div>;
  }

  if (!user) {
    return (
      <LoginPage
        onLogin={u => {
          setUser(u);
          setActiveTab('overview');
          refreshCounts();
        }}
      />
    );
  }

  return (
    <DashboardLayout
      user={user}
      activeTab={activeTab}
      onSelectTab={t => { setActiveTab(t); refreshCounts(); }}
      pendingCounts={pendingCounts}
      onLogout={handleLogout}
    >
      {activeTab === 'overview' && <OverviewPage user={user} onNavigate={setActiveTab} />}
      {activeTab === 'inbox' && (
        <InboxPage
          user={user}
          onCirculateOpportunity={id => {
            setCirculateOppId(id);
            setActiveTab('circulation');
          }}
        />
      )}
      {activeTab === 'linkedin' && user.role === 'super_admin' && (
        <LinkedInInputPage onSaved={() => { refreshCounts(); }} />
      )}
      {activeTab === 'gmail' && user.role === 'super_admin' && (
        <GmailSyncPage onImported={() => { refreshCounts(); }} />
      )}
      {activeTab === 'circulation' && user.role === 'super_admin' && (
        <CirculationPage preselectedOpportunityId={circulateOppId} onCirculated={refreshCounts} />
      )}
      {activeTab === 'participation' && (
        <ParticipationPage user={user} onFollowupSent={refreshCounts} />
      )}
      {activeTab === 'achievements' && <AchievementsPage user={user} />}
      {activeTab === 'analytics' && <AnalyticsPage />}
      {activeTab === 'groups' && user.role === 'super_admin' && <GroupsUsersPage />}
      {activeTab === 'settings' && user.role === 'super_admin' && <SettingsPage />}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/apply/:opportunityId" element={<StudentInterestFormPage />} />
        <Route path="/achievement/:token" element={<AchievementFormPage />} />
        <Route path="/*" element={<AdminPortal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

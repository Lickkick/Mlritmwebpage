import React, { useEffect, useState } from 'react';
import { Users, Plus, Trash2, Shield, History } from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function GroupsUsersPage() {
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [toast, setToast] = useState('');

  const [newGroup, setNewGroup] = useState({
    name: '', channel: 'whatsapp', group_type: 'department', department: 'CSE', program: 'B.Tech', targets: '', description: ''
  });
  const [newUser, setNewUser] = useState({
    name: '', email: '', password: '', role: 'hod', department: 'CSE'
  });

  async function load() {
    const [gRes, uRes, lRes] = await Promise.all([
      api('/api/admin/groups'),
      api('/api/admin/users'),
      api('/api/admin/audit-logs')
    ]);
    setGroups(gRes.groups);
    setUsers(uRes.users);
    setLogs(lRes.logs);
  }

  useEffect(() => { load(); }, []);

  async function addGroup(e) {
    e.preventDefault();
    await api('/api/admin/groups', { method: 'POST', body: newGroup });
    setNewGroup({ name: '', channel: 'whatsapp', group_type: 'department', department: 'CSE', program: 'B.Tech', targets: '', description: '' });
    setToast('Recipient group created.');
    load();
  }

  async function deleteGroup(id) {
    if (!window.confirm('Remove this recipient group?')) return;
    await api(`/api/admin/groups/${id}`, { method: 'DELETE' });
    load();
  }

  async function addUser(e) {
    e.preventDefault();
    try {
      await api('/api/admin/users', { method: 'POST', body: newUser });
      setNewUser({ name: '', email: '', password: '', role: 'hod', department: 'CSE' });
      setToast('Institutional user account created.');
      load();
    } catch (err) {
      setToast(err.message);
    }
  }

  async function deleteUser(id) {
    if (!window.confirm('Delete this user?')) return;
    try {
      await api(`/api/admin/users/${id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setToast(err.message);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {toast && (
        <div className="alert alert-info" style={{ justifyContent: 'space-between' }}>
          <span>{toast}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setToast('')}>Dismiss</button>
        </div>
      )}

      <div className="grid-2">
        {/* Recipient Groups */}
        <div className="card">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Users size={17} /> Add Recipient Group (Email / WhatsApp / Telegram)</h3>
          </div>
          <form onSubmit={addGroup} className="form-grid">
            <div className="form-group full">
              <label>Group Name *</label>
              <input type="text" value={newGroup.name} onChange={e => setNewGroup({ ...newGroup, name: e.target.value })} placeholder="e.g., B.Tech CSM Student WhatsApp" required />
            </div>
            <div className="form-group">
              <label>Channel</label>
              <select value={newGroup.channel} onChange={e => setNewGroup({ ...newGroup, channel: e.target.value })}>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email (Gmail)</option>
                <option value="telegram">Telegram</option>
              </select>
            </div>
            <div className="form-group">
              <label>Group Type</label>
              <select value={newGroup.group_type} onChange={e => setNewGroup({ ...newGroup, group_type: e.target.value })}>
                <option value="hod">HOD Group</option>
                <option value="faculty">Department Faculty</option>
                <option value="btech">B.Tech Students</option>
                <option value="mtech">M.Tech Students</option>
                <option value="mba">MBA Students</option>
                <option value="department">Department Specific</option>
                <option value="other_iic">Other IIC Group</option>
              </select>
            </div>
            <div className="form-group">
              <label>Department</label>
              <input type="text" value={newGroup.department} onChange={e => setNewGroup({ ...newGroup, department: e.target.value })} placeholder="CSE / ECE / ALL" />
            </div>
            <div className="form-group">
              <label>Program</label>
              <input type="text" value={newGroup.program} onChange={e => setNewGroup({ ...newGroup, program: e.target.value })} placeholder="B.Tech / M.Tech / MBA / ALL" />
            </div>
            <div className="form-group full">
              <label>Targets (comma or newline separated emails, +91 phone numbers, or @telegram_chat)</label>
              <textarea rows={2} value={newGroup.targets} onChange={e => setNewGroup({ ...newGroup, targets: e.target.value })} required />
            </div>
            <div className="form-group full">
              <button className="btn btn-primary" type="submit"><Plus size={14} /> Add Recipient Group</button>
            </div>
          </form>
        </div>

        {/* Add User */}
        <div className="card">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Shield size={17} /> Add Super Admin / HOD Account</h3>
          </div>
          <form onSubmit={addUser} className="form-grid">
            <div className="form-group full">
              <label>Full Name *</label>
              <input type="text" value={newUser.name} onChange={e => setNewUser({ ...newUser, name: e.target.value })} placeholder="Dr. S. Lakshmi (HOD - CSM)" required />
            </div>
            <div className="form-group full">
              <label>Institutional Email *</label>
              <input type="email" value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })} placeholder="hod.csm@mlritm.ac.in" required />
            </div>
            <div className="form-group">
              <label>Role</label>
              <select value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value })}>
                <option value="hod">HOD (Department Scoped)</option>
                <option value="super_admin">Super Admin (Full Control)</option>
              </select>
            </div>
            <div className="form-group">
              <label>Department (for HOD)</label>
              <select value={newUser.department} onChange={e => setNewUser({ ...newUser, department: e.target.value })} disabled={newUser.role === 'super_admin'}>
                {['CSE', 'CSM', 'CSD', 'CIVIL', 'EEE', 'ECE', 'MECH', 'CAD/CAM', 'ES', 'SE', 'MBA'].map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="form-group full">
              <label>Initial Password *</label>
              <input type="password" value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })} required />
            </div>
            <div className="form-group full">
              <button className="btn btn-primary" type="submit"><Plus size={14} /> Create User</button>
            </div>
          </form>
        </div>
      </div>

      {/* Existing Groups Table */}
      <div className="card" style={{ padding: 0 }}>
        <div className="card-header" style={{ padding: '16px 20px 0' }}>
          <h3>Configured Circulation Groups ({groups.length})</h3>
        </div>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Group Name</th>
                <th>Channel</th>
                <th>Type</th>
                <th>Dept / Program</th>
                <th>Targets</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {groups.map(g => (
                <tr key={g.id}>
                  <td style={{ fontWeight: 600 }}>{g.name}</td>
                  <td><StatusBadge status={g.channel === 'email' ? 'info' : 'success'} label={g.channel.toUpperCase()} /></td>
                  <td>{g.group_type}</td>
                  <td>{g.department} · {g.program}</td>
                  <td style={{ fontSize: 12, maxWidth: 320 }}>{g.targets.join(', ')}</td>
                  <td>
                    <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => deleteGroup(g.id)}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Users & Audit Logs */}
      <div className="grid-2">
        <div className="card" style={{ padding: 0 }}>
          <div className="card-header" style={{ padding: '16px 20px 0' }}>
            <h3>Dashboard Users</h3>
          </div>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Dept</th><th></th></tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td style={{ fontSize: 12 }}>{u.email}</td>
                    <td><StatusBadge status={u.role === 'super_admin' ? 'info' : 'neutral'} label={u.role} /></td>
                    <td>{u.department || 'ALL'}</td>
                    <td>
                      <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => deleteUser(u.id)}>
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ padding: 0 }}>
          <div className="card-header" style={{ padding: '16px 20px 0' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}><History size={16} /> Recent Audit Logs</h3>
          </div>
          <div className="table-wrap" style={{ border: 'none', maxHeight: 320 }}>
            <table>
              <thead>
                <tr><th>Time</th><th>Actor</th><th>Action</th><th>Details</th></tr>
              </thead>
              <tbody>
                {logs.slice(0, 20).map(l => (
                  <tr key={l.id}>
                    <td style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>{(l.created_at || '').slice(0, 16)}</td>
                    <td style={{ fontSize: 12 }}>{l.user_email}</td>
                    <td style={{ fontSize: 11.5, fontWeight: 700 }}>{l.action}</td>
                    <td style={{ fontSize: 12 }}>{l.details}</td>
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

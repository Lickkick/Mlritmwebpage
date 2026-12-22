import React, { useEffect, useState } from 'react';
import { Award, Users, CheckCircle2, Trophy, Download } from 'lucide-react';
import { api } from '../api';
import { DepartmentComparisonChart, HorizontalBarChart } from '../components/Charts';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api('/api/achievements/analytics').then(setData).catch(() => {});
  }, []);

  if (!data) return <div className="card">Loading analytics...</div>;
  const { summary, byDepartment, byProgram, byPosition } = data;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Registrations</div>
            <div className="stat-value">{summary.totalRegistered}</div>
          </div>
          <div className="stat-icon" style={{ background: '#eff6ff', color: '#1e3a8a' }}><Users size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Verified Participations</div>
            <div className="stat-value">{summary.participated}</div>
            <div className="stat-sub">{summary.totalReports} total report(s)</div>
          </div>
          <div className="stat-icon" style={{ background: '#e0f2fe', color: '#0369a1' }}><CheckCircle2 size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Qualified / Finalists</div>
            <div className="stat-value">{summary.qualified}</div>
            <div className="stat-sub">{summary.finalists} finalist position(s)</div>
          </div>
          <div className="stat-icon" style={{ background: '#fef3c7', color: '#b45309' }}><Award size={20} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Awards &amp; Prizes Won</div>
            <div className="stat-value">{summary.awardsWon}</div>
          </div>
          <div className="stat-icon" style={{ background: '#dcfce7', color: '#15803d' }}><Trophy size={20} /></div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Department-wise Participation, Finalists &amp; Winners</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <a className="btn btn-outline btn-sm" href="/api/achievements/export/xlsx">
              <Download size={13} /> Excel Report
            </a>
            <a className="btn btn-outline btn-sm" href="/api/achievements/export/pdf">
              <Download size={13} /> PDF Report
            </a>
          </div>
        </div>
        <DepartmentComparisonChart data={byDepartment} />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3>Program-wise Registrations</h3>
          </div>
          <HorizontalBarChart items={byProgram} labelKey="program" valueKey="count" color="#0284c7" />
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Achievement Position Breakdown</h3>
          </div>
          <HorizontalBarChart items={byPosition} labelKey="position" valueKey="count" color="#15803d" />
        </div>
      </div>
    </div>
  );
}

import React from 'react';

export function HorizontalBarChart({ items = [], labelKey = 'label', valueKey = 'value', color = '#1e3a8a', emptyText = 'No data yet' }) {
  if (!items.length) {
    return <p style={{ color: 'var(--text-subtle)', fontSize: 13 }}>{emptyText}</p>;
  }
  const max = Math.max(...items.map(i => Number(i[valueKey] || 0)), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {items.map((item, idx) => {
        const val = Number(item[valueKey] || 0);
        const pct = Math.round((val / max) * 100);
        return (
          <div key={idx}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
              <span style={{ fontWeight: 600 }}>{item[labelKey]}</span>
              <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>{val}</span>
            </div>
            <div style={{ height: 9, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 999, transition: 'width 0.3s ease' }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DepartmentComparisonChart({ data = [] }) {
  if (!data.length) {
    return <p style={{ color: 'var(--text-subtle)', fontSize: 13 }}>No department participation data yet.</p>;
  }
  const max = Math.max(...data.map(d => Math.max(d.registered, d.participated, d.finalists, d.winners)), 1);

  return (
    <div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12, marginBottom: 14 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: '#94a3b8' }} /> Registered</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: '#0284c7' }} /> Participated</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: '#f59e0b' }} /> Finalists</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: '#15803d' }} /> Winners/Awards</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {data.map((d) => (
          <div key={d.department} style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 8, border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
              <span>{d.department}</span>
              <span style={{ color: 'var(--text-subtle)', fontWeight: 500 }}>
                Reg: {d.registered} · Part: {d.participated} · Fin: {d.finalists} · Win: {d.winners}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {[
                { val: d.registered, col: '#94a3b8' },
                { val: d.participated, col: '#0284c7' },
                { val: d.finalists, col: '#f59e0b' },
                { val: d.winners, col: '#15803d' }
              ].map((b, i) => (
                <div key={i} style={{ height: 7, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ width: `${Math.round((b.val / max) * 100)}%`, height: '100%', background: b.col }} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

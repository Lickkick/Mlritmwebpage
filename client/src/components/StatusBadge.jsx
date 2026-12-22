import React from 'react';

const LABELS = {
  pending: 'Pending Review',
  approved: 'Approved',
  circulated: 'Circulated',
  rejected: 'Rejected',
  sent: 'Sent',
  scheduled: 'Scheduled',
  pending_approval: 'Awaiting Approval',
  paused: 'Paused',
  cancelled: 'Cancelled',
  submitted: 'Submitted',
  failed: 'Failed',
  demo: 'Demo / Dry-Run',
  live: 'Live Delivery',
  awaiting_credentials: 'Awaiting Credentials',
  configured: 'Configured',
  connected: 'Connected',
  meta_cloud_api: 'Meta Cloud API',
  webhook_relay: 'Webhook Relay'
};

export default function StatusBadge({ status, label }) {
  const key = String(status || 'neutral').toLowerCase();
  const text = label || LABELS[key] || status;
  return <span className={`badge badge-${key}`}>{text}</span>;
}

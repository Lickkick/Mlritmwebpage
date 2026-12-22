export interface Contact {
  id: string;
  name: string;
  email: string;
  phone: string;
  optIn: boolean;
  tags: string[];
}

export interface Template {
  id: string;
  name: string;
  channel: 'whatsapp' | 'email';
  subject?: string;
  body: string;
}

export interface Campaign {
  id: string;
  name: string;
  channel: 'whatsapp' | 'email' | 'both';
  templateName: string;
  recipientCount: number;
  scheduledAt: string;
  status: 'scheduled' | 'completed' | 'failed';
}

export interface MessageLog {
  id: string;
  recipientName: string;
  recipient: string;
  channel: 'whatsapp' | 'email';
  templateName: string;
  status: 'sent' | 'delivered' | 'failed' | 'scheduled';
  timestamp: string;
  error?: string;
}

export const INITIAL_CONTACTS: Contact[] = [
  { id: 'c1', name: 'Aarav Sharma', email: 'aarav@mlritm.ac.in', phone: '+919876543210', optIn: true, tags: ['B.Tech CSE', 'Hackathons'] },
  { id: 'c2', name: 'Sneha Reddy', email: 'sneha@mlritm.ac.in', phone: '+919876543211', optIn: true, tags: ['B.Tech ECE', 'IoT'] },
  { id: 'c3', name: 'Karthik Varma', email: 'karthik@mlritm.ac.in', phone: '+919876543212', optIn: true, tags: ['B.Tech CSM'] },
  { id: 'c4', name: 'Divya Sai Sri', email: 'divya@mlritm.ac.in', phone: '+919876543213', optIn: false, tags: ['B.Tech CSD'] },
  { id: 'c5', name: 'Pranav Kulkarni', email: 'pranav@mlritm.ac.in', phone: '+919876543214', optIn: true, tags: ['MBA', 'Startups'] }
];

export const INITIAL_TEMPLATES: Template[] = [
  {
    id: 't1',
    name: 'Competition Alert (WhatsApp)',
    channel: 'whatsapp',
    body: 'Hi {{name}}, Smart India Hackathon 2026 registrations close on Dec 15. Tap the link to confirm your spot and unlock the official portal.'
  },
  {
    id: 't2',
    name: 'Next-Day Follow-up (Email)',
    channel: 'email',
    subject: 'Share your achievement from {{event_name}}',
    body: 'Hi {{name}},\n\nHope {{event_name}} went great! Please take 2 minutes to submit your participation details and certificate using your personal link.\n\nBest,\nPulse Messaging'
  },
  {
    id: 't3',
    name: 'Product Launch Update (Email)',
    channel: 'email',
    subject: 'Introducing Pulse 2.0 — Automated WhatsApp & Email',
    body: 'Hello {{name}},\n\nYour automated messaging workspace is ready. Schedule your first multi-channel campaign in under 60 seconds.'
  }
];

export const INITIAL_CAMPAIGNS: Campaign[] = [
  {
    id: 'cmp1',
    name: 'T-Hub Hackathon Broadcast',
    channel: 'both',
    templateName: 'Competition Alert (WhatsApp)',
    recipientCount: 420,
    scheduledAt: '2026-12-06 10:00',
    status: 'completed'
  },
  {
    id: 'cmp2',
    name: 'Next-Day Achievement Reminder',
    channel: 'email',
    templateName: 'Next-Day Follow-up (Email)',
    recipientCount: 86,
    scheduledAt: '2026-12-07 09:00',
    status: 'scheduled'
  }
];

export const INITIAL_LOGS: MessageLog[] = [
  { id: 'm1', recipientName: 'Aarav Sharma', recipient: '+919876543210', channel: 'whatsapp', templateName: 'Competition Alert (WhatsApp)', status: 'delivered', timestamp: '2026-12-06 08:42' },
  { id: 'm2', recipientName: 'Sneha Reddy', recipient: 'sneha@mlritm.ac.in', channel: 'email', templateName: 'Next-Day Follow-up (Email)', status: 'delivered', timestamp: '2026-12-06 08:41' },
  { id: 'm3', recipientName: 'Karthik Varma', recipient: '+919876543212', channel: 'whatsapp', templateName: 'Competition Alert (WhatsApp)', status: 'sent', timestamp: '2026-12-06 08:39' },
  { id: 'm4', recipientName: 'Divya Sai Sri', recipient: 'divya@mlritm.ac.in', channel: 'email', templateName: 'Product Launch Update (Email)', status: 'failed', timestamp: '2026-12-06 08:30', error: 'Recipient opted out' },
  { id: 'm5', recipientName: 'Pranav Kulkarni', recipient: '+919876543214', channel: 'whatsapp', templateName: 'Competition Alert (WhatsApp)', status: 'delivered', timestamp: '2026-12-06 08:15' }
];

export const SEVEN_DAY_STATS = [
  { day: 'Mon', sent: 142, delivered: 138, failed: 4 },
  { day: 'Tue', sent: 198, delivered: 193, failed: 5 },
  { day: 'Wed', sent: 176, delivered: 174, failed: 2 },
  { day: 'Thu', sent: 264, delivered: 259, failed: 5 },
  { day: 'Fri', sent: 312, delivered: 305, failed: 7 },
  { day: 'Sat', sent: 224, delivered: 220, failed: 4 },
  { day: 'Sun', sent: 289, delivered: 284, failed: 5 }
];

import React from 'react';
import Link from 'next/link';
import { MessageSquare, Mail, CalendarClock, ArrowRight, Check, Sparkles } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Apple-style Navbar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-black/80 border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold text-lg tracking-tight">
            <span className="w-7 h-7 rounded-lg bg-[#0071E3] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <span>Pulse</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#86868B]">
            <a href="#features" className="hover:text-[#1D1D1F] dark:hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-[#1D1D1F] dark:hover:text-white transition-colors">How it works</a>
            <a href="#pricing" className="hover:text-[#1D1D1F] dark:hover:text-white transition-colors">Pricing</a>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href="/login" className="apple-btn-secondary py-2 px-4 text-xs sm:text-sm">Sign In</Link>
            <Link href="/dashboard" className="apple-btn-primary py-2 px-4 text-xs sm:text-sm">Get Started</Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-5xl mx-auto px-6 pt-24 pb-20 text-center animate-fade-up">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-xs font-medium text-[#86868B] mb-6">
            WhatsApp Business Cloud API + Resend Email
          </div>
          <h1 className="text-5xl sm:text-7xl font-bold tracking-tight leading-[1.04] mb-6">
            Messaging, <span className="text-[#0071E3]">perfected.</span>
          </h1>
          <p className="text-lg sm:text-xl text-[#86868B] max-w-2xl mx-auto mb-10 leading-relaxed">
            Reach every contact on WhatsApp and Email from one calm, automated workspace. Built for reliability, consent, and zero clutter.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/login" className="apple-btn-primary px-7 py-3.5 text-base">
              Get Started <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/dashboard" className="apple-btn-secondary px-7 py-3.5 text-base">
              Live Dashboard Demo
            </Link>
          </div>
        </section>

        {/* 3-Feature Section */}
        <section id="features" className="max-w-6xl mx-auto px-6 py-20">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">Three pillars. Zero noise.</h2>
            <p className="text-[#86868B] text-base sm:text-lg">Official APIs and smart scheduling designed to feel effortless.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: MessageSquare,
                title: 'WhatsApp Cloud API',
                desc: 'Send pre-approved template broadcasts via Meta’s official API with webhook signature verification and automatic STOP opt-out handling.'
              },
              {
                icon: Mail,
                title: 'Transactional Email',
                desc: 'Deliver crisp HTML & text emails powered by Resend with SPF, DKIM, and DMARC alignment so announcements land in the primary inbox.'
              },
              {
                icon: CalendarClock,
                title: 'Precision Scheduling',
                desc: 'Queue single or multi-channel campaigns ahead of time with confirmation safeguards, idempotency keys, and real-time delivery logs.'
              }
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="apple-card-hover p-8 rounded-3xl">
                  <div className="w-12 h-12 rounded-2xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center mb-6">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-semibold mb-3">{f.title}</h3>
                  <p className="text-sm text-[#86868B] leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-20">
          <div className="apple-card rounded-3xl p-8 sm:p-14">
            <div className="text-center mb-12">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">How it works</h2>
              <p className="text-[#86868B]">From contact import to verified delivery in three calm steps.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {[
                { step: '01', title: 'Import Contacts', desc: 'Upload a CSV or add contacts individually with explicit opt-in tracking.' },
                { step: '02', title: 'Pick a Template', desc: 'Craft reusable WhatsApp & Email templates with live variable previews.' },
                { step: '03', title: 'Schedule & Track', desc: 'Confirm your campaign, send immediately or later, and monitor every delivery.' }
              ].map(s => (
                <div key={s.step}>
                  <div className="text-xs font-bold tracking-widest text-[#0071E3] mb-2">STEP {s.step}</div>
                  <h3 className="text-xl font-semibold mb-2">{s.title}</h3>
                  <p className="text-sm text-[#86868B] leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="max-w-5xl mx-auto px-6 py-20">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">Simple, transparent pricing.</h2>
            <p className="text-[#86868B]">Start free with Supabase, Resend, and Meta Cloud API.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="apple-card p-8 rounded-3xl flex flex-col justify-between">
              <div>
                <div className="text-sm font-semibold text-[#86868B] mb-2">Starter</div>
                <div className="text-4xl font-bold mb-1">$0 <span className="text-base font-normal text-[#86868B]">/ month</span></div>
                <p className="text-sm text-[#86868B] mb-6">Ideal for clubs, colleges, and early teams.</p>
                <ul className="space-y-3 text-sm mb-8">
                  {['Up to 1,000 contacts', 'Resend free tier (3,000 emails/mo)', 'Meta Cloud API pay-as-you-go', 'Row-level security included'].map(i => (
                    <li key={i} className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#0071E3]" /> {i}</li>
                  ))}
                </ul>
              </div>
              <Link href="/login" className="apple-btn-secondary w-full">Start Free</Link>
            </div>

            <div className="apple-card p-8 rounded-3xl border-2 border-[#0071E3] flex flex-col justify-between">
              <div>
                <div className="text-sm font-semibold text-[#0071E3] mb-2">Scale</div>
                <div className="text-4xl font-bold mb-1">$29 <span className="text-base font-normal text-[#86868B]">/ month</span></div>
                <p className="text-sm text-[#86868B] mb-6">For high-volume teams and automated workflows.</p>
                <ul className="space-y-3 text-sm mb-8">
                  {['Unlimited contacts & CSV sync', 'Priority queue & webhook retries', 'Custom sending domain & DMARC', 'Dedicated audit & compliance logs'].map(i => (
                    <li key={i} className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#0071E3]" /> {i}</li>
                  ))}
                </ul>
              </div>
              <Link href="/login" className="apple-btn-primary w-full">Get Started</Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-black/[0.06] dark:border-white/[0.08] py-10 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#86868B]">
          <span>© 2026 Pulse Messaging. Designed with clarity.</span>
          <div className="flex gap-6">
            <Link href="/login" className="hover:text-[#1D1D1F] dark:hover:text-white">Sign In</Link>
            <Link href="/dashboard" className="hover:text-[#1D1D1F] dark:hover:text-white">Dashboard</Link>
            <a href="#features" className="hover:text-[#1D1D1F] dark:hover:text-white">Security</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

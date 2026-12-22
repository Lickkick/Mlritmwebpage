'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, ArrowLeft } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import { useToast } from '@/components/ToastProvider';
import { getSupabaseClient } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('alex@pulse.app');
  const [password, setPassword] = useState('••••••••');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        const { error } = mode === 'login'
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({ email, password });
        if (error) throw error;
      }
      showToast(mode === 'login' ? 'Signed in successfully' : 'Account created');
      router.push('/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed';
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signInWithOAuth({ provider: 'google' });
      return;
    }
    showToast('Signed in with Google (Demo Mode)');
    router.push('/dashboard');
  }

  return (
    <div className="min-h-screen flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md mx-auto my-auto animate-fade-up">
        <div className="apple-card rounded-3xl p-8 sm:p-10">
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-11 h-11 rounded-2xl bg-[#0071E3] text-white flex items-center justify-center mb-4">
              <Sparkles className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              {mode === 'login' ? 'Sign in to Pulse' : 'Create your account'}
            </h1>
            <p className="text-sm text-[#86868B] mt-1">
              {mode === 'login' ? 'Access your WhatsApp & Email workspace' : 'Start automating in under a minute'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            className="apple-btn-secondary w-full mb-5 py-2.5"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            Continue with Google
          </button>

          <div className="relative flex py-2 items-center mb-5">
            <div className="flex-grow border-t border-black/10 dark:border-white/10" />
            <span className="flex-shrink mx-3 text-xs text-[#86868B]">or with email</span>
            <div className="flex-grow border-t border-black/10 dark:border-white/10" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#86868B] mb-1.5">Email</label>
              <input
                type="email"
                className="apple-input"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#86868B] mb-1.5">Password</label>
              <input
                type="password"
                className="apple-input"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" disabled={loading} className="apple-btn-primary w-full py-3 mt-2">
              {loading ? 'Please wait...' : (mode === 'login' ? 'Sign In' : 'Create Account')}
            </button>
          </form>

          <div className="text-center mt-6 text-xs text-[#86868B]">
            {mode === 'login' ? (
              <>
                New to Pulse?{' '}
                <button type="button" onClick={() => setMode('signup')} className="text-[#0071E3] font-medium hover:underline">
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button type="button" onClick={() => setMode('login')} className="text-[#0071E3] font-medium hover:underline">
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-[#86868B]">
        Protected by Supabase Auth &amp; Row-Level Security
      </div>
    </div>
  );
}

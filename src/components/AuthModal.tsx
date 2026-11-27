'use client';

import React, { useState, useEffect } from 'react';
import { X, Lock, Mail, User, ArrowRight, Loader2 } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: { id: string; name: string; email: string }) => void;
  onShowToast: (type: 'success' | 'error' | 'info', msg: string) => void;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onShowToast,
  initialMode = 'login',
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg('');
  }, [initialMode, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password.trim() || (mode === 'register' && !name.trim())) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }

    setIsLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body = mode === 'register' ? { name, email, password } : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (res.ok && data.user) {
        onShowToast(
          'success',
          mode === 'register'
            ? `Welcome, ${data.user.name}. Your workspace is ready.`
            : `Signed in as ${data.user.name}.`
        );
        onSuccess(data.user);
        onClose();
      } else {
        setErrorMsg(data.error || 'Authentication failed. Please check your credentials.');
      }
    } catch {
      setErrorMsg('Unable to reach the authentication service. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoAccess = async () => {
    setErrorMsg('');
    setIsDemoLoading(true);
    const demoCreds = {
      name: 'Alex Rivera',
      email: 'demo@brainsync.app',
      password: 'BrainSyncDemo2026!',
    };
    try {
      let res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: demoCreds.email, password: demoCreds.password }),
      });

      if (!res.ok) {
        res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(demoCreds),
        });
      }

      const data = await res.json();
      if (res.ok && data.user) {
        onShowToast('success', 'Signed into demo workspace.');
        onSuccess(data.user);
        onClose();
      } else {
        setErrorMsg(data.error || 'Could not open demo account.');
      }
    } catch {
      setErrorMsg('Network error while opening demo account.');
    } finally {
      setIsDemoLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#181A18]/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-[#FFFFFF] border border-[#E6E3DA] rounded-2xl p-6 shadow-xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#8A8F8A] hover:text-[#181A18] hover:bg-[#F4F2EC] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Brand Header */}
        <div className="space-y-1.5 pt-1">
          <div className="w-9 h-9 rounded-lg bg-[#1F6F54] text-white flex items-center justify-center font-bold text-sm mb-3">
            B
          </div>
          <h2 id="auth-modal-heading" className="font-editorial text-2xl font-semibold text-[#181A18] tracking-tight">
            {mode === 'login' ? 'Sign in to BrainSync' : 'Create your workspace'}
          </h2>
          <p className="text-xs text-[#5C615C] leading-relaxed">
            {mode === 'login'
              ? 'Sync your notes, documents, and research threads across devices.'
              : 'Save unlimited documents, persistent research history, and full-library search.'}
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 bg-[#F3F1EB] p-1 rounded-xl border border-[#E6E3DA]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-[#FFFFFF] text-[#181A18] shadow-xs border border-[#E6E3DA]'
                : 'text-[#5C615C] hover:text-[#181A18]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-[#FFFFFF] text-[#181A18] shadow-xs border border-[#E6E3DA]'
                : 'text-[#5C615C] hover:text-[#181A18]'
            }`}
          >
            Create account
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div className="space-y-1">
              <label htmlFor="auth-name" className="text-xs font-medium text-[#5C615C] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#8A8F8A]" />
                <span>Full name</span>
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                required
                className="w-full bg-[#FFFFFF] border border-[#D4CFC3] rounded-xl px-3.5 py-2.5 text-sm text-[#181A18] placeholder-[#8A8F8A] focus:outline-none focus:border-[#1F6F54] focus:ring-2 focus:ring-[#1F6F54]/15"
              />
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="auth-email" className="text-xs font-medium text-[#5C615C] flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#8A8F8A]" />
              <span>Email address</span>
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
              className="w-full bg-[#FFFFFF] border border-[#D4CFC3] rounded-xl px-3.5 py-2.5 text-sm text-[#181A18] placeholder-[#8A8F8A] focus:outline-none focus:border-[#1F6F54] focus:ring-2 focus:ring-[#1F6F54]/15"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="auth-password" className="text-xs font-medium text-[#5C615C] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#8A8F8A]" />
              <span>Password</span>
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              required
              minLength={6}
              className="w-full bg-[#FFFFFF] border border-[#D4CFC3] rounded-xl px-3.5 py-2.5 text-sm text-[#181A18] placeholder-[#8A8F8A] focus:outline-none focus:border-[#1F6F54] focus:ring-2 focus:ring-[#1F6F54]/15"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || isDemoLoading}
            className="w-full py-2.5 px-4 bg-[#1F6F54] hover:bg-[#165640] text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="flex items-center gap-3 text-[11px] text-[#8A8F8A]">
          <div className="flex-1 h-px bg-[#E6E3DA]" />
          <span>or</span>
          <div className="flex-1 h-px bg-[#E6E3DA]" />
        </div>

        <button
          type="button"
          onClick={handleDemoAccess}
          disabled={isLoading || isDemoLoading}
          className="w-full py-2.5 px-4 bg-[#FAF9F6] hover:bg-[#F3F1EB] text-[#181A18] border border-[#D4CFC3] text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {isDemoLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1F6F54]" />
          ) : (
            <span>Continue with demo account</span>
          )}
        </button>
      </div>
    </div>
  );
};

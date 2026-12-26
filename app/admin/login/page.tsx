'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, AlertCircle, ArrowRight } from 'lucide-react';
import { loginAdminAction } from '@/app/actions/admin';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@communityhall.gov.in');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await loginAdminAction({ email, password });
    setLoading(false);

    if (res.success) {
      router.push('/admin/bookings');
      router.refresh();
    } else {
      setError(res.error || 'Invalid credentials');
    }
  };

  return (
    <div className="min-h-[82dvh] flex items-center justify-center px-4 py-12 bg-mist">
      <div className="max-w-md w-full bg-white rounded-[24px] p-8 sm:p-10 space-y-6">
        <div className="text-center space-y-2">
          <img
            src="/logo.webp"
            alt="Venuo logo"
            width={48}
            height={48}
            className="w-12 h-12 rounded-xl object-contain mx-auto"
          />
          <h1 className="text-[24px] font-semibold text-ink tracking-tight">
            Admin sign in
          </h1>
          <p className="text-[14px] text-grey">
            Authorized hall officers and administrators only.
          </p>
        </div>

        {error && (
          <div className="p-3.5 bg-[#C4153B]/10 text-red text-[13px] rounded-[12px] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <label className="block">
            <span className="block text-[13px] font-medium text-ink mb-1.5">Email</span>
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="venuo-input pl-10"
              />
              <Mail className="w-4 h-4 text-grey absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            </div>
          </label>

          <label className="block">
            <span className="block text-[13px] font-medium text-ink mb-1.5">Password</span>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="venuo-input pl-10"
              />
              <Lock className="w-4 h-4 text-grey absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            </div>
          </label>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            <span>{loading ? 'Signing in…' : 'Sign in'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        <div className="bg-mist p-4 rounded-[14px] text-center text-[12px] text-grey space-y-0.5">
          <p className="font-medium text-ink">Demo credentials</p>
          <p>admin@communityhall.gov.in · admin123</p>
        </div>
      </div>
    </div>
  );
}

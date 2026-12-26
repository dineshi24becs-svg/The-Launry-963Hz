import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';

type AuthTab = 'login' | 'register' | 'admin';

export function AccountPage() {
  const { user, setSession, navigate, signOut } = useApp();
  const [tab, setTab] = useState<AuthTab>('login');
  const [adminClaimed, setAdminClaimed] = useState<boolean | null>(null);
  const [expectedAdminId, setExpectedAdminId] = useState('Santhosh');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [adminId, setAdminId] = useState('Santhosh');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ claimed: boolean; adminId?: string }>('/api/auth/admin-status')
      .then((res) => {
        setAdminClaimed(res.claimed);
        if (res.adminId) {
          setExpectedAdminId(res.adminId);
          setAdminId(res.adminId);
        }
      })
      .catch(() => setAdminClaimed(true));
  }, []);

  if (user) {
    return (
      <div className="max-w-[520px] mx-auto px-5 py-20 space-y-6">
        <h1 className="font-display text-3xl font-semibold">Signed in as {user.name}</h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          {user.username ? `Admin ID: ${user.username}` : user.email} ·{' '}
          {user.role === 'admin' ? 'Administrator' : 'Customer account'}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate(user.role === 'admin' ? '/admin' : '/dashboard')}
            className="px-5 py-2.5 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] dark:bg-[#FFFFFF] dark:text-[#0F172A] cursor-pointer"
          >
            Open {user.role === 'admin' ? 'Admin' : 'Customer'} Dashboard
          </button>
          <button
            type="button"
            onClick={signOut}
            className="px-5 py-2.5 text-sm font-medium rounded-sm border border-[#C6D3E1] dark:border-[#2A3E52] cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const isAdminSetupMode = tab === 'admin' && adminClaimed === false;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      let endpoint = '/api/auth/login';
      let body: Record<string, string> = {};

      if (tab === 'login') {
        endpoint = '/api/auth/login';
        body = { identifier: email, password };
      } else if (tab === 'register') {
        endpoint = '/api/auth/register';
        body = { name, email, phone, password };
      } else if (isAdminSetupMode) {
        endpoint = '/api/auth/setup-admin';
        body = { username: adminId, name: adminId, password };
      } else {
        endpoint = '/api/auth/login';
        body = { identifier: adminId, password };
      }

      const res = await apiRequest<{ user: UserProfile; token: string }>(endpoint, {
        method: 'POST',
        body,
      });

      setSession(res.user, res.token);
      navigate(res.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[480px] mx-auto px-5 py-14 md:py-20 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Account Access</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          {tab === 'login'
            ? 'Customer sign in.'
            : tab === 'register'
              ? 'Create account.'
              : isAdminSetupMode
                ? `Set up admin: ${expectedAdminId}`
                : 'Admin login.'}
        </h1>
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          {tab === 'admin'
            ? isAdminSetupMode
              ? `Create the password for Admin ID "${expectedAdminId}" once to lock exclusive access to the Admin Dashboard.`
              : `Restricted strictly to Admin ID "${expectedAdminId}".`
            : 'Manage upcoming laundry drop-offs, request reschedules, and view booking history.'}
        </p>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#F0F4F8] dark:bg-[#121C27] rounded-sm">
        <button
          type="button"
          onClick={() => {
            setTab('login');
            setError(null);
            setPassword('');
          }}
          className={`flex-1 py-2 text-xs font-medium rounded-sm cursor-pointer transition-colors whitespace-nowrap ${
            tab === 'login'
              ? 'bg-[#F8FAFC] dark:bg-[#1D2E3E] text-[#0F172A] dark:text-[#F1F5F9]'
              : 'text-[#475569] dark:text-[#94A3B8]'
          }`}
        >
          Customer Login
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('register');
            setError(null);
            setPassword('');
          }}
          className={`flex-1 py-2 text-xs font-medium rounded-sm cursor-pointer transition-colors whitespace-nowrap ${
            tab === 'register'
              ? 'bg-[#F8FAFC] dark:bg-[#1D2E3E] text-[#0F172A] dark:text-[#F1F5F9]'
              : 'text-[#475569] dark:text-[#94A3B8]'
          }`}
        >
          Register
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('admin');
            setError(null);
            setPassword('');
          }}
          className={`flex-1 py-2 text-xs font-medium rounded-sm cursor-pointer transition-colors whitespace-nowrap ${
            tab === 'admin'
              ? 'bg-[#F8FAFC] dark:bg-[#1D2E3E] text-[#0F172A] dark:text-[#F1F5F9]'
              : 'text-[#475569] dark:text-[#94A3B8]'
          }`}
        >
          Admin ({expectedAdminId})
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3.5 text-sm border border-[#E6B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#241515] text-[#9B1C1C] dark:text-[#F28B82] rounded-sm">
            {error}
          </div>
        )}

        {tab === 'register' && (
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Full name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
            />
          </label>
        )}

        {tab === 'admin' ? (
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Admin ID</span>
            <input
              type="text"
              required
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              placeholder={expectedAdminId}
              className="w-full px-3.5 py-2.5 text-sm font-mono rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
            />
          </label>
        ) : (
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Email address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
            />
          </label>
        )}

        {tab === 'register' && (
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Phone / WhatsApp *</span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter your phone / WhatsApp number"
              className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
            />
          </label>
        )}

        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Password</span>
          <input
            type="password"
            required
            minLength={tab === 'register' ? 8 : isAdminSetupMode ? 6 : 1}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              isAdminSetupMode
                ? 'Choose administrator password (min. 6 characters)'
                : tab === 'register'
                  ? 'Minimum 8 characters'
                  : 'Enter password'
            }
            className="w-full px-3.5 py-2.5 text-sm rounded-sm border border-[#D1DCE7] dark:border-[#283B4E] bg-[#F8FAFC] dark:bg-[#111A24]"
          />
        </label>

        {isAdminSetupMode && (
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            This one-time setup locks administrator access to <strong>{expectedAdminId}</strong>. For stronger security, choose a unique password before publishing the site.
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 text-sm font-medium rounded-sm bg-[#0F4C81] text-[#F8FAFC] hover:bg-[#0B3A63] dark:bg-[#FFFFFF] dark:text-[#0F172A] disabled:opacity-60 cursor-pointer"
        >
          {loading
            ? 'Please wait...'
            : tab === 'login'
              ? 'Sign In'
              : tab === 'register'
                ? 'Create Customer Account'
                : isAdminSetupMode
                  ? `Lock Admin Account (${expectedAdminId})`
                  : 'Sign In to Admin Dashboard'}
        </button>
      </form>
    </div>
  );
}

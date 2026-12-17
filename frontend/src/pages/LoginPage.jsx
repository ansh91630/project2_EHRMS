import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, KeyRound, UserPlus, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', designation: '' });
  const [resetData, setResetData] = useState({ email: '', token: '', newPassword: '' });
  const [generatedToken, setGeneratedToken] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLoginOrRegister = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register(form);
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotRequest = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: resetData.email });
      setInfo(data.message);
      if (data.resetToken) {
        setGeneratedToken(data.resetToken);
        setResetData((prev) => ({ ...prev, token: data.resetToken }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate reset token');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/reset-password', {
        token: resetData.token,
        password: resetData.newPassword,
      });
      setInfo(data.message);
      setGeneratedToken('');
      setMode('login');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reset password');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (email) => {
    setMode('login');
    setError('');
    setForm((prev) => ({ ...prev, email, password: 'Password123!' }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid md:grid-cols-5 bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Left brand panel */}
        <div className="md:col-span-2 bg-indigo-700 text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-6">
              <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center font-bold text-lg">
                W
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">WorkPulse HRMS</h1>
                <p className="text-xs text-indigo-200">Centralized HR Operations</p>
              </div>
            </div>
            <p className="text-sm text-indigo-100 leading-relaxed mb-6">
              Manage employees, departments, attendance check-ins, leave approvals, and monthly payroll slips in one role-secured MERN workspace.
            </p>
          </div>

          <div className="bg-indigo-800/60 rounded-xl p-4 border border-indigo-500/30">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200 uppercase tracking-wider mb-2.5">
              <ShieldCheck className="h-4 w-4" />
              Demo Accounts (Seeded)
            </div>
            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={() => fillDemo('admin@hrms.com')}
                className="w-full text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                <span className="font-semibold block">Admin / HR</span>
                <span className="text-indigo-200">admin@hrms.com • Password123!</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('manager@hrms.com')}
                className="w-full text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                <span className="font-semibold block">Manager (Engineering)</span>
                <span className="text-indigo-200">manager@hrms.com • Password123!</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('rahul@hrms.com')}
                className="w-full text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                <span className="font-semibold block">Employee (Rahul Sharma)</span>
                <span className="text-indigo-200">rahul@hrms.com • Password123!</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right form panel */}
        <div className="md:col-span-3 p-8">
          <div className="flex gap-2 border-b border-slate-200 pb-4 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                mode === 'login' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                mode === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('forgot');
                setError('');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                mode === 'forgot' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <KeyRound className="h-4 w-4" />
              Reset Password
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
              {info}
            </div>
          )}

          {mode !== 'forgot' ? (
            <form onSubmit={handleLoginOrRegister} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Rahul Sharma"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                      <input
                        type="text"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="9876543210"
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Designation</label>
                      <input
                        type="text"
                        value={form.designation}
                        onChange={(e) => setForm({ ...form, designation: e.target.value })}
                        placeholder="Software Developer"
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@company.com"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In to Workspace'
                  : 'Create Employee Account'}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              <form onSubmit={handleForgotRequest} className="space-y-3">
                <label className="block text-sm font-medium text-slate-700">
                  1. Request Reset Token
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={resetData.email}
                    onChange={(e) => setResetData({ ...resetData, email: e.target.value })}
                    placeholder="Enter your registered email"
                    className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-900 cursor-pointer"
                  >
                    Get Token
                  </button>
                </div>
                {generatedToken && (
                  <p className="text-xs text-slate-600 bg-slate-100 p-2 rounded">
                    Demo Token: <code className="font-mono font-semibold">{generatedToken}</code>
                  </p>
                )}
              </form>

              <form onSubmit={handleResetSubmit} className="space-y-3 pt-3 border-t border-slate-200">
                <label className="block text-sm font-medium text-slate-700">
                  2. Set New Password
                </label>
                <input
                  type="text"
                  required
                  value={resetData.token}
                  onChange={(e) => setResetData({ ...resetData, token: e.target.value })}
                  placeholder="Paste reset token"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetData.newPassword}
                  onChange={(e) => setResetData({ ...resetData, newPassword: e.target.value })}
                  placeholder="New password (min 6 characters)"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

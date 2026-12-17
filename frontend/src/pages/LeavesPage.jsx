import { useEffect, useState } from 'react';
import { CalendarPlus, Check, XCircle } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const BADGES = {
  Pending: 'bg-amber-100 text-amber-800',
  Approved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-rose-100 text-rose-700',
};

export default function LeavesPage() {
  const { user } = useAuth();
  const canApprove = user?.role === 'Admin' || user?.role === 'Manager';

  const [balance, setBalance] = useState({ casual: 0, sick: 0, earned: 0 });
  const [leaves, setLeaves] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState({
    leaveType: 'Casual',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [balRes, listRes] = await Promise.all([
        api.get('/leaves/balance'),
        api.get('/leaves', { params: { status: statusFilter || undefined } }),
      ]);
      setBalance(balRes.data.leaveBalance || { casual: 0, sick: 0, earned: 0 });
      setLeaves(listRes.data.leaves || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleApply = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await api.post('/leaves', form);
      setMessage('Leave application submitted successfully.');
      setForm((prev) => ({ ...prev, reason: '' }));
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to apply for leave');
    }
  };

  const handleReview = async (id, status) => {
    const reviewComment = window.prompt(`Optional comment for ${status.toLowerCase()} leave:`, '') ?? '';
    try {
      await api.put(`/leaves/${id}/status`, { status, reviewComment });
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update leave status');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Leave Management</h1>
        <p className="text-sm text-slate-500">
          View leave balances, submit leave requests, and manage team approvals.
        </p>
      </div>

      {/* Leave Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold uppercase text-slate-500">Casual Leave</span>
          <p className="text-2xl font-bold text-indigo-600 mt-1">{balance.casual} days</p>
          <span className="text-xs text-slate-400">Available balance</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold uppercase text-slate-500">Sick Leave</span>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{balance.sick} days</p>
          <span className="text-xs text-slate-400">Available balance</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold uppercase text-slate-500">Earned Leave</span>
          <p className="text-2xl font-bold text-sky-600 mt-1">{balance.earned} days</p>
          <span className="text-xs text-slate-400">Available balance</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Apply Leave Form */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs h-fit">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
            <CalendarPlus className="h-4 w-4 text-indigo-600" />
            Apply for Leave
          </h2>
          {message && (
            <div className="mb-3 p-2.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs">{message}</div>
          )}
          {error && <div className="mb-3 p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs">{error}</div>}
          <form onSubmit={handleApply} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Leave Type</label>
              <select
                value={form.leaveType}
                onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="Casual">Casual Leave</option>
                <option value="Sick">Sick Leave</option>
                <option value="Earned">Earned Leave</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
                <input
                  type="date"
                  required
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reason *</label>
              <textarea
                rows={3}
                required
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Briefly describe the reason for leave..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
            >
              Submit Leave Request
            </button>
          </form>
        </div>

        {/* Leave History & Approvals */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {canApprove ? 'Team & Personal Leave Requests' : 'My Leave History'}
            </h2>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Type & Dates</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  {canApprove && <th className="px-4 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {leaves.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No leave requests found.
                    </td>
                  </tr>
                ) : (
                  leaves.map((l) => {
                    const isOwn = user?.employee?._id === l.employee?._id;
                    const showApproveButtons =
                      canApprove &&
                      l.status === 'Pending' &&
                      (user?.role === 'Admin' || !isOwn);
                    return (
                      <tr key={l._id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800">{l.employee?.name}</p>
                          <p className="text-xs text-slate-500">
                            {l.employee?.department?.name} • {l.employee?.employeeId}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-800">
                            {l.leaveType} ({l.days}d)
                          </p>
                          <p className="text-xs text-slate-500">
                            {new Date(l.startDate).toLocaleDateString()} →{' '}
                            {new Date(l.endDate).toLocaleDateString()}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-48">
                          <p>{l.reason}</p>
                          {l.reviewComment && (
                            <p className="text-slate-400 mt-0.5 italic">Note: {l.reviewComment}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              BADGES[l.status]
                            }`}
                          >
                            {l.status}
                          </span>
                        </td>
                        {canApprove && (
                          <td className="px-4 py-3 text-right">
                            {showApproveButtons ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => handleReview(l._id, 'Approved')}
                                  className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                  title="Approve"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleReview(l._id, 'Rejected')}
                                  className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                                  title="Reject"
                                >
                                  <XCircle className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

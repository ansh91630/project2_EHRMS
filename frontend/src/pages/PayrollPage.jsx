import { useEffect, useState } from 'react';
import { FileDown, Plus, Sparkles, CheckCircle2, X } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function PayrollPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const now = new Date();

  const [payrolls, setPayrolls] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [modalOpen, setModalOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    employee: '',
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    basicSalary: 45000,
    hra: 9000,
    transport: 2000,
    medical: 1500,
    bonus: 0,
    tax: 2000,
    pf: 5400,
    unpaidLeave: 0,
    other: 0,
    paymentStatus: 'Pending',
  });

  const loadData = async () => {
    try {
      const requests = [api.get('/payroll', { params: { month, year } })];
      if (isAdmin) requests.push(api.get('/employees'));
      const [payRes, empRes] = await Promise.all(requests);
      setPayrolls(payRes.data.payrolls || []);
      if (empRes) setEmployees(empRes.data.employees || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, [month, year]);

  const handleBulkGenerate = async () => {
    setMessage('');
    setError('');
    try {
      const { data } = await api.post('/payroll/generate', { month, year });
      setMessage(data.message);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate monthly payroll');
    }
  };

  const handleCreatePayroll = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/payroll', {
        employee: form.employee,
        month: Number(form.month),
        year: Number(form.year),
        basicSalary: Number(form.basicSalary),
        allowances: {
          hra: Number(form.hra),
          transport: Number(form.transport),
          medical: Number(form.medical),
          bonus: Number(form.bonus),
        },
        deductions: {
          tax: Number(form.tax),
          pf: Number(form.pf),
          unpaidLeave: Number(form.unpaidLeave),
          other: Number(form.other),
        },
        paymentStatus: form.paymentStatus,
      });
      setModalOpen(false);
      setMessage('Payroll record saved.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create payroll');
    }
  };

  const handleMarkPaid = async (id) => {
    try {
      await api.put(`/payroll/${id}`, { paymentStatus: 'Paid' });
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Update failed');
    }
  };

  const handleDownloadPdf = async (p) => {
    try {
      const res = await api.get(`/payroll/${p._id}/payslip`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `Payslip_${p.employee?.employeeId || 'EMP'}_${p.month}_${p.year}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Failed to download PDF salary slip');
    }
  };

  const totalNet = payrolls.reduce((s, p) => s + (p.netPay || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payroll & Salary Slips</h1>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? 'Define salary structures, generate monthly payroll, and issue PDF salary slips.'
              : 'View your monthly salary breakdown and download official PDF payslips.'}
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleBulkGenerate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Auto-Generate ({MONTH_NAMES[month - 1]})
            </button>
            <button
              onClick={() => {
                setForm((f) => ({
                  ...f,
                  employee: employees[0]?._id || '',
                  basicSalary: employees[0]?.salary || 45000,
                }));
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Custom Entry
            </button>
          </div>
        )}
      </div>

      {/* Period Filter & Summary */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div className="text-sm">
          <span className="text-slate-500">Total Net Payout: </span>
          <span className="text-lg font-bold text-slate-900">₹{totalNet.toLocaleString()}</span>
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Payroll Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Basic</th>
                <th className="px-4 py-3">Gross</th>
                <th className="px-4 py-3">Deductions</th>
                <th className="px-4 py-3">Net Pay</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Payslip / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {payrolls.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No payroll records found for {MONTH_NAMES[month - 1]} {year}.
                  </td>
                </tr>
              ) : (
                payrolls.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{p.employee?.name}</p>
                      <p className="text-xs text-slate-500">
                        {p.employee?.employeeId} • {p.employee?.department?.name}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {MONTH_NAMES[p.month - 1]} {p.year}
                    </td>
                    <td className="px-4 py-3">₹{p.basicSalary.toLocaleString()}</td>
                    <td className="px-4 py-3 text-slate-700">₹{p.grossSalary.toLocaleString()}</td>
                    <td className="px-4 py-3 text-rose-600">-₹{p.totalDeductions.toLocaleString()}</td>
                    <td className="px-4 py-3 font-bold text-emerald-700">₹{p.netPay.toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          p.paymentStatus === 'Paid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {isAdmin && p.paymentStatus === 'Pending' && (
                        <button
                          onClick={() => handleMarkPaid(p._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-medium cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Paid
                        </button>
                      )}
                      <button
                        onClick={() => handleDownloadPdf(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-medium cursor-pointer"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        PDF Slip
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Custom Payroll Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h2 className="text-lg font-bold text-slate-900">Create Payroll Record</h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePayroll} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Employee *</label>
                <select
                  required
                  value={form.employee}
                  onChange={(e) => {
                    const emp = employees.find((x) => x._id === e.target.value);
                    setForm({
                      ...form,
                      employee: e.target.value,
                      basicSalary: emp?.salary || 45000,
                      hra: Math.round((emp?.salary || 45000) * 0.2),
                      pf: Math.round((emp?.salary || 45000) * 0.12),
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {employees.map((e) => (
                    <option key={e._id} value={e._id}>
                      {e.name} ({e.employeeId})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Month</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={form.month}
                    onChange={(e) => setForm({ ...form, month: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Year</label>
                  <input
                    type="number"
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Basic Salary</label>
                  <input
                    type="number"
                    value={form.basicSalary}
                    onChange={(e) => setForm({ ...form, basicSalary: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <p className="text-xs font-semibold text-slate-500 pt-1">Allowances</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {['hra', 'transport', 'medical', 'bonus'].map((k) => (
                  <div key={k}>
                    <label className="block text-[11px] uppercase text-slate-600 mb-1">{k}</label>
                    <input
                      type="number"
                      min="0"
                      value={form[k]}
                      onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                ))}
              </div>
              <p className="text-xs font-semibold text-slate-500 pt-1">Deductions</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {['tax', 'pf', 'unpaidLeave', 'other'].map((k) => (
                  <div key={k}>
                    <label className="block text-[11px] uppercase text-slate-600 mb-1">{k}</label>
                    <input
                      type="number"
                      min="0"
                      value={form[k]}
                      onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
                >
                  Save Payroll
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { LogIn, LogOut, Clock, FileBarChart2 } from 'lucide-react';
import api from '../api/axios';

export default function AttendancePage() {
  const now = new Date();
  const [todayRecord, setTodayRecord] = useState(null);
  const [records, setRecords] = useState([]);
  const [report, setReport] = useState([]);
  const [tab, setTab] = useState('history'); // 'history' | 'report'
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [todayRes, listRes, reportRes] = await Promise.all([
        api.get('/attendance/today'),
        api.get('/attendance', { params: { month, year } }),
        api.get('/attendance/report', { params: { month, year } }),
      ]);
      setTodayRecord(todayRes.data.attendance);
      setRecords(listRes.data.records || []);
      setReport(reportRes.data.report || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, [month, year]);

  const handleAction = async (type) => {
    setMessage('');
    setError('');
    try {
      const { data } = await api.post(`/attendance/${type}`);
      setTodayRecord(data.attendance);
      setMessage(
        type === 'checkin'
          ? 'Checked in successfully!'
          : `Checked out! Working hours logged: ${data.attendance.workingHours} hrs.`
      );
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Attendance action failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance Management</h1>
          <p className="text-sm text-slate-500">
            Track daily check-in/check-out times, working hours, and monthly reports.
          </p>
        </div>
      </div>

      {/* Today's Check-in Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Today ({new Date().toLocaleDateString()})
            </h2>
            {!todayRecord ? (
              <p className="text-sm text-slate-500">You have not checked in yet today.</p>
            ) : (
              <p className="text-sm text-slate-600">
                Check-In:{' '}
                <span className="font-semibold">
                  {new Date(todayRecord.checkIn).toLocaleTimeString()}
                </span>
                {todayRecord.checkOut && (
                  <>
                    {' • '}Check-Out:{' '}
                    <span className="font-semibold">
                      {new Date(todayRecord.checkOut).toLocaleTimeString()}
                    </span>
                    {' • '}Total:{' '}
                    <span className="font-semibold text-emerald-700">
                      {todayRecord.workingHours} hrs
                    </span>
                  </>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => handleAction('checkin')}
            disabled={Boolean(todayRecord)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium disabled:opacity-40 cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            Check In
          </button>
          <button
            onClick={() => handleAction('checkout')}
            disabled={!todayRecord || Boolean(todayRecord?.checkOut)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium disabled:opacity-40 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Check Out
          </button>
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

      {/* Tabs & Month Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('history')}
            className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'history'
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            Attendance Logs
          </button>
          <button
            onClick={() => setTab('report')}
            className={`px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'report'
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <FileBarChart2 className="h-4 w-4" />
            Monthly Report
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2000, m - 1).toLocaleString('en', { month: 'long' })}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          />
        </div>
      </div>

      {tab === 'history' ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Check In</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3">Working Hours</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No attendance records for this month.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{r.date}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{r.employee?.name}</p>
                        <p className="text-xs text-slate-500">{r.employee?.employeeId}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {new Date(r.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {r.checkOut
                          ? new Date(r.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : '—'}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{r.workingHours} hrs</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            r.status === 'Present'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Employee ID</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Days Logged</th>
                  <th className="px-4 py-3">Present</th>
                  <th className="px-4 py-3">Half-Day</th>
                  <th className="px-4 py-3">Total Hours</th>
                  <th className="px-4 py-3">Avg Hours/Day</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {report.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No monthly summary data available.
                    </td>
                  </tr>
                ) : (
                  report.map((row) => (
                    <tr key={row.employeeId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{row.employeeId}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{row.name}</td>
                      <td className="px-4 py-3 text-slate-600">{row.department}</td>
                      <td className="px-4 py-3">{row.totalDays}</td>
                      <td className="px-4 py-3 text-emerald-700 font-medium">{row.presentDays}</td>
                      <td className="px-4 py-3 text-amber-700 font-medium">{row.halfDays}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{row.totalHours} hrs</td>
                      <td className="px-4 py-3 text-slate-600">{row.avgHours} hrs</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { Users, UserCheck, CalendarClock, Wallet, LogIn, LogOut, Building2 } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const STATUS_BADGES = {
  Pending: 'bg-amber-100 text-amber-800',
  Approved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-rose-100 text-rose-700',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');

  const loadStats = async () => {
    try {
      const { data } = await api.get('/dashboard/stats');
      setStats(data.stats);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleQuickAttendance = async (type) => {
    setActionMsg('');
    try {
      await api.post(`/attendance/${type}`);
      setActionMsg(type === 'checkin' ? 'Checked in successfully!' : 'Checked out successfully!');
      await loadStats();
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Action failed');
    }
  };

  if (loading) {
    return <div className="text-sm text-slate-500 py-10 text-center">Loading dashboard analytics...</div>;
  }

  if (!stats) {
    return <div className="text-sm text-rose-600 py-10 text-center">Unable to load dashboard stats.</div>;
  }

  const todayRec = stats.mySummary?.todayAttendance;

  const deptChartData = {
    labels: stats.departmentBreakdown.map((d) => d.name),
    datasets: [
      {
        label: 'Employees',
        data: stats.departmentBreakdown.map((d) => d.count),
        backgroundColor: ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899'],
        borderRadius: 6,
      },
    ],
  };

  const trendChartData = {
    labels: stats.attendanceTrend.map((t) => t.date.slice(5)),
    datasets: [
      {
        label: 'Present',
        data: stats.attendanceTrend.map((t) => t.present),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.15)',
        fill: true,
        tension: 0.35,
      },
      {
        label: 'Absent',
        data: stats.attendanceTrend.map((t) => t.absent),
        borderColor: '#f43f5e',
        backgroundColor: 'rgba(244, 63, 94, 0.08)',
        fill: true,
        tension: 0.35,
      },
    ],
  };

  const todayDoughnutData = {
    labels: ['Present Today', 'Absent / Not Checked In'],
    datasets: [
      {
        data: [stats.presentToday, stats.absentToday],
        backgroundColor: ['#10b981', '#e2e8f0'],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome back, {user?.name}</h1>
          <p className="text-sm text-slate-500">
            {user?.employee?.designation || user?.role} •{' '}
            {user?.employee?.department?.name || 'WorkPulse Organization'}
          </p>
        </div>

        {/* Quick Check-In / Check-Out */}
        <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-xs">
          {!todayRec ? (
            <button
              onClick={() => handleQuickAttendance('checkin')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              Check In Now
            </button>
          ) : !todayRec.checkOut ? (
            <>
              <span className="text-xs text-slate-600">
                In at {new Date(todayRec.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              <button
                onClick={() => handleQuickAttendance('checkout')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Check Out
              </button>
            </>
          ) : (
            <span className="text-xs font-medium text-emerald-700">
              Completed today ({todayRec.workingHours} hrs)
            </span>
          )}
        </div>
      </div>

      {actionMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-sm">
          {actionMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Employees
            </span>
            <Users className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{stats.totalEmployees}</p>
          <p className="text-xs text-slate-500 mt-1">
            {stats.activeEmployees} Active across {stats.departmentCount} departments
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Present Today
            </span>
            <UserCheck className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            {stats.presentToday}{' '}
            <span className="text-sm font-normal text-slate-400">/ {stats.activeEmployees}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">{stats.absentToday} not checked in yet</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pending Leaves
            </span>
            <CalendarClock className="h-5 w-5 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{stats.pendingLeavesCount}</p>
          <p className="text-xs text-slate-500 mt-1">Awaiting review/approval</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {user?.role === 'Employee' ? 'My Leave Balance' : 'Monthly Payroll'}
            </span>
            <Wallet className="h-5 w-5 text-sky-600" />
          </div>
          {user?.role === 'Employee' && stats.mySummary ? (
            <>
              <p className="text-2xl font-bold text-slate-900 mt-2">
                {(stats.mySummary.leaveBalance?.casual || 0) +
                  (stats.mySummary.leaveBalance?.sick || 0) +
                  (stats.mySummary.leaveBalance?.earned || 0)}{' '}
                <span className="text-sm font-normal text-slate-500">days</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                C:{stats.mySummary.leaveBalance?.casual} • S:{stats.mySummary.leaveBalance?.sick} • E:
                {stats.mySummary.leaveBalance?.earned}
              </p>
            </>
          ) : (
            <>
              <p className="text-2xl font-bold text-slate-900 mt-2">
                ₹{(stats.payrollSummary.totalNetPay || 0).toLocaleString()}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {stats.payrollSummary.paidCount} paid • {stats.payrollSummary.pendingCount} pending
              </p>
            </>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">7-Day Attendance Trend</h2>
          <div className="h-64">
            <Line
              data={trendChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
                scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
              }}
            />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">Today&apos;s Attendance Split</h2>
          <div className="h-56 flex items-center justify-center">
            <Doughnut
              data={todayDoughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                plugins: { legend: { position: 'bottom' } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Department Breakdown + Recent Leaves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-indigo-600" />
              Department-wise Headcount
            </h2>
          </div>
          <div className="h-60">
            <Bar
              data={deptChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
              }}
            />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">Recent Leave Requests</h2>
          {stats.recentLeaves.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No recent leave requests.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.recentLeaves.map((leave) => (
                <div key={leave._id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {leave.employee?.name}{' '}
                      <span className="text-xs text-slate-400">({leave.employee?.employeeId})</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {leave.leaveType} • {leave.days} day(s) •{' '}
                      {new Date(leave.startDate).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                      STATUS_BADGES[leave.status]
                    }`}
                  >
                    {leave.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { UserCircle, Mail, Phone, Building2, Briefcase, MapPin, Save } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const emp = user?.employee;

  const [phone, setPhone] = useState(emp?.phone || '');
  const [address, setAddress] = useState(emp?.address || '');
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    if (!emp?._id) return;
    setSavedMsg('');
    setError('');
    try {
      await api.put(`/employees/${emp._id}`, { phone, address });
      await refreshUser();
      setSavedMsg('Contact details updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Profile</h1>
        <p className="text-sm text-slate-500">Review your employment information and update contact details.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 border-b border-slate-100">
          <div className="h-16 w-16 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <UserCircle className="h-10 w-10" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">{user?.name}</h2>
            <p className="text-sm text-slate-600">
              {emp?.designation || user?.role} • {emp?.employeeId || 'No ID'}
            </p>
            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
              {emp?.status || user?.status}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-6 text-sm border-b border-slate-100">
          <div className="flex items-center gap-2.5 text-slate-700">
            <Mail className="h-4 w-4 text-slate-400" />
            <span>{user?.email}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700">
            <Building2 className="h-4 w-4 text-slate-400" />
            <span>Department: {emp?.department?.name || 'N/A'}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700">
            <Briefcase className="h-4 w-4 text-slate-400" />
            <span>
              Joined:{' '}
              {emp?.joiningDate ? new Date(emp.joiningDate).toLocaleDateString() : 'N/A'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700">
            <span className="text-slate-400 font-semibold">₹</span>
            <span>Base Salary: ₹{Number(emp?.salary || 0).toLocaleString()}</span>
          </div>
        </div>

        {emp && (
          <form onSubmit={handleSave} className="pt-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-800">Update Contact Information</h3>
            {savedMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs">{savedMsg}</div>
            )}
            {error && <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1 flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> Phone
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Contact Info
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

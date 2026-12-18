import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Building2,
  User as UserIcon,
  Mail,
  Phone,
  ShieldCheck,
  Edit3,
  Trash2,
  Eye,
  Image as ImageIcon,
  LogOut,
  MapPin,
  RefreshCw,
  Settings,
  Heart,
  CalendarDays,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Property } from '../types';
import { formatIndianPrice, getFullMediaUrl, FALLBACK_PROPERTY_IMAGE } from '../utils';

export default function DashboardPage() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/properties/me');
      setProperties(res.data?.data || []);
    } catch (err: any) {
      setError(getApiErrorMessage(err, 'Failed to load your dashboard properties.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}"? This will remove it from public search.`)) {
      return;
    }
    setDeletingId(id);
    setError(null);
    setActionMessage(null);
    try {
      await apiClient.delete(`/properties/${id}`);
      setProperties((prev) => prev.filter((p) => p.id !== id));
      setActionMessage(`"${title}" has been deleted.`);
    } catch (err: any) {
      setError(getApiErrorMessage(err, 'Failed to delete property.'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleLogout = async () => {
    try {
      const rawRefreshToken = localStorage.getItem('refreshToken');
      if (rawRefreshToken) {
        await apiClient.post('/auth/logout', { refreshToken: rawRefreshToken });
      }
    } catch {
      // ignore server logout errors
    } finally {
      logout();
      navigate('/', { replace: true });
    }
  };

  const activeCount = properties.filter((p) => p.status === 'ACTIVE').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-indigo-200 bg-clip-text text-transparent">
            Welcome, {user?.fullName?.split(' ')[0] || 'User'}
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Manage your property listings, profile details, and account activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/listings/create"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Property</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-500/30 text-slate-300 hover:text-rose-300 text-sm font-semibold transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {/* Account Summary & Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Account Card */}
        <div className="glass border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-300 font-bold text-lg">
                {user?.fullName?.charAt(0)?.toUpperCase() || <UserIcon className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="font-bold text-white text-base">{user?.fullName || 'Account'}</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/20 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                  <ShieldCheck className="w-3 h-3" />
                  {user?.role || 'USER'}
                </span>
              </div>
            </div>
            <Link
              to="/profile"
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
            >
              Edit Profile
            </Link>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-800/80 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{user?.email || 'Not provided'}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{user?.phone || 'No phone number added'}</span>
            </div>
          </div>
        </div>

        {/* Stats & Shortcuts */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="glass border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
            <span className="text-xs text-slate-400 font-medium">Total Properties</span>
            <span className="text-3xl font-black text-white mt-2">{properties.length}</span>
            <span className="text-[11px] text-emerald-400 mt-1">{activeCount} live & searchable</span>
          </div>

          <Link
            to="/listings"
            className="glass glass-hover border border-slate-800 rounded-2xl p-5 flex flex-col justify-between transition-all"
          >
            <Building2 className="w-5 h-5 text-indigo-400" />
            <div className="mt-3">
              <div className="font-bold text-white text-sm">All Listings</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Manage status & media</div>
            </div>
          </Link>

          <Link
            to="/wishlist"
            className="glass glass-hover border border-slate-800 rounded-2xl p-5 flex flex-col justify-between transition-all"
          >
            <Heart className="w-5 h-5 text-rose-400" />
            <div className="mt-3">
              <div className="font-bold text-white text-sm">Saved Homes</div>
              <div className="text-[11px] text-slate-400 mt-0.5">View your wishlist</div>
            </div>
          </Link>

          <Link
            to="/bookings"
            className="glass glass-hover border border-slate-800 rounded-2xl p-5 flex flex-col justify-between transition-all"
          >
            <CalendarDays className="w-5 h-5 text-emerald-400" />
            <div className="mt-3">
              <div className="font-bold text-white text-sm">Visits & Inquiries</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Track scheduled visits</div>
            </div>
          </Link>
        </div>
      </div>

      {/* Feedback alerts */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboardData}
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {actionMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-sm flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* My Uploaded Properties */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Your Uploaded Properties</h2>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Account Settings</span>
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="glass rounded-2xl overflow-hidden animate-pulse">
                <div className="h-40 bg-slate-800/60" />
                <div className="p-5 space-y-3">
                  <div className="h-4 bg-slate-800 rounded w-3/4" />
                  <div className="h-3 bg-slate-800/70 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : properties.length === 0 ? (
          <div className="glass border border-slate-800 rounded-2xl p-10 text-center space-y-4">
            <Building2 className="w-10 h-10 text-indigo-400 mx-auto" />
            <div>
              <h3 className="text-lg font-bold text-white">No properties uploaded yet</h3>
              <p className="text-sm text-slate-400 mt-1">
                List your flat or room in under 2 minutes. Listings go live immediately without waiting for approval.
              </p>
            </div>
            <Link
              to="/listings/create"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Post Your First Property</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {properties.map((prop) => (
              <div
                key={prop.id}
                className="glass border border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 bg-slate-900 overflow-hidden">
                    <img
                      src={getFullMediaUrl(`/api/v1/media/properties/${prop.id}/thumbnail`)}
                      alt={prop.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = FALLBACK_PROPERTY_IMAGE;
                      }}
                    />
                    <span
                      className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        prop.status === 'ACTIVE'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-900/80 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {prop.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg font-extrabold text-white">
                        {formatIndianPrice(prop.price?.amount)}
                        {prop.listingPurpose === 'RENT' && (
                          <span className="text-xs text-slate-400 font-normal">/mo</span>
                        )}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 uppercase font-semibold">
                        {prop.propertyType?.replace('_', ' ')}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-100 line-clamp-1">{prop.title}</h3>

                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span className="truncate">
                        {prop.address?.line2 ? `${prop.address.line2}, ` : ''}
                        {prop.address?.city}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/properties/${prop.id}`}
                      className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors"
                      title="View Property"
                    >
                      <Eye className="w-4 h-4" />
                    </Link>
                    <Link
                      to={`/listings/edit/${prop.id}`}
                      className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors"
                      title="Edit Property"
                    >
                      <Edit3 className="w-4 h-4" />
                    </Link>
                    <Link
                      to={`/listings/media/${prop.id}`}
                      className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-indigo-400 transition-colors"
                      title="Manage Photos"
                    >
                      <ImageIcon className="w-4 h-4" />
                    </Link>
                  </div>

                  <button
                    type="button"
                    disabled={deletingId === prop.id}
                    onClick={() => handleDelete(prop.id, prop.title)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingId === prop.id ? 'Deleting...' : 'Delete'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

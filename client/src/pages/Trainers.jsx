import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import api, { errMsg } from '../api/client';
import TrainerCard from '../components/TrainerCard';
import { EmptyState, PageHeader, PageLoader } from '../components/ui';
import { CLASS_TYPES, typeMeta } from '../utils/format';

export default function Trainers() {
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ q: '', specialization: '', minRating: '', sort: 'rating' });

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      api
        .get('/trainers', { params: filters })
        .then(({ data }) => setTrainers(data.trainers))
        .catch((err) => setError(errMsg(err)))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
  }, [filters]);

  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PageHeader title="Meet our trainers" subtitle="Certified coaches with real reviews from members." />
      <div className="card mb-6 grid gap-3 p-4 md:grid-cols-[1fr_180px_160px_160px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search by name, city or expertise" value={filters.q} onChange={set('q')} />
        </div>
        <select className="input" value={filters.specialization} onChange={set('specialization')}>
          <option value="">All specialties</option>
          {CLASS_TYPES.map((t) => (
            <option key={t} value={t}>
              {typeMeta(t).label}
            </option>
          ))}
        </select>
        <select className="input" value={filters.minRating} onChange={set('minRating')}>
          <option value="">Any rating</option>
          <option value="4.5">4.5★ and up</option>
          <option value="4">4★ and up</option>
        </select>
        <select className="input" value={filters.sort} onChange={set('sort')}>
          <option value="rating">Top rated</option>
          <option value="reviews">Most reviewed</option>
          <option value="experience">Most experienced</option>
        </select>
      </div>

      {loading ? (
        <PageLoader />
      ) : error ? (
        <EmptyState icon="⚠️" title="Could not load trainers">
          {error}
        </EmptyState>
      ) : trainers.length === 0 ? (
        <EmptyState icon="🔍" title="No trainers found">
          Try a different search or specialty.
        </EmptyState>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {trainers.map((t) => (
            <TrainerCard key={t._id} trainer={t} />
          ))}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark, Search, Plus, Trash2, Eye, Edit2, Download, ArrowLeft,
  Bell, BellOff, ChevronRight, X, Check, ArrowRight,
} from 'lucide-react';
import { companies, watchlists as initialWatchlists, savedSearches as initialSavedSearches } from '../data/mockData';
import { formatCurrency, formatPct, formatDate } from '../utils/formatting';
import type { Company, Watchlist, SavedSearch } from '../types/index';
import Modal from '../components/Modal';
import { useToast, ToastContainer } from '../components/Toast';

// ─────────────────────────────────────────────────────────────────────────────
// Filter chip renderer
// ─────────────────────────────────────────────────────────────────────────────
function FilterChips({ filters }: { filters: Record<string, unknown> }) {
  const chips: string[] = [];
  for (const [key, val] of Object.entries(filters)) {
    if (!val || (Array.isArray(val) && val.length === 0)) continue;
    if (key === 'revenueMin') chips.push(`Rev ≥ ${formatCurrency(val as number)}`);
    else if (key === 'revenueMax') chips.push(`Rev ≤ ${formatCurrency(val as number)}`);
    else if (key === 'ebitdaMin') chips.push(`EBITDA ≥ ${formatCurrency(val as number)}`);
    else if (Array.isArray(val)) val.forEach(v => chips.push(String(v)));
    else chips.push(String(val));
  }
  if (chips.length === 0) return <span className="text-slate-400 text-xs">No filters</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {chips.map((chip, i) => (
        <span key={i} className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs">
          {chip}
        </span>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Company search for "Add companies"
// ─────────────────────────────────────────────────────────────────────────────
function CompanySearchDropdown({
  onSelect,
  excluded,
}: {
  onSelect: (c: Company) => void;
  excluded: string[];
}) {
  const [query, setQuery] = useState('');
  const results = query.trim().length > 1
    ? companies.filter(c =>
        !excluded.includes(c.id) &&
        c.name.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 8)
    : [];

  return (
    <div>
      <div className="flex items-center gap-2 border border-slate-300 rounded-lg px-3 py-2 bg-white focus-within:ring-2 focus-within:ring-indigo-500">
        <Search size={14} className="text-slate-400" />
        <input
          autoFocus
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search companies…"
          className="flex-1 text-sm outline-none text-slate-800 placeholder-slate-400"
        />
      </div>
      {results.length > 0 && (
        <div className="mt-1 border border-slate-200 rounded-lg bg-white shadow max-h-56 overflow-y-auto">
          {results.map(c => (
            <button
              key={c.id}
              onMouseDown={() => { onSelect(c); setQuery(''); }}
              className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-slate-50 text-left"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">{c.name}</p>
                <p className="text-xs text-slate-500">{c.sector}</p>
              </div>
              <span className="text-xs text-slate-500">{formatCurrency(c.financials[0]?.revenue)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Watchlist detail view
// ─────────────────────────────────────────────────────────────────────────────
function WatchlistDetail({
  watchlist,
  onBack,
  onUpdate,
}: {
  watchlist: Watchlist;
  onBack: () => void;
  onUpdate: (wl: Watchlist) => void;
}) {
  const navigate = useNavigate();
  const { toasts, showToast } = useToast();
  const [editingName, setEditingName] = useState(false);
  const [nameVal, setNameVal] = useState(watchlist.name);
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const wlCompanies = watchlist.companyIds
    .map(id => companies.find(c => c.id === id))
    .filter(Boolean) as Company[];

  const saveName = () => {
    if (nameVal.trim()) onUpdate({ ...watchlist, name: nameVal.trim() });
    setEditingName(false);
  };

  const addCompany = (c: Company) => {
    if (watchlist.companyIds.includes(c.id)) return;
    onUpdate({ ...watchlist, companyIds: [...watchlist.companyIds, c.id] });
  };

  const removeCompany = (id: string) => {
    onUpdate({ ...watchlist, companyIds: watchlist.companyIds.filter(x => x !== id) });
  };

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const exportCSV = () => {
    const header = 'Name,Sector,Revenue,EBITDA,EBITDA Margin,Ownership\n';
    const rows = wlCompanies.map(c =>
      `"${c.name}","${c.sector}","${formatCurrency(c.financials[0]?.revenue)}","${formatCurrency(c.financials[0]?.ebitda)}","${formatPct(c.financials[0]?.ebitdaMargin)}","${c.ownership}"`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${watchlist.name}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      {/* Back */}
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-4 transition-colors"
      >
        <ArrowLeft size={15} /> Back to watchlists
      </button>

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          {editingName ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                type="text"
                value={nameVal}
                onChange={e => setNameVal(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') saveName(); if (e.key === 'Escape') setEditingName(false); }}
                className="text-xl font-semibold border-b-2 border-indigo-500 outline-none bg-transparent text-slate-900 w-64"
              />
              <button onClick={saveName} className="text-indigo-600 hover:text-indigo-800">
                <Check size={16} />
              </button>
              <button onClick={() => setEditingName(false)} className="text-slate-400 hover:text-slate-600">
                <X size={16} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditingName(true)}
              className="flex items-center gap-2 group"
            >
              <h2 className="text-xl font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors">
                {watchlist.name}
              </h2>
              <Edit2 size={14} className="text-slate-300 group-hover:text-indigo-500 transition-colors" />
            </button>
          )}
          <span className="text-sm text-slate-500">{wlCompanies.length} companies</span>
        </div>
        <div className="flex items-center gap-2">
          {selected.size > 0 && (
            <button
              onClick={() => { showToast(`${selected.size} companies added to pipeline`, 'success'); setSelected(new Set()); }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <ArrowRight size={13} /> Add to pipeline ({selected.size})
            </button>
          )}
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Download size={13} /> Export CSV
          </button>
          <button
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-600 border border-indigo-300 rounded-lg hover:bg-indigo-50 transition-colors"
          >
            <Plus size={13} /> Add companies
          </button>
        </div>
      </div>

      {/* Companies table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  checked={selected.size === wlCompanies.length && wlCompanies.length > 0}
                  onChange={e => setSelected(e.target.checked ? new Set(wlCompanies.map(c => c.id)) : new Set())}
                  className="rounded border-slate-300 text-indigo-600"
                />
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Name</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Sector</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Revenue</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">EBITDA</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Margin</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Ownership</th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Actions</th>
            </tr>
          </thead>
          <tbody>
            {wlCompanies.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-slate-400 text-sm">
                  No companies in this watchlist yet.
                </td>
              </tr>
            ) : (
              wlCompanies.map(c => (
                <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors last:border-b-0">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(c.id)}
                      onChange={() => toggleSelect(c.id)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <button
                      onClick={() => navigate(`/companies/${c.id}`)}
                      className="hover:text-indigo-600 transition-colors text-left"
                    >
                      {c.name}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-xs">
                    <span className="px-2 py-0.5 bg-slate-100 rounded-full">{c.sector.split(' - ')[0]}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700">{formatCurrency(c.financials[0]?.revenue)}</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700">{formatCurrency(c.financials[0]?.ebitda)}</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700">{formatPct(c.financials[0]?.ebitdaMargin)}</td>
                  <td className="px-4 py-3 text-slate-600 text-xs">{c.ownership}</td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => removeCompany(c.id)}
                      className="p-1 text-slate-300 hover:text-red-500 transition-colors rounded"
                    >
                      <X size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add companies modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add companies">
        <CompanySearchDropdown
          onSelect={c => { addCompany(c); showToast(`${c.name} added`, 'success'); }}
          excluded={watchlist.companyIds}
        />
      </Modal>

      <ToastContainer toasts={toasts} dismiss={() => {}} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main page
// ─────────────────────────────────────────────────────────────────────────────
export default function WatchlistsPage() {
  const navigate = useNavigate();
  const { toasts, showToast } = useToast();

  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>(initialSavedSearches);
  const [watchlistsState, setWatchlistsState] = useState<Watchlist[]>(initialWatchlists);

  const [activeWatchlist, setActiveWatchlist] = useState<Watchlist | null>(null);

  // New watchlist modal
  const [newWlOpen, setNewWlOpen] = useState(false);
  const [newWlName, setNewWlName] = useState('');

  // Rename modal
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Watchlist | null>(null);
  const [renameVal, setRenameVal] = useState('');

  const createWatchlist = () => {
    if (!newWlName.trim()) return;
    const now = new Date().toISOString().split('T')[0];
    const wl: Watchlist = {
      id: `wl${Date.now()}`,
      name: newWlName.trim(),
      companyIds: [],
      createdAt: now,
      updatedAt: now,
    };
    setWatchlistsState(prev => [...prev, wl]);
    showToast(`Watchlist "${wl.name}" created`, 'success');
    setNewWlName('');
    setNewWlOpen(false);
  };

  const deleteWatchlist = (id: string) => {
    setWatchlistsState(prev => prev.filter(w => w.id !== id));
    showToast('Watchlist deleted', 'info');
  };

  const deleteSavedSearch = (id: string) => {
    setSavedSearches(prev => prev.filter(s => s.id !== id));
    showToast('Saved search deleted', 'info');
  };

  const toggleAlert = (id: string) => {
    setSavedSearches(prev =>
      prev.map(s => s.id === id ? { ...s, alertEnabled: !s.alertEnabled } : s)
    );
  };

  const openRename = (wl: Watchlist) => {
    setRenameTarget(wl);
    setRenameVal(wl.name);
    setRenameOpen(true);
  };

  const confirmRename = () => {
    if (!renameTarget || !renameVal.trim()) return;
    setWatchlistsState(prev =>
      prev.map(w => w.id === renameTarget.id ? { ...w, name: renameVal.trim() } : w)
    );
    showToast('Watchlist renamed', 'success');
    setRenameOpen(false);
    setRenameTarget(null);
  };

  const updateWatchlist = (updated: Watchlist) => {
    setWatchlistsState(prev => prev.map(w => w.id === updated.id ? updated : w));
    setActiveWatchlist(updated);
  };

  // ── Detail view ──
  if (activeWatchlist) {
    return (
      <div className="p-6">
        <WatchlistDetail
          watchlist={activeWatchlist}
          onBack={() => setActiveWatchlist(null)}
          onUpdate={updateWatchlist}
        />
      </div>
    );
  }

  // ── List view ──
  return (
    <div className="p-6 max-w-5xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Watchlists</h1>
      <p className="text-slate-500 text-sm mb-8">Monitor companies and saved searches.</p>

      {/* ── Saved Searches ── */}
      <section className="mb-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-800">Saved Searches</h2>
          <button
            onClick={() => navigate('/discover')}
            className="flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-800 px-3 py-1.5 rounded-lg hover:bg-indigo-50 transition-colors"
          >
            <Plus size={15} /> New search
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Name</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Filters</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Matches</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Created</th>
                <th className="px-5 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Alert</th>
                <th className="px-5 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {savedSearches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-400 text-sm">No saved searches yet.</td>
                </tr>
              ) : (
                savedSearches.map(ss => (
                  <tr
                    key={ss.id}
                    className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/50 transition-colors cursor-pointer"
                    onClick={() => navigate(`/discover?search=${ss.id}`)}
                  >
                    <td className="px-5 py-4 font-medium text-slate-900">{ss.name}</td>
                    <td className="px-5 py-4" onClick={e => e.stopPropagation()}>
                      <FilterChips filters={ss.filters} />
                    </td>
                    <td className="px-5 py-4 text-right font-mono text-slate-700">{ss.matchCount}</td>
                    <td className="px-5 py-4 text-slate-500">{formatDate(ss.createdAt)}</td>
                    <td className="px-5 py-4 text-center" onClick={e => e.stopPropagation()}>
                      <button
                        onClick={() => toggleAlert(ss.id)}
                        className={`p-1.5 rounded-md transition-colors ${ss.alertEnabled ? 'text-amber-500 bg-amber-50 hover:bg-amber-100' : 'text-slate-300 hover:text-slate-500 hover:bg-slate-100'}`}
                        title={ss.alertEnabled ? 'Disable alert' : 'Enable alert'}
                      >
                        {ss.alertEnabled ? <Bell size={15} /> : <BellOff size={15} />}
                      </button>
                    </td>
                    <td className="px-5 py-4 text-center" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => navigate(`/discover?search=${ss.id}`)}
                          className="px-3 py-1 text-xs font-medium text-indigo-600 border border-indigo-200 rounded-md hover:bg-indigo-50 transition-colors"
                        >
                          Load
                        </button>
                        <button
                          onClick={() => deleteSavedSearch(ss.id)}
                          className="p-1.5 text-slate-300 hover:text-red-500 transition-colors rounded-md hover:bg-red-50"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Manual Watchlists ── */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-800">Watchlists</h2>
          <button
            onClick={() => { setNewWlName(''); setNewWlOpen(true); }}
            className="flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-800 px-3 py-1.5 rounded-lg hover:bg-indigo-50 transition-colors"
          >
            <Plus size={15} /> New watchlist
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Name</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Companies</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Created</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Modified</th>
                <th className="px-5 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {watchlistsState.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-slate-400 text-sm">No watchlists yet. Create one to get started.</td>
                </tr>
              ) : (
                watchlistsState.map(wl => (
                  <tr
                    key={wl.id}
                    className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/50 transition-colors cursor-pointer"
                    onClick={() => setActiveWatchlist(wl)}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <Bookmark size={14} className="text-indigo-400 shrink-0" />
                        <span className="font-medium text-slate-900">{wl.name}</span>
                        <ChevronRight size={14} className="text-slate-300" />
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right font-mono text-slate-700">{wl.companyIds.length}</td>
                    <td className="px-5 py-4 text-slate-500">{formatDate(wl.createdAt)}</td>
                    <td className="px-5 py-4 text-slate-500">{formatDate(wl.updatedAt)}</td>
                    <td className="px-5 py-4 text-center" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setActiveWatchlist(wl)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 transition-colors rounded-md hover:bg-indigo-50"
                          title="View"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => openRename(wl)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 transition-colors rounded-md hover:bg-slate-100"
                          title="Rename"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => deleteWatchlist(wl.id)}
                          className="p-1.5 text-slate-300 hover:text-red-500 transition-colors rounded-md hover:bg-red-50"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* New watchlist modal */}
      <Modal isOpen={newWlOpen} onClose={() => setNewWlOpen(false)} title="New watchlist">
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Name</label>
        <input
          autoFocus
          type="text"
          value={newWlName}
          onChange={e => setNewWlName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') createWatchlist(); }}
          placeholder="e.g. Q3 Healthcare Targets"
          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setNewWlOpen(false)} className="px-4 py-2 text-sm text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50">
            Cancel
          </button>
          <button onClick={createWatchlist} className="px-4 py-2 text-sm text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">
            Create
          </button>
        </div>
      </Modal>

      {/* Rename modal */}
      <Modal isOpen={renameOpen} onClose={() => setRenameOpen(false)} title="Rename watchlist">
        <label className="block text-sm font-medium text-slate-700 mb-1.5">New name</label>
        <input
          autoFocus
          type="text"
          value={renameVal}
          onChange={e => setRenameVal(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') confirmRename(); }}
          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setRenameOpen(false)} className="px-4 py-2 text-sm text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50">
            Cancel
          </button>
          <button onClick={confirmRename} className="px-4 py-2 text-sm text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">
            Rename
          </button>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} dismiss={() => {}} />
    </div>
  );
}

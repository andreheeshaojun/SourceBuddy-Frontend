import { useState, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Columns2, Plus, X, Download, FileText, Star, ArrowRight, Search, GripVertical,
} from 'lucide-react';
import { companies, watchlists } from '../data/mockData';
import { formatCurrency, formatPct, formatNumber } from '../utils/formatting';
import type { Company, Sector } from '../types/index';
import Modal from '../components/Modal';
import { useToast, ToastContainer } from '../components/Toast';

// ─────────────────────────────────────────────────────────────────────────────
// Sparkline helper (inline SVG, 60×24, no axes)
// ─────────────────────────────────────────────────────────────────────────────
function Sparkline({ values, positive = true }: { values: number[]; positive?: boolean }) {
  if (!values || values.length < 2) return <span className="text-slate-300 text-xs">-</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const W = 60; const H = 24; const pad = 2;
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (W - pad * 2);
    const y = H - pad - ((v - min) / range) * (H - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const color = positive ? '#10b981' : '#ef4444';
  return (
    <svg width={W} height={H} className="inline-block">
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Metric definitions
// ─────────────────────────────────────────────────────────────────────────────
type MetricDef = {
  key: string;
  label: string;
  getValue: (c: Company) => number | undefined;
  getHistory: (c: Company) => number[];
  format: (v: number | undefined) => string;
  lowerIsBetter?: boolean;
};

const universalMetrics: MetricDef[] = [
  {
    key: 'revenue', label: 'Revenue',
    getValue: c => c.financials[0]?.revenue,
    getHistory: c => c.financials.slice().reverse().map(f => f.revenue),
    format: v => formatCurrency(v),
  },
  {
    key: 'revenueGrowth', label: 'Revenue growth',
    getValue: c => c.financials[0]?.revenueGrowth,
    getHistory: c => c.financials.slice().reverse().map(f => f.revenueGrowth ?? 0),
    format: v => formatPct(v),
  },
  {
    key: 'ebitda', label: 'EBITDA',
    getValue: c => c.financials[0]?.ebitda,
    getHistory: c => c.financials.slice().reverse().map(f => f.ebitda),
    format: v => formatCurrency(v),
  },
  {
    key: 'ebitdaMargin', label: 'EBITDA margin',
    getValue: c => c.financials[0]?.ebitdaMargin,
    getHistory: c => c.financials.slice().reverse().map(f => f.ebitdaMargin),
    format: v => formatPct(v),
  },
  {
    key: 'ebitdaGrowth', label: 'EBITDA growth',
    getValue: c => c.financials[0]?.ebitdaGrowth,
    getHistory: c => c.financials.slice().reverse().map(f => f.ebitdaGrowth ?? 0),
    format: v => formatPct(v),
  },
  {
    key: 'grossProfit', label: 'Gross profit',
    getValue: c => c.financials[0]?.grossProfit,
    getHistory: c => c.financials.slice().reverse().map(f => f.grossProfit),
    format: v => formatCurrency(v),
  },
  {
    key: 'grossMargin', label: 'Gross margin',
    getValue: c => c.financials[0]?.grossMargin,
    getHistory: c => c.financials.slice().reverse().map(f => f.grossMargin),
    format: v => formatPct(v),
  },
  {
    key: 'fcf', label: 'FCF',
    getValue: c => c.financials[0]?.fcf,
    getHistory: c => c.financials.slice().reverse().map(f => f.fcf),
    format: v => formatCurrency(v),
  },
  {
    key: 'cashConversion', label: 'Cash conversion',
    getValue: c => c.financials[0]?.cashConversion,
    getHistory: c => c.financials.slice().reverse().map(f => f.cashConversion),
    format: v => formatPct(v),
  },
  {
    key: 'netAssets', label: 'Net assets',
    getValue: c => c.financials[0]?.netAssets,
    getHistory: c => c.financials.slice().reverse().map(f => f.netAssets),
    format: v => formatCurrency(v),
  },
  {
    key: 'employees', label: 'Employees',
    getValue: c => c.employees,
    getHistory: c => Array(5).fill(c.employees),
    format: v => formatNumber(v),
  },
  {
    key: 'revenuePerEmployee', label: 'Revenue / employee',
    getValue: c => c.employees > 0 ? Math.round(c.financials[0]?.revenue / c.employees) : undefined,
    getHistory: c => Array(5).fill(c.employees > 0 ? Math.round(c.financials[0]?.revenue / c.employees) : 0),
    format: v => formatCurrency(v),
  },
  {
    key: 'yearFounded', label: 'Year founded',
    getValue: c => c.yearFounded,
    getHistory: c => Array(5).fill(c.yearFounded),
    format: v => v !== undefined ? String(v) : '-',
    lowerIsBetter: false,
  },
  {
    key: 'location', label: 'Location',
    getValue: () => undefined,
    getHistory: () => [],
    format: () => '-',
  },
  {
    key: 'ownership', label: 'Ownership',
    getValue: () => undefined,
    getHistory: () => [],
    format: () => '-',
  },
];

type SectorMetricDef = MetricDef & { sectors: Sector[] };

const sectorMetrics: SectorMetricDef[] = [
  { key: 'arr',    label: 'ARR',        sectors: ['Technology - Software'], getValue: c => c.sectorKPIs.arr,    getHistory: c => (c.sectorKPIHistory || []).map(h => h.arr    || 0), format: v => formatCurrency(v) },
  { key: 'arrGrowth', label: 'ARR Growth', sectors: ['Technology - Software'], getValue: c => c.sectorKPIs.arrGrowth, getHistory: c => (c.sectorKPIHistory || []).map(h => h.arrGrowth || 0), format: v => formatPct(v) },
  { key: 'ndr',    label: 'NDR',        sectors: ['Technology - Software'], getValue: c => c.sectorKPIs.ndr,    getHistory: c => (c.sectorKPIHistory || []).map(h => h.ndr    || 0), format: v => formatPct(v) },
  { key: 'gdr',    label: 'GDR',        sectors: ['Technology - Software'], getValue: c => c.sectorKPIs.gdr,    getHistory: c => (c.sectorKPIHistory || []).map(h => h.gdr    || 0), format: v => formatPct(v) },
  { key: 'ruleOf40', label: 'Rule of 40', sectors: ['Technology - Software'], getValue: c => c.sectorKPIs.ruleOf40, getHistory: c => (c.sectorKPIHistory || []).map(h => h.ruleOf40 || 0), format: v => formatPct(v) },
  { key: 'churn', label: 'Monthly Churn', sectors: ['Technology - Software'], getValue: c => c.sectorKPIs.churn, getHistory: c => (c.sectorKPIHistory || []).map(h => h.churn || 0), format: v => formatPct(v), lowerIsBetter: true },
  { key: 'ltvCac', label: 'LTV:CAC',    sectors: ['Technology - Software'], getValue: c => c.sectorKPIs.ltvCac, getHistory: c => (c.sectorKPIHistory || []).map(h => h.ltvCac || 0), format: v => v !== undefined ? `${v.toFixed(1)}x` : '-' },
  { key: 'nim',    label: 'NIM',        sectors: ['Financials - Banking & Lending'], getValue: c => c.sectorKPIs.nim, getHistory: c => (c.sectorKPIHistory || []).map(h => h.nim || 0), format: v => formatPct(v) },
  { key: 'costToIncome', label: 'Cost-to-income', sectors: ['Financials - Banking & Lending'], getValue: c => c.sectorKPIs.costToIncome, getHistory: c => (c.sectorKPIHistory || []).map(h => h.costToIncome || 0), format: v => formatPct(v), lowerIsBetter: true },
  { key: 'nplRatio', label: 'NPL Ratio', sectors: ['Financials - Banking & Lending'], getValue: c => c.sectorKPIs.nplRatio, getHistory: c => (c.sectorKPIHistory || []).map(h => h.nplRatio || 0), format: v => formatPct(v), lowerIsBetter: true },
  { key: 'roe',    label: 'ROE',        sectors: ['Financials - Banking & Lending'], getValue: c => c.sectorKPIs.roe, getHistory: c => (c.sectorKPIHistory || []).map(h => h.roe || 0), format: v => formatPct(v) },
  { key: 'aum',    label: 'AUM',        sectors: ['Financials - Asset Management'], getValue: c => c.sectorKPIs.aum, getHistory: c => (c.sectorKPIHistory || []).map(h => h.aum || 0), format: v => formatCurrency(v) },
  { key: 'aumGrowth', label: 'AUM Growth', sectors: ['Financials - Asset Management'], getValue: c => c.sectorKPIs.aumGrowth, getHistory: c => (c.sectorKPIHistory || []).map(h => h.aumGrowth || 0), format: v => formatPct(v) },
  { key: 'combinedRatio', label: 'Combined Ratio', sectors: ['Financials - Insurance & Pensions'], getValue: c => c.sectorKPIs.combinedRatio, getHistory: c => (c.sectorKPIHistory || []).map(h => h.combinedRatio || 0), format: v => formatPct(v), lowerIsBetter: true },
  { key: 'occupancy', label: 'Occupancy', sectors: ['Healthcare - Healthcare Services'], getValue: c => c.sectorKPIs.occupancy, getHistory: c => (c.sectorKPIHistory || []).map(h => h.occupancy || 0), format: v => formatPct(v) },
  { key: 'nhsMix', label: 'NHS Mix',    sectors: ['Healthcare - Healthcare Services'], getValue: c => c.sectorKPIs.nhsMix, getHistory: c => (c.sectorKPIHistory || []).map(h => h.nhsMix || 0), format: v => formatPct(v) },
  { key: 'clientRetention', label: 'Client retention', sectors: ['Business Services - Professional Services'], getValue: c => c.sectorKPIs.clientRetention, getHistory: c => (c.sectorKPIHistory || []).map(h => h.clientRetention || 0), format: v => formatPct(v) },
  { key: 'orderBook', label: 'Order book', sectors: ['Industrial - Engineering & Manufacturing'], getValue: c => c.sectorKPIs.orderBook, getHistory: c => (c.sectorKPIHistory || []).map(h => h.orderBook || 0), format: v => formatCurrency(v) },
  { key: 'lflGrowth', label: 'LFL Growth', sectors: ['Consumer - Retail & E-commerce'], getValue: c => c.sectorKPIs.lflGrowth, getHistory: c => (c.sectorKPIHistory || []).map(h => h.lflGrowth || 0), format: v => formatPct(v) },
  { key: 'enrolmentGrowth', label: 'Enrolment growth', sectors: ['Consumer - Education'], getValue: c => c.sectorKPIs.enrolmentGrowth, getHistory: c => (c.sectorKPIHistory || []).map(h => h.enrolmentGrowth || 0), format: v => formatPct(v) },
];

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
function getBestWorst(metric: MetricDef, cols: Company[]) {
  const vals = cols.map(c => metric.getValue(c));
  const defined = vals.filter(v => v !== undefined) as number[];
  if (defined.length < 2) return { best: undefined, worst: undefined };
  const max = Math.max(...defined);
  const min = Math.min(...defined);
  if (metric.lowerIsBetter) return { best: min, worst: max };
  return { best: max, worst: min };
}

function cellBg(val: number | undefined, best: number | undefined, worst: number | undefined) {
  if (val === undefined || best === undefined || worst === undefined) return '';
  if (val === best) return 'bg-emerald-50';
  if (val === worst) return 'bg-red-50';
  return '';
}

function getCellText(metric: MetricDef, company: Company): string {
  if (metric.key === 'location') return company.location;
  if (metric.key === 'ownership') return company.ownership;
  const val = metric.getValue(company);
  return metric.format(val);
}

// ─────────────────────────────────────────────────────────────────────────────
// Company search dropdown
// ─────────────────────────────────────────────────────────────────────────────
function CompanySearch({
  onSelect,
  excluded,
  placeholder = 'Search companies…',
}: {
  onSelect: (c: Company) => void;
  excluded: string[];
  placeholder?: string;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const results = query.trim().length > 0
    ? companies
        .filter(c =>
          !excluded.includes(c.id) &&
          (c.name.toLowerCase().includes(query.toLowerCase()) ||
           c.sector.toLowerCase().includes(query.toLowerCase()))
        )
        .slice(0, 8)
    : [];

  return (
    <div className="relative">
      <div className="flex items-center gap-2 border border-slate-300 rounded-lg px-3 py-2 bg-white focus-within:ring-2 focus-within:ring-gray-900 focus-within:border-gray-900">
        <Search size={15} className="text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          className="flex-1 text-sm outline-none bg-transparent text-slate-800 placeholder-slate-400"
        />
      </div>
      {open && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-30 max-h-60 overflow-y-auto">
          {results.map(c => (
            <button
              key={c.id}
              onMouseDown={() => { onSelect(c); setQuery(''); setOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 text-left"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{c.name}</p>
                <p className="text-xs text-slate-500 truncate">{c.sector}</p>
              </div>
              <span className="text-xs text-slate-500 shrink-0">{formatCurrency(c.financials[0]?.revenue)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Empty state
// ─────────────────────────────────────────────────────────────────────────────
function EmptyState({ onAdd }: { onAdd: (c: Company) => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8 px-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="p-4 bg-gray-100 rounded-2xl">
          <Columns2 size={40} className="text-gray-700" />
        </div>
        <h2 className="text-xl font-semibold text-slate-800">Compare companies side by side</h2>
        <p className="text-slate-500 text-sm max-w-sm">Add up to 6 companies to compare their metrics</p>
      </div>

      <div className="w-full max-w-md">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">Search for a company</p>
        <CompanySearch onSelect={onAdd} excluded={[]} />
      </div>

      <div className="w-full max-w-md">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-3">Quick-add from watchlists</p>
        <div className="flex flex-col gap-2">
          {watchlists.slice(0, 3).map(wl => {
            const wlCompanies = wl.companyIds.slice(0, 6).map(id => companies.find(c => c.id === id)).filter(Boolean) as Company[];
            return (
              <div key={wl.id} className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-800">{wl.name}</p>
                  <p className="text-xs text-slate-500">{wl.companyIds.length} companies</p>
                </div>
                <button
                  onClick={() => wlCompanies.slice(0, 6).forEach(c => onAdd(c))}
                  className="text-xs font-medium text-gray-900 hover:text-black px-3 py-1.5 rounded-md hover:bg-gray-100 transition-colors"
                >
                  Add all
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main page
// ─────────────────────────────────────────────────────────────────────────────
export default function ComparePage() {
  const navigate = useNavigate();
  const [cols, setCols] = useState<Company[]>([]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [newWlName, setNewWlName] = useState('');
  const { toasts, showToast } = useToast();

  // Drag state
  const dragIdx = useRef<number | null>(null);

  const addCompany = useCallback((c: Company) => {
    setCols(prev => {
      if (prev.find(x => x.id === c.id) || prev.length >= 6) return prev;
      return [...prev, c];
    });
    setAddModalOpen(false);
  }, []);

  const removeCompany = (id: string) => setCols(prev => prev.filter(c => c.id !== id));

  const handleDragStart = (idx: number) => { dragIdx.current = idx; };
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx.current === null || dragIdx.current === idx) return;
    setCols(prev => {
      const next = [...prev];
      const [item] = next.splice(dragIdx.current!, 1);
      next.splice(idx, 0, item);
      dragIdx.current = idx;
      return next;
    });
  };
  const handleDrop = () => { dragIdx.current = null; };

  // Determine shared sector for sector metrics
  const sharedSector: Sector | null = cols.length > 0 && cols.every(c => c.sector === cols[0].sector)
    ? cols[0].sector
    : null;

  const visibleSectorMetrics = sharedSector
    ? sectorMetrics.filter(m => m.sectors.includes(sharedSector))
    : [];

  // Export CSV
  const exportCSV = () => {
    const allMetrics = [...universalMetrics, ...visibleSectorMetrics];
    const header = ['Metric', ...cols.map(c => c.name)].join(',');
    const rows = allMetrics.map(m => {
      const vals = cols.map(c => {
        if (m.key === 'location') return c.location;
        if (m.key === 'ownership') return c.ownership;
        const v = m.getValue(c);
        return v !== undefined ? String(v) : '';
      });
      return [m.label, ...vals].map(v => `"${v}"`).join(',');
    });
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'comparison.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const saveAsWatchlist = () => {
    if (!newWlName.trim()) return;
    showToast(`Watchlist "${newWlName}" saved`, 'success');
    setNewWlName('');
    setSaveModalOpen(false);
  };

  const moveToPipeline = () => {
    showToast(`${cols.length} companies added to pipeline`, 'success');
  };

  if (cols.length === 0) {
    return (
      <div className="p-6">
        <EmptyState onAdd={addCompany} />
        <ToastContainer toasts={toasts} dismiss={id => {}} />
      </div>
    );
  }

  const LABEL_W = 200;
  const COL_W = 200;

  function MetricSection({ title, metrics }: { title: string; metrics: MetricDef[] }) {
    return (
      <>
        {/* Section header */}
        <tr className="bg-slate-100">
          <td colSpan={cols.length + 1} className="px-4 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wide sticky left-0 bg-slate-100">
            {title}
          </td>
        </tr>
        {metrics.map(m => {
          const { best, worst } = getBestWorst(m, cols);
          return (
            <tr key={m.key} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
              <td
                className="sticky left-0 z-10 bg-white px-4 py-3 text-sm text-slate-600 font-medium whitespace-nowrap"
                style={{ minWidth: LABEL_W, maxWidth: LABEL_W }}
              >
                {m.label}
              </td>
              {cols.map(c => {
                const val = m.getValue(c);
                const bg = cellBg(val, best, worst);
                const history = m.getHistory(c);
                return (
                  <td
                    key={c.id}
                    className={`px-4 py-3 text-sm text-slate-800 ${bg} transition-colors`}
                    style={{ minWidth: COL_W }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono">{getCellText(m, c)}</span>
                      {history.length >= 2 && m.key !== 'location' && m.key !== 'ownership' && m.key !== 'yearFounded' && (
                        <Sparkline values={history} positive={!m.lowerIsBetter} />
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white sticky top-0 z-20">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Compare</h1>
          <p className="text-xs text-slate-500">{cols.length} of 6 companies selected</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => showToast('PDF export not yet implemented', 'info')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <FileText size={14} /> Export PDF
          </button>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            onClick={() => { setNewWlName(''); setSaveModalOpen(true); }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Star size={14} /> Save as watchlist
          </button>
          <button
            onClick={moveToPipeline}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-gray-900 rounded-lg hover:bg-black transition-colors"
          >
            <ArrowRight size={14} /> Move all to pipeline
          </button>
        </div>
      </div>

      {/* Table wrapper */}
      <div className="overflow-auto flex-1">
        <table className="border-collapse" style={{ tableLayout: 'fixed', width: LABEL_W + cols.length * COL_W + COL_W }}>
          <thead>
            <tr className="bg-white border-b-2 border-slate-200 sticky top-0 z-20">
              {/* Label column header */}
              <th
                className="sticky left-0 z-30 bg-white px-4 py-4 text-left text-sm font-semibold text-slate-700"
                style={{ minWidth: LABEL_W, maxWidth: LABEL_W }}
              >
                Company
              </th>

              {/* Company columns */}
              {cols.map((c, idx) => (
                <th
                  key={c.id}
                  draggable
                  onDragStart={() => handleDragStart(idx)}
                  onDragOver={e => handleDragOver(e, idx)}
                  onDrop={handleDrop}
                  className="px-4 py-4 text-left align-top cursor-grab active:cursor-grabbing"
                  style={{ minWidth: COL_W }}
                >
                  <div className="flex items-start gap-1">
                    <GripVertical size={14} className="text-slate-300 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/companies/${c.id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-gray-900 transition-colors block truncate"
                      >
                        {c.name}
                      </Link>
                      <span className="inline-block mt-1 px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs truncate max-w-full">
                        {c.sector.split(' - ')[0]}
                      </span>
                      <div className="flex items-center gap-1 mt-2">
                        <button
                          onClick={() => navigate(`/pipeline`)}
                          className="text-xs text-gray-900 hover:text-black font-medium px-2 py-0.5 rounded border border-gray-300 hover:bg-gray-100 transition-colors"
                        >
                          + Pipeline
                        </button>
                        <button
                          onClick={() => removeCompany(c.id)}
                          className="text-xs text-slate-400 hover:text-red-500 transition-colors p-0.5 rounded"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                </th>
              ))}

              {/* Add button */}
              {cols.length < 6 && (
                <th className="px-4 py-4" style={{ minWidth: 80 }}>
                  <button
                    onClick={() => setAddModalOpen(true)}
                    className="flex items-center gap-1 text-xs font-medium text-gray-900 hover:text-black px-2 py-1 rounded-md hover:bg-gray-100 transition-colors whitespace-nowrap"
                  >
                    <Plus size={14} /> Add
                  </button>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            <MetricSection title="Universal Metrics" metrics={universalMetrics} />
            {visibleSectorMetrics.length > 0 && (
              <MetricSection
                title={`Sector Metrics - ${sharedSector}`}
                metrics={visibleSectorMetrics}
              />
            )}
          </tbody>
        </table>
      </div>

      {/* Add company modal */}
      <Modal isOpen={addModalOpen} onClose={() => setAddModalOpen(false)} title="Add company">
        <CompanySearch
          onSelect={addCompany}
          excluded={cols.map(c => c.id)}
          placeholder="Search by name or sector…"
        />
        <p className="text-xs text-slate-400 mt-3">{6 - cols.length} slots remaining</p>
      </Modal>

      {/* Save as watchlist modal */}
      <Modal isOpen={saveModalOpen} onClose={() => setSaveModalOpen(false)} title="Save as watchlist">
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Watchlist name</label>
        <input
          type="text"
          value={newWlName}
          onChange={e => setNewWlName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') saveAsWatchlist(); }}
          placeholder="e.g. Q2 SaaS Targets"
          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-gray-900"
          autoFocus
        />
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={() => setSaveModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50">
            Cancel
          </button>
          <button onClick={saveAsWatchlist} className="px-4 py-2 text-sm text-white bg-gray-900 rounded-lg hover:bg-black">
            Save
          </button>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} dismiss={() => {}} />
    </div>
  );
}

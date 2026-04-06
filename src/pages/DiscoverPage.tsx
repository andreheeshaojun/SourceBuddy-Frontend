import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ChevronUp, ChevronDown, ChevronLeft, ChevronRight,
  Plus, Bookmark, ArrowRight, X, Search, SlidersHorizontal,
  CheckSquare, Square, BookmarkCheck
} from 'lucide-react'
import { companies } from '../data/mockData'
import type { Company, Sector, OwnershipType, UKRegion, PipelineStage } from '../types/index'
import { formatCurrency, formatPct, formatNumber } from '../utils/formatting'
import { getMetricColor } from '../utils/colorThresholds'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
type SortKey =
  | 'name' | 'sector' | 'revenue' | 'revenueGrowth' | 'ebitda'
  | 'ebitdaMargin' | 'fcf' | 'cashConversion' | 'employees' | 'location' | 'ownership'
type SortDir = 'asc' | 'desc'

type PipelineFilter = 'all' | 'not_in_pipeline' | 'in_pipeline' | 'passed'

interface Filters {
  sectors: Sector[]
  revenueMin: string
  revenueMax: string
  ebitdaMin: string
  ebitdaMax: string
  ebitdaMarginMin: string
  ebitdaMarginMax: string
  revenueGrowthMin: string
  revenueGrowthMax: string
  fcfMin: string
  fcfMax: string
  cashConversionMin: string
  cashConversionMax: string
  ownerships: OwnershipType[]
  regions: UKRegion[]
  pipeline: PipelineFilter
}

const EMPTY_FILTERS: Filters = {
  sectors: [],
  revenueMin: '', revenueMax: '',
  ebitdaMin: '', ebitdaMax: '',
  ebitdaMarginMin: '', ebitdaMarginMax: '',
  revenueGrowthMin: '', revenueGrowthMax: '',
  fcfMin: '', fcfMax: '',
  cashConversionMin: '', cashConversionMax: '',
  ownerships: [],
  regions: [],
  pipeline: 'all',
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────
const ALL_SECTORS: Sector[] = [
  'Technology - Software', 'Technology - Hardware & Semiconductors', 'Technology - Telecommunications', 'Technology - Media & Digital Content',
  'Financials - Banking & Lending', 'Financials - Asset Management', 'Financials - Insurance & Pensions', 'Financials - Capital Markets & Brokerages',
  'Healthcare - Pharma & Biotech', 'Healthcare - Healthcare Services', 'Healthcare - Medical Devices & Equipment', 'Healthcare - Care & Social Services',
  'Consumer - Food & Beverage', 'Consumer - Retail & E-commerce', 'Consumer - Leisure & Hospitality', 'Consumer - Consumer Products', 'Consumer - Personal Services', 'Consumer - Education',
  'Business Services - Professional Services', 'Business Services - Staffing & HR', 'Business Services - Marketing & Communications', 'Business Services - Facilities & Support Services',
  'Industrial - Engineering & Manufacturing', 'Industrial - Chemicals & Materials', 'Industrial - Aerospace & Defence', 'Industrial - Automotive & Transport Equipment', 'Industrial - Construction',
  'Real Assets - Real Estate', 'Real Assets - Energy', 'Real Assets - Infrastructure & Utilities', 'Real Assets - Agriculture & Natural Resources',
  'Public Services - Public Administration & Defence',
]

const SECTOR_GROUPS: { label: string; sectors: Sector[] }[] = [
  { label: 'Technology', sectors: ['Technology - Software', 'Technology - Hardware & Semiconductors', 'Technology - Telecommunications', 'Technology - Media & Digital Content'] },
  { label: 'Financials', sectors: ['Financials - Banking & Lending', 'Financials - Asset Management', 'Financials - Insurance & Pensions', 'Financials - Capital Markets & Brokerages'] },
  { label: 'Healthcare', sectors: ['Healthcare - Pharma & Biotech', 'Healthcare - Healthcare Services', 'Healthcare - Medical Devices & Equipment', 'Healthcare - Care & Social Services'] },
  { label: 'Consumer', sectors: ['Consumer - Food & Beverage', 'Consumer - Retail & E-commerce', 'Consumer - Leisure & Hospitality', 'Consumer - Consumer Products', 'Consumer - Personal Services', 'Consumer - Education'] },
  { label: 'Business Services', sectors: ['Business Services - Professional Services', 'Business Services - Staffing & HR', 'Business Services - Marketing & Communications', 'Business Services - Facilities & Support Services'] },
  { label: 'Industrial', sectors: ['Industrial - Engineering & Manufacturing', 'Industrial - Chemicals & Materials', 'Industrial - Aerospace & Defence', 'Industrial - Automotive & Transport Equipment', 'Industrial - Construction'] },
  { label: 'Real Assets', sectors: ['Real Assets - Real Estate', 'Real Assets - Energy', 'Real Assets - Infrastructure & Utilities', 'Real Assets - Agriculture & Natural Resources'] },
  { label: 'Public Services', sectors: ['Public Services - Public Administration & Defence'] },
]

const ALL_OWNERSHIPS: OwnershipType[] = ['Founder-led', 'Family-owned', 'PE-backed', 'Corporate', 'Other']

const ALL_REGIONS: UKRegion[] = [
  'London', 'South East', 'South West', 'East of England', 'East Midlands',
  'West Midlands', 'Yorkshire', 'North West', 'North East', 'Scotland', 'Wales', 'Northern Ireland',
]

const PAGE_SIZE_OPTIONS = [25, 50, 100]

// Sector - short display label
const SECTOR_SHORT: Record<Sector, string> = {
  'Technology - Software': 'Software',
  'Technology - Hardware & Semiconductors': 'Hardware',
  'Technology - Telecommunications': 'Telecoms',
  'Technology - Media & Digital Content': 'Media',
  'Financials - Banking & Lending': 'Banking',
  'Financials - Asset Management': 'Asset Mgmt',
  'Financials - Insurance & Pensions': 'Insurance',
  'Financials - Capital Markets & Brokerages': 'Capital Mkts',
  'Healthcare - Pharma & Biotech': 'Pharma',
  'Healthcare - Healthcare Services': 'HC Svcs',
  'Healthcare - Medical Devices & Equipment': 'Med Devices',
  'Healthcare - Care & Social Services': 'Care Svcs',
  'Consumer - Food & Beverage': 'F&B',
  'Consumer - Retail & E-commerce': 'Retail',
  'Consumer - Leisure & Hospitality': 'Leisure',
  'Consumer - Consumer Products': 'Products',
  'Consumer - Personal Services': 'Personal Svcs',
  'Consumer - Education': 'Education',
  'Business Services - Professional Services': 'Prof Svcs',
  'Business Services - Staffing & HR': 'Staffing',
  'Business Services - Marketing & Communications': 'Marketing',
  'Business Services - Facilities & Support Services': 'Facilities',
  'Industrial - Engineering & Manufacturing': 'Eng & Mfg',
  'Industrial - Chemicals & Materials': 'Chemicals',
  'Industrial - Aerospace & Defence': 'Aerospace',
  'Industrial - Automotive & Transport Equipment': 'Automotive',
  'Industrial - Construction': 'Construction',
  'Real Assets - Real Estate': 'Real Estate',
  'Real Assets - Energy': 'Energy',
  'Real Assets - Infrastructure & Utilities': 'Infra',
  'Real Assets - Agriculture & Natural Resources': 'Agriculture',
  'Public Services - Public Administration & Defence': 'Public Admin',
}

// One distinct color per main sector group
const SECTOR_COLORS: Record<Sector, string> = {
  'Technology - Software': 'bg-violet-100 text-violet-700',
  'Technology - Hardware & Semiconductors': 'bg-violet-100 text-violet-700',
  'Technology - Telecommunications': 'bg-violet-100 text-violet-700',
  'Technology - Media & Digital Content': 'bg-violet-100 text-violet-700',
  'Financials - Banking & Lending': 'bg-gray-200 text-gray-700',
  'Financials - Asset Management': 'bg-gray-200 text-gray-700',
  'Financials - Insurance & Pensions': 'bg-gray-200 text-gray-700',
  'Financials - Capital Markets & Brokerages': 'bg-gray-200 text-gray-700',
  'Healthcare - Pharma & Biotech': 'bg-emerald-100 text-emerald-700',
  'Healthcare - Healthcare Services': 'bg-emerald-100 text-emerald-700',
  'Healthcare - Medical Devices & Equipment': 'bg-emerald-100 text-emerald-700',
  'Healthcare - Care & Social Services': 'bg-emerald-100 text-emerald-700',
  'Consumer - Food & Beverage': 'bg-pink-100 text-pink-700',
  'Consumer - Retail & E-commerce': 'bg-pink-100 text-pink-700',
  'Consumer - Leisure & Hospitality': 'bg-pink-100 text-pink-700',
  'Consumer - Consumer Products': 'bg-pink-100 text-pink-700',
  'Consumer - Personal Services': 'bg-pink-100 text-pink-700',
  'Consumer - Education': 'bg-pink-100 text-pink-700',
  'Business Services - Professional Services': 'bg-orange-100 text-orange-700',
  'Business Services - Staffing & HR': 'bg-orange-100 text-orange-700',
  'Business Services - Marketing & Communications': 'bg-orange-100 text-orange-700',
  'Business Services - Facilities & Support Services': 'bg-orange-100 text-orange-700',
  'Industrial - Engineering & Manufacturing': 'bg-stone-100 text-stone-700',
  'Industrial - Chemicals & Materials': 'bg-stone-100 text-stone-700',
  'Industrial - Aerospace & Defence': 'bg-stone-100 text-stone-700',
  'Industrial - Automotive & Transport Equipment': 'bg-stone-100 text-stone-700',
  'Industrial - Construction': 'bg-stone-100 text-stone-700',
  'Real Assets - Real Estate': 'bg-amber-100 text-amber-700',
  'Real Assets - Energy': 'bg-amber-100 text-amber-700',
  'Real Assets - Infrastructure & Utilities': 'bg-amber-100 text-amber-700',
  'Real Assets - Agriculture & Natural Resources': 'bg-amber-100 text-amber-700',
  'Public Services - Public Administration & Defence': 'bg-slate-100 text-slate-700',
}

const OWNERSHIP_COLORS: Record<OwnershipType, string> = {
  'Founder-led': 'bg-violet-100 text-violet-700',
  'Family-owned': 'bg-amber-100 text-amber-700',
  'PE-backed': 'bg-gray-200 text-gray-700',
  'Corporate': 'bg-slate-100 text-slate-700',
  'Other': 'bg-gray-100 text-gray-600',
}

const PIPELINE_STAGE_COLORS: Record<PipelineStage, string> = {
  'Initial Review': 'bg-gray-100 text-gray-700',
  'In Dialogue': 'bg-gray-200 text-gray-700',
  'Management Meeting': 'bg-[#dce8f5] text-[#0a2540]',
  'Due Diligence': 'bg-amber-100 text-amber-700',
  'Heads of Terms': 'bg-emerald-100 text-emerald-700',
  'Completion': 'bg-green-100 text-green-700',
  'Closed Lost': 'bg-red-100 text-red-700',
}

// ─────────────────────────────────────────────────────────────────────────────
// Sector-specific KPI column definitions
// ─────────────────────────────────────────────────────────────────────────────
interface SectorColumn {
  key: string
  header: string
  render: (c: Company) => string
  colorMetric?: string
  getValue?: (c: Company) => number | undefined
}

const SECTOR_COLUMNS: Partial<Record<Sector, SectorColumn[]>> = {
  'Technology - Software': [
    { key: 'arr', header: 'ARR £', render: c => formatCurrency(c.sectorKPIs.arr) },
    { key: 'arrGrowth', header: 'ARR Gr%', render: c => formatPct(c.sectorKPIs.arrGrowth), colorMetric: 'arrGrowth', getValue: c => c.sectorKPIs.arrGrowth },
    { key: 'ndr', header: 'NDR %', render: c => formatPct(c.sectorKPIs.ndr), colorMetric: 'ndr', getValue: c => c.sectorKPIs.ndr },
    { key: 'ruleOf40', header: 'Rule of 40', render: c => c.sectorKPIs.ruleOf40 !== undefined ? `${c.sectorKPIs.ruleOf40}` : '-', colorMetric: 'ruleOf40', getValue: c => c.sectorKPIs.ruleOf40 },
  ],
  'Technology - Hardware & Semiconductors': [
    { key: 'grossMargin', header: 'GM %', render: c => formatPct(c.sectorKPIs.grossMargin) },
    { key: 'capexRevenue', header: 'Capex/Rev %', render: c => formatPct(c.sectorKPIs.capexRevenue) },
  ],
  'Financials - Banking & Lending': [
    { key: 'nim', header: 'NIM %', render: c => formatPct(c.sectorKPIs.nim) },
    { key: 'cet1', header: 'CET1 %', render: c => formatPct(c.sectorKPIs.cet1) },
    { key: 'costToIncome', header: 'C/I %', render: c => formatPct(c.sectorKPIs.costToIncome), colorMetric: 'costToIncome', getValue: c => c.sectorKPIs.costToIncome },
    { key: 'nplRatio', header: 'NPL %', render: c => formatPct(c.sectorKPIs.nplRatio), colorMetric: 'nplRatio', getValue: c => c.sectorKPIs.nplRatio },
  ],
  'Financials - Asset Management': [
    { key: 'aum', header: 'AUM £', render: c => formatCurrency(c.sectorKPIs.aum) },
    { key: 'aumGrowth', header: 'AUM Gr%', render: c => formatPct(c.sectorKPIs.aumGrowth), colorMetric: 'aumGrowth', getValue: c => c.sectorKPIs.aumGrowth },
    { key: 'revenuePerAumBps', header: 'Rev/AUM bps', render: c => c.sectorKPIs.revenuePerAumBps !== undefined ? `${c.sectorKPIs.revenuePerAumBps}bps` : '-' },
  ],
  'Financials - Insurance & Pensions': [
    { key: 'combinedRatio', header: 'Combined %', render: c => formatPct(c.sectorKPIs.combinedRatio), colorMetric: 'combinedRatio', getValue: c => c.sectorKPIs.combinedRatio },
    { key: 'lossRatio', header: 'Loss %', render: c => formatPct(c.sectorKPIs.lossRatio), colorMetric: 'lossRatio', getValue: c => c.sectorKPIs.lossRatio },
    { key: 'solvencyRatio', header: 'Solvency %', render: c => formatPct(c.sectorKPIs.solvencyRatio) },
  ],
  'Healthcare - Healthcare Services': [
    { key: 'revenuePerSite', header: 'Rev/Site £', render: c => formatCurrency(c.sectorKPIs.revenuePerSite) },
    { key: 'occupancy', header: 'Occupancy %', render: c => formatPct(c.sectorKPIs.occupancy) },
    { key: 'nhsMix', header: 'NHS Mix %', render: c => formatPct(c.sectorKPIs.nhsMix) },
    { key: 'staffCostRatio', header: 'Staff Cost %', render: c => formatPct(c.sectorKPIs.staffCostRatio) },
  ],
  'Healthcare - Pharma & Biotech': [
    { key: 'rdPct', header: 'R&D %', render: c => formatPct(c.sectorKPIs.rdPct) },
    { key: 'grossMargin', header: 'GM %', render: c => formatPct(c.sectorKPIs.grossMargin) },
  ],
  'Consumer - Retail & E-commerce': [
    { key: 'lflGrowth', header: 'LFL Gr%', render: c => formatPct(c.sectorKPIs.lflGrowth), colorMetric: 'lflGrowth', getValue: c => c.sectorKPIs.lflGrowth },
    { key: 'onlineMix', header: 'Online Mix %', render: c => formatPct(c.sectorKPIs.onlineMix) },
    { key: 'storeCount', header: 'Stores', render: c => c.sectorKPIs.storeCount !== undefined ? `${c.sectorKPIs.storeCount}` : '-' },
  ],
  'Consumer - Food & Beverage': [
    { key: 'grossMargin', header: 'GM %', render: c => formatPct(c.sectorKPIs.grossMargin) },
    { key: 'brandCount', header: 'Brands', render: c => c.sectorKPIs.brandCount !== undefined ? `${c.sectorKPIs.brandCount}` : '-' },
    { key: 'distributionPoints', header: 'Distrib. Pts', render: c => c.sectorKPIs.distributionPoints !== undefined ? formatNumber(c.sectorKPIs.distributionPoints) : '-' },
  ],
  'Consumer - Education': [
    { key: 'revenuePerStudent', header: 'Rev/Student £', render: c => formatCurrency(c.sectorKPIs.revenuePerStudent) },
    { key: 'enrolmentGrowth', header: 'Enrol Gr%', render: c => formatPct(c.sectorKPIs.enrolmentGrowth), colorMetric: 'enrolmentGrowth', getValue: c => c.sectorKPIs.enrolmentGrowth },
    { key: 'completionRate', header: 'Completion %', render: c => formatPct(c.sectorKPIs.completionRate) },
  ],
  'Business Services - Professional Services': [
    { key: 'recurringRevenuePct', header: 'Recurring %', render: c => formatPct(c.sectorKPIs.recurringRevenuePct) },
    { key: 'clientRetention', header: 'Retention %', render: c => formatPct(c.sectorKPIs.clientRetention) },
    { key: 'grossMargin', header: 'GM %', render: c => formatPct(c.sectorKPIs.grossMargin) },
  ],
  'Industrial - Engineering & Manufacturing': [
    { key: 'grossMargin', header: 'GM %', render: c => formatPct(c.sectorKPIs.grossMargin) },
    { key: 'capexRevenue', header: 'Capex/Rev %', render: c => formatPct(c.sectorKPIs.capexRevenue) },
    { key: 'orderBook', header: 'Order Book £', render: c => formatCurrency(c.sectorKPIs.orderBook) },
  ],
  'Real Assets - Energy': [
    { key: 'capacityMw', header: 'Capacity MW', render: c => c.sectorKPIs.capacityMw !== undefined ? `${c.sectorKPIs.capacityMw}` : '-' },
    { key: 'utilisation', header: 'Utilisation %', render: c => formatPct(c.sectorKPIs.utilisation) },
    { key: 'revenuePerMw', header: 'Rev/MW £', render: c => formatCurrency(c.sectorKPIs.revenuePerMw) },
  ],
  'Real Assets - Real Estate': [
    { key: 'noi', header: 'NOI £', render: c => formatCurrency(c.sectorKPIs.noi) },
    { key: 'occupancy', header: 'Occupancy %', render: c => formatPct(c.sectorKPIs.occupancy) },
    { key: 'wault', header: 'WAULT yrs', render: c => c.sectorKPIs.wault !== undefined ? `${c.sectorKPIs.wault}` : '-' },
  ],
}

// ─────────────────────────────────────────────────────────────────────────────
// FilterDropdown component
// ─────────────────────────────────────────────────────────────────────────────
interface FilterDropdownProps {
  label: string
  activeCount?: number
  children: React.ReactNode
}

function FilterDropdown({ label, activeCount, children }: FilterDropdownProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors
          ${open || (activeCount && activeCount > 0)
            ? 'border-gray-500 bg-gray-100 text-gray-900'
            : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50'
          }`}
      >
        {label}
        {activeCount && activeCount > 0 ? (
          <span className="bg-gray-900 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center leading-none">
            {activeCount}
          </span>
        ) : null}
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-30 bg-white border border-gray-200 rounded-xl shadow-lg min-w-[220px] max-h-80 overflow-y-auto">
          {children}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Small helpers
// ─────────────────────────────────────────────────────────────────────────────
function SortIcon({ col, sortKey, sortDir }: { col: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (col !== sortKey) return <ChevronDown size={12} className="text-gray-300 ml-0.5" />
  return sortDir === 'asc'
    ? <ChevronUp size={12} className="text-gray-700 ml-0.5" />
    : <ChevronDown size={12} className="text-gray-700 ml-0.5" />
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 bg-gray-200 text-gray-900 text-xs px-2 py-0.5 rounded-full">
      {label}
      <button onClick={onRemove} className="hover:text-black ml-0.5">
        <X size={10} />
      </button>
    </span>
  )
}

// Revenue growth: try to derive a 3-year CAGR if possible, else 1y
function getRevenueGrowth(c: Company): { value: number | undefined; label: '3y' | '1y' | '' } {
  const fins = c.financials
  if (!fins || fins.length === 0) return { value: undefined, label: '' }
  if (fins.length >= 3) {
    const newest = fins[0].revenue
    const oldest = fins[fins.length - 1].revenue
    const years = fins.length - 1
    if (oldest > 0) {
      const cagr = (Math.pow(newest / oldest, 1 / years) - 1) * 100
      return { value: parseFloat(cagr.toFixed(1)), label: years >= 3 ? '3y' : '1y' }
    }
  }
  return { value: fins[0]?.revenueGrowth, label: '1y' }
}

// ─────────────────────────────────────────────────────────────────────────────
// Main page
// ─────────────────────────────────────────────────────────────────────────────
export default function DiscoverPage() {
  const navigate = useNavigate()

  // ── State ────────────────────────────────────────────────────────────────
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [sortKey, setSortKey] = useState<SortKey>('revenue')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')

  // ── Filter helpers ────────────────────────────────────────────────────────
  const toggleSector = useCallback((s: Sector) => {
    setFilters(f => ({
      ...f,
      sectors: f.sectors.includes(s) ? f.sectors.filter(x => x !== s) : [...f.sectors, s],
    }))
    setPage(1)
  }, [])

  const toggleOwnership = useCallback((o: OwnershipType) => {
    setFilters(f => ({
      ...f,
      ownerships: f.ownerships.includes(o) ? f.ownerships.filter(x => x !== o) : [...f.ownerships, o],
    }))
    setPage(1)
  }, [])

  const toggleRegion = useCallback((r: UKRegion) => {
    setFilters(f => ({
      ...f,
      regions: f.regions.includes(r) ? f.regions.filter(x => x !== r) : [...f.regions, r],
    }))
    setPage(1)
  }, [])

  const setRange = useCallback((field: keyof Filters, value: string) => {
    setFilters(f => ({ ...f, [field]: value }))
    setPage(1)
  }, [])

  const clearAllFilters = useCallback(() => {
    setFilters(EMPTY_FILTERS)
    setSearch('')
    setPage(1)
  }, [])

  // ── Derived: filtered + sorted data ──────────────────────────────────────
  const filtered = useMemo(() => {
    let list = [...companies]

    // Text search
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(c => c.name.toLowerCase().includes(q) || c.location.toLowerCase().includes(q))
    }

    // Sector
    if (filters.sectors.length > 0) {
      list = list.filter(c => filters.sectors.includes(c.sector))
    }

    // Ownership
    if (filters.ownerships.length > 0) {
      list = list.filter(c => filters.ownerships.includes(c.ownership))
    }

    // Region
    if (filters.regions.length > 0) {
      list = list.filter(c => filters.regions.includes(c.region))
    }

    // Pipeline
    if (filters.pipeline !== 'all') {
      if (filters.pipeline === 'not_in_pipeline') {
        list = list.filter(c => !c.pipelineStatus)
      } else if (filters.pipeline === 'in_pipeline') {
        list = list.filter(c => c.pipelineStatus && c.pipelineStatus !== 'Closed Lost')
      } else if (filters.pipeline === 'passed') {
        list = list.filter(c => c.pipelineStatus === 'Closed Lost')
      }
    }

    // Financial ranges - use latest year (fins[0])
    const parseF = (s: string) => s === '' ? undefined : parseFloat(s)
    const rMin = parseF(filters.revenueMin), rMax = parseF(filters.revenueMax)
    const eMin = parseF(filters.ebitdaMin), eMax = parseF(filters.ebitdaMax)
    const emMin = parseF(filters.ebitdaMarginMin), emMax = parseF(filters.ebitdaMarginMax)
    const rgMin = parseF(filters.revenueGrowthMin), rgMax = parseF(filters.revenueGrowthMax)
    const fMin = parseF(filters.fcfMin), fMax = parseF(filters.fcfMax)
    const ccMin = parseF(filters.cashConversionMin), ccMax = parseF(filters.cashConversionMax)

    list = list.filter(c => {
      const fin = c.financials?.[0]
      if (!fin) return true
      const revM = fin.revenue / 1000
      const ebitdaM = fin.ebitda / 1000
      const fcfM = fin.fcf / 1000
      if (rMin !== undefined && revM < rMin) return false
      if (rMax !== undefined && revM > rMax) return false
      if (eMin !== undefined && ebitdaM < eMin) return false
      if (eMax !== undefined && ebitdaM > eMax) return false
      if (emMin !== undefined && fin.ebitdaMargin < emMin) return false
      if (emMax !== undefined && fin.ebitdaMargin > emMax) return false
      if (rgMin !== undefined && (fin.revenueGrowth ?? 0) < rgMin) return false
      if (rgMax !== undefined && (fin.revenueGrowth ?? 0) > rgMax) return false
      if (fMin !== undefined && fcfM < fMin) return false
      if (fMax !== undefined && fcfM > fMax) return false
      if (ccMin !== undefined && fin.cashConversion < ccMin) return false
      if (ccMax !== undefined && fin.cashConversion > ccMax) return false
      return true
    })

    return list
  }, [companies, filters, search])

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const finA = a.financials?.[0]
      const finB = b.financials?.[0]
      let va: string | number = 0
      let vb: string | number = 0
      switch (sortKey) {
        case 'name': va = a.name; vb = b.name; break
        case 'sector': va = a.sector; vb = b.sector; break
        case 'revenue': va = finA?.revenue ?? 0; vb = finB?.revenue ?? 0; break
        case 'revenueGrowth': va = finA?.revenueGrowth ?? -999; vb = finB?.revenueGrowth ?? -999; break
        case 'ebitda': va = finA?.ebitda ?? 0; vb = finB?.ebitda ?? 0; break
        case 'ebitdaMargin': va = finA?.ebitdaMargin ?? 0; vb = finB?.ebitdaMargin ?? 0; break
        case 'fcf': va = finA?.fcf ?? 0; vb = finB?.fcf ?? 0; break
        case 'cashConversion': va = finA?.cashConversion ?? 0; vb = finB?.cashConversion ?? 0; break
        case 'employees': va = a.employees; vb = b.employees; break
        case 'location': va = a.location; vb = b.location; break
        case 'ownership': va = a.ownership; vb = b.ownership; break
      }
      if (typeof va === 'string' && typeof vb === 'string') {
        return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va)
      }
      return sortDir === 'asc' ? (va as number) - (vb as number) : (vb as number) - (va as number)
    })
  }, [filtered, sortKey, sortDir])

  // Dataset for EBITDA margin quartile coloring
  const ebitdaMarginDataset = useMemo(() => sorted.map(c => c.financials?.[0]?.ebitdaMargin ?? 0), [sorted])

  // Pagination
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const pageStart = (page - 1) * pageSize
  const pageEnd = Math.min(pageStart + pageSize, sorted.length)
  const pageData = sorted.slice(pageStart, pageEnd)

  // Sector-specific columns (only when exactly one sector filtered)
  const singleSector = filters.sectors.length === 1 ? filters.sectors[0] : null
  const extraCols: SectorColumn[] = singleSector ? (SECTOR_COLUMNS[singleSector] ?? []) : []

  // Sort handler
  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  // Selection
  const isAllSelected = pageData.length > 0 && pageData.every(c => selectedIds.has(c.id))
  const toggleAll = () => {
    if (isAllSelected) {
      setSelectedIds(ids => {
        const next = new Set(ids)
        pageData.forEach(c => next.delete(c.id))
        return next
      })
    } else {
      setSelectedIds(ids => {
        const next = new Set(ids)
        pageData.forEach(c => next.add(c.id))
        return next
      })
    }
  }
  const toggleRow = (id: string) => {
    setSelectedIds(ids => {
      const next = new Set(ids)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  // Active filter chips
  const activeChips: { label: string; remove: () => void }[] = []
  filters.sectors.forEach(s => activeChips.push({ label: SECTOR_SHORT[s], remove: () => toggleSector(s) }))
  filters.ownerships.forEach(o => activeChips.push({ label: o, remove: () => toggleOwnership(o) }))
  filters.regions.forEach(r => activeChips.push({ label: r, remove: () => toggleRegion(r) }))
  if (filters.revenueMin || filters.revenueMax) activeChips.push({ label: `Rev: ${filters.revenueMin || '0'}-${filters.revenueMax || '∞'}M`, remove: () => setFilters(f => ({ ...f, revenueMin: '', revenueMax: '' })) })
  if (filters.ebitdaMin || filters.ebitdaMax) activeChips.push({ label: `EBITDA: ${filters.ebitdaMin || '0'}-${filters.ebitdaMax || '∞'}M`, remove: () => setFilters(f => ({ ...f, ebitdaMin: '', ebitdaMax: '' })) })
  if (filters.ebitdaMarginMin || filters.ebitdaMarginMax) activeChips.push({ label: `EBITDA Margin: ${filters.ebitdaMarginMin || '0'}-${filters.ebitdaMarginMax || '∞'}%`, remove: () => setFilters(f => ({ ...f, ebitdaMarginMin: '', ebitdaMarginMax: '' })) })
  if (filters.revenueGrowthMin || filters.revenueGrowthMax) activeChips.push({ label: `Rev Gr: ${filters.revenueGrowthMin || '0'}-${filters.revenueGrowthMax || '∞'}%`, remove: () => setFilters(f => ({ ...f, revenueGrowthMin: '', revenueGrowthMax: '' })) })
  if (filters.fcfMin || filters.fcfMax) activeChips.push({ label: `FCF: ${filters.fcfMin || '0'}-${filters.fcfMax || '∞'}M`, remove: () => setFilters(f => ({ ...f, fcfMin: '', fcfMax: '' })) })
  if (filters.cashConversionMin || filters.cashConversionMax) activeChips.push({ label: `Cash Conv: ${filters.cashConversionMin || '0'}-${filters.cashConversionMax || '∞'}%`, remove: () => setFilters(f => ({ ...f, cashConversionMin: '', cashConversionMax: '' })) })
  if (filters.pipeline !== 'all') {
    const labels: Record<PipelineFilter, string> = { all: '', not_in_pipeline: 'Not in pipeline', in_pipeline: 'In pipeline', passed: 'Passed' }
    activeChips.push({ label: labels[filters.pipeline], remove: () => setFilters(f => ({ ...f, pipeline: 'all' })) })
  }

  const hasFilters = activeChips.length > 0 || search.trim() !== ''

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="px-4 py-6 min-h-screen bg-gray-50">
      {/* ── Page header ─────────────────────────────────────────────────── */}
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Discover</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {filtered.length.toLocaleString()} {filtered.length === 1 ? 'company' : 'companies'} found
            {companies.length !== filtered.length && ` of ${companies.length.toLocaleString()} total`}
          </p>
        </div>
      </div>

      {/* ── Search + Filter bar ─────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-gray-200 p-3 mb-3 shadow-sm">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Search input */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search companies..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1) }}
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-400 focus:border-gray-500"
            />
          </div>

          <div className="w-px h-6 bg-gray-200 mx-1" />
          <SlidersHorizontal size={14} className="text-gray-400" />

          {/* Sector filter */}
          <FilterDropdown label="Sector" activeCount={filters.sectors.length}>
            <div className="p-2">
              {SECTOR_GROUPS.map(group => (
                <div key={group.label}>
                  {group.sectors.length > 1 && (
                    <div className="px-2 py-1 text-xs font-semibold text-gray-400 uppercase tracking-wide mt-1">{group.label}</div>
                  )}
                  {group.sectors.map(s => (
                    <label key={s} className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={filters.sectors.includes(s)}
                        onChange={() => toggleSector(s)}
                        className="accent-gray-900"
                      />
                      <span className="text-sm text-gray-700">{SECTOR_SHORT[s]}</span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
          </FilterDropdown>

          {/* Revenue filter */}
          <FilterDropdown label="Revenue" activeCount={(filters.revenueMin || filters.revenueMax) ? 1 : 0}>
            <div className="p-3">
              <p className="text-xs text-gray-500 mb-2">Revenue (£M)</p>
              <div className="flex items-center gap-2">
                <input type="number" placeholder="Min" value={filters.revenueMin} onChange={e => setRange('revenueMin', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
                <span className="text-gray-400 text-sm">-</span>
                <input type="number" placeholder="Max" value={filters.revenueMax} onChange={e => setRange('revenueMax', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
              </div>
            </div>
          </FilterDropdown>

          {/* EBITDA filter */}
          <FilterDropdown label="EBITDA" activeCount={(filters.ebitdaMin || filters.ebitdaMax) ? 1 : 0}>
            <div className="p-3">
              <p className="text-xs text-gray-500 mb-2">EBITDA (£M)</p>
              <div className="flex items-center gap-2">
                <input type="number" placeholder="Min" value={filters.ebitdaMin} onChange={e => setRange('ebitdaMin', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
                <span className="text-gray-400 text-sm">-</span>
                <input type="number" placeholder="Max" value={filters.ebitdaMax} onChange={e => setRange('ebitdaMax', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
              </div>
            </div>
          </FilterDropdown>

          {/* EBITDA Margin filter */}
          <FilterDropdown label="EBITDA Margin" activeCount={(filters.ebitdaMarginMin || filters.ebitdaMarginMax) ? 1 : 0}>
            <div className="p-3">
              <p className="text-xs text-gray-500 mb-2">EBITDA Margin (%)</p>
              <div className="flex items-center gap-2">
                <input type="number" placeholder="Min" value={filters.ebitdaMarginMin} onChange={e => setRange('ebitdaMarginMin', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
                <span className="text-gray-400 text-sm">-</span>
                <input type="number" placeholder="Max" value={filters.ebitdaMarginMax} onChange={e => setRange('ebitdaMarginMax', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
              </div>
            </div>
          </FilterDropdown>

          {/* Revenue Growth filter */}
          <FilterDropdown label="Rev Growth" activeCount={(filters.revenueGrowthMin || filters.revenueGrowthMax) ? 1 : 0}>
            <div className="p-3">
              <p className="text-xs text-gray-500 mb-2">Revenue Growth (%)</p>
              <div className="flex items-center gap-2">
                <input type="number" placeholder="Min" value={filters.revenueGrowthMin} onChange={e => setRange('revenueGrowthMin', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
                <span className="text-gray-400 text-sm">-</span>
                <input type="number" placeholder="Max" value={filters.revenueGrowthMax} onChange={e => setRange('revenueGrowthMax', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
              </div>
            </div>
          </FilterDropdown>

          {/* FCF filter */}
          <FilterDropdown label="FCF" activeCount={(filters.fcfMin || filters.fcfMax) ? 1 : 0}>
            <div className="p-3">
              <p className="text-xs text-gray-500 mb-2">Free Cash Flow (£M)</p>
              <div className="flex items-center gap-2">
                <input type="number" placeholder="Min" value={filters.fcfMin} onChange={e => setRange('fcfMin', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
                <span className="text-gray-400 text-sm">-</span>
                <input type="number" placeholder="Max" value={filters.fcfMax} onChange={e => setRange('fcfMax', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
              </div>
            </div>
          </FilterDropdown>

          {/* Cash Conversion filter */}
          <FilterDropdown label="Cash Conv%" activeCount={(filters.cashConversionMin || filters.cashConversionMax) ? 1 : 0}>
            <div className="p-3">
              <p className="text-xs text-gray-500 mb-2">Cash Conversion (%)</p>
              <div className="flex items-center gap-2">
                <input type="number" placeholder="Min" value={filters.cashConversionMin} onChange={e => setRange('cashConversionMin', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
                <span className="text-gray-400 text-sm">-</span>
                <input type="number" placeholder="Max" value={filters.cashConversionMax} onChange={e => setRange('cashConversionMax', e.target.value)}
                  className="w-20 px-2 py-1 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-gray-400" />
              </div>
            </div>
          </FilterDropdown>

          {/* Ownership filter */}
          <FilterDropdown label="Ownership" activeCount={filters.ownerships.length}>
            <div className="p-2">
              {ALL_OWNERSHIPS.map(o => (
                <label key={o} className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer">
                  <input type="checkbox" checked={filters.ownerships.includes(o)} onChange={() => toggleOwnership(o)} className="accent-gray-900" />
                  <span className="text-sm text-gray-700">{o}</span>
                </label>
              ))}
            </div>
          </FilterDropdown>

          {/* Region filter */}
          <FilterDropdown label="Region" activeCount={filters.regions.length}>
            <div className="p-2">
              {ALL_REGIONS.map(r => (
                <label key={r} className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer">
                  <input type="checkbox" checked={filters.regions.includes(r)} onChange={() => toggleRegion(r)} className="accent-gray-900" />
                  <span className="text-sm text-gray-700">{r}</span>
                </label>
              ))}
            </div>
          </FilterDropdown>

          {/* Pipeline status filter */}
          <FilterDropdown label="Pipeline" activeCount={filters.pipeline !== 'all' ? 1 : 0}>
            <div className="p-2">
              {([
                { value: 'all', label: 'All companies' },
                { value: 'not_in_pipeline', label: 'Not in pipeline' },
                { value: 'in_pipeline', label: 'In pipeline' },
                { value: 'passed', label: 'Passed (Closed Lost)' },
              ] as { value: PipelineFilter; label: string }[]).map(opt => (
                <label key={opt.value} className="flex items-center gap-2 px-2 py-1.5 hover:bg-gray-50 rounded cursor-pointer">
                  <input
                    type="radio"
                    name="pipeline-filter"
                    checked={filters.pipeline === opt.value}
                    onChange={() => { setFilters(f => ({ ...f, pipeline: opt.value })); setPage(1) }}
                    className="accent-gray-900"
                  />
                  <span className="text-sm text-gray-700">{opt.label}</span>
                </label>
              ))}
            </div>
          </FilterDropdown>
        </div>

        {/* Active filter chips */}
        {(activeChips.length > 0 || search.trim()) && (
          <div className="flex items-center gap-1.5 flex-wrap mt-2.5 pt-2.5 border-t border-gray-100">
            {search.trim() && (
              <Chip label={`"${search.trim()}"`} onRemove={() => { setSearch(''); setPage(1) }} />
            )}
            {activeChips.map((chip, i) => (
              <Chip key={i} label={chip.label} onRemove={chip.remove} />
            ))}
            {hasFilters && (
              <button onClick={clearAllFilters} className="text-xs text-gray-900 hover:text-black font-medium ml-1">
                Clear all
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Table ───────────────────────────────────────────────────────── */}
      {sorted.length === 0 ? (
        /* ── Empty state ──────────────────────────────────────────────── */
        <div className="bg-white rounded-xl border border-gray-200 p-16 flex flex-col items-center justify-center shadow-sm">
          <svg width="80" height="80" viewBox="0 0 80 80" fill="none" className="mb-4 opacity-30">
            <circle cx="35" cy="35" r="22" stroke="#6366F1" strokeWidth="4" />
            <line x1="51" y1="51" x2="70" y2="70" stroke="#6366F1" strokeWidth="4" strokeLinecap="round" />
            <line x1="26" y1="35" x2="44" y2="35" stroke="#6366F1" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <p className="text-gray-600 font-medium text-lg mb-1">No companies match your filters</p>
          <p className="text-gray-400 text-sm mb-4">Try adjusting or clearing your search criteria</p>
          <button
            onClick={clearAllFilters}
            className="px-4 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-black transition-colors"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  {/* Sector KPI group header row */}
                  {extraCols.length > 0 && (
                    <tr className="bg-gray-50 border-b border-gray-100">
                      {/* span all base cols before sector cols */}
                      <th colSpan={11} />
                      <th
                        colSpan={extraCols.length}
                        className="text-xs font-semibold text-gray-900 uppercase tracking-wide px-3 py-1 text-left border-l-2 border-gray-300"
                      >
                        {singleSector}
                      </th>
                      <th colSpan={3} />
                    </tr>
                  )}
                  <tr className="bg-gray-50 border-b border-gray-200">
                    {/* Checkbox */}
                    <th className="w-10 px-3 py-3">
                      <button onClick={toggleAll} className="text-gray-400 hover:text-gray-900">
                        {isAllSelected ? <CheckSquare size={16} className="text-gray-900" /> : <Square size={16} />}
                      </button>
                    </th>
                    {/* Company */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-left min-w-[180px]">
                      <button onClick={() => handleSort('name')} className="flex items-center gap-0.5 hover:text-gray-700">
                        Company <SortIcon col="name" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* Sector */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-left min-w-[90px]">
                      <button onClick={() => handleSort('sector')} className="flex items-center gap-0.5 hover:text-gray-700">
                        Sector <SortIcon col="sector" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* Revenue */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-right min-w-[80px]">
                      <button onClick={() => handleSort('revenue')} className="flex items-center gap-0.5 hover:text-gray-700 ml-auto">
                        Revenue <SortIcon col="revenue" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* Rev growth */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-right min-w-[80px]">
                      <button onClick={() => handleSort('revenueGrowth')} className="flex items-center gap-0.5 hover:text-gray-700 ml-auto">
                        Rev Gr% <SortIcon col="revenueGrowth" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* EBITDA */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-right min-w-[80px]">
                      <button onClick={() => handleSort('ebitda')} className="flex items-center gap-0.5 hover:text-gray-700 ml-auto">
                        EBITDA <SortIcon col="ebitda" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* EBITDA margin */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-right min-w-[80px]">
                      <button onClick={() => handleSort('ebitdaMargin')} className="flex items-center gap-0.5 hover:text-gray-700 ml-auto">
                        EBITDA% <SortIcon col="ebitdaMargin" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* FCF */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-right min-w-[70px]">
                      <button onClick={() => handleSort('fcf')} className="flex items-center gap-0.5 hover:text-gray-700 ml-auto">
                        FCF <SortIcon col="fcf" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* Cash conversion */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-right min-w-[80px]">
                      <button onClick={() => handleSort('cashConversion')} className="flex items-center gap-0.5 hover:text-gray-700 ml-auto">
                        Cash Conv% <SortIcon col="cashConversion" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* Sector-specific KPI cols */}
                    {extraCols.map(col => (
                      <th
                        key={col.key}
                        className={`text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-right min-w-[80px]
                          ${col === extraCols[0] ? 'border-l-2 border-gray-200' : ''}`}
                      >
                        {col.header}
                      </th>
                    ))}
                    {/* Employees */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-right min-w-[80px]">
                      <button onClick={() => handleSort('employees')} className="flex items-center gap-0.5 hover:text-gray-700 ml-auto">
                        Emp <SortIcon col="employees" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* Location */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-left min-w-[100px]">
                      <button onClick={() => handleSort('location')} className="flex items-center gap-0.5 hover:text-gray-700">
                        Location <SortIcon col="location" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* Ownership */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-left min-w-[100px]">
                      <button onClick={() => handleSort('ownership')} className="flex items-center gap-0.5 hover:text-gray-700">
                        Ownership <SortIcon col="ownership" sortKey={sortKey} sortDir={sortDir} />
                      </button>
                    </th>
                    {/* Actions */}
                    <th className="text-xs uppercase font-medium text-gray-500 tracking-wide px-3 py-3 text-center w-[90px]">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pageData.map(company => {
                    const fin = company.financials?.[0]
                    const revGrowth = getRevenueGrowth(company)
                    const isSelected = selectedIds.has(company.id)

                    return (
                      <tr
                        key={company.id}
                        className={`hover:bg-gray-50 transition-colors ${isSelected ? 'bg-gray-100/60' : ''}`}
                      >
                        {/* Checkbox */}
                        <td className="px-3 py-2.5">
                          <button onClick={() => toggleRow(company.id)} className="text-gray-400 hover:text-gray-900">
                            {isSelected
                              ? <CheckSquare size={16} className="text-gray-900" />
                              : <Square size={16} />}
                          </button>
                        </td>

                        {/* Company name */}
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <Link
                              to={`/companies/${company.id}`}
                              className="font-semibold text-gray-900 hover:text-gray-700 transition-colors truncate max-w-[160px]"
                            >
                              {company.name}
                            </Link>
                            {company.pipelineStatus && company.pipelineStatus !== 'Closed Lost' && (
                              <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap flex-shrink-0 ${PIPELINE_STAGE_COLORS[company.pipelineStatus]}`}>
                                {company.pipelineStatus}
                              </span>
                            )}
                            {company.pipelineStatus === 'Closed Lost' && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap flex-shrink-0 bg-red-100 text-red-700">
                                Passed
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Sector */}
                        <td className="px-3 py-2.5">
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${SECTOR_COLORS[company.sector]}`}>
                            {SECTOR_SHORT[company.sector]}
                          </span>
                        </td>

                        {/* Revenue */}
                        <td className="px-3 py-2.5 text-right font-medium text-gray-900">
                          {fin ? formatCurrency(fin.revenue) : '-'}
                        </td>

                        {/* Rev growth */}
                        <td className="px-3 py-2.5 text-right">
                          {revGrowth.value !== undefined ? (
                            <span className={`inline-flex items-center gap-1 ${getMetricColor('revenueGrowth', revGrowth.value)}`}>
                              {formatPct(revGrowth.value)}
                              {revGrowth.label && (
                                <span className="text-[9px] text-gray-400 font-normal">{revGrowth.label}</span>
                              )}
                            </span>
                          ) : '-'}
                        </td>

                        {/* EBITDA */}
                        <td className="px-3 py-2.5 text-right font-medium text-gray-900">
                          {fin ? formatCurrency(fin.ebitda) : '-'}
                        </td>

                        {/* EBITDA margin */}
                        <td className="px-3 py-2.5 text-right">
                          {fin ? (
                            <span className={getMetricColor('ebitdaMargin', fin.ebitdaMargin, ebitdaMarginDataset)}>
                              {formatPct(fin.ebitdaMargin)}
                            </span>
                          ) : '-'}
                        </td>

                        {/* FCF */}
                        <td className="px-3 py-2.5 text-right">
                          {fin ? (
                            <span className={getMetricColor('fcf', fin.fcf)}>
                              {formatCurrency(fin.fcf)}
                            </span>
                          ) : '-'}
                        </td>

                        {/* Cash conversion */}
                        <td className="px-3 py-2.5 text-right">
                          {fin ? (
                            <span className={getMetricColor('cashConversion', fin.cashConversion)}>
                              {formatPct(fin.cashConversion)}
                            </span>
                          ) : '-'}
                        </td>

                        {/* Sector-specific KPI cells */}
                        {extraCols.map((col, ci) => (
                          <td
                            key={col.key}
                            className={`px-3 py-2.5 text-right ${ci === 0 ? 'border-l-2 border-gray-200' : ''}
                              ${col.colorMetric && col.getValue
                                ? getMetricColor(col.colorMetric, col.getValue(company))
                                : 'text-gray-700'}`}
                          >
                            {col.render(company)}
                          </td>
                        ))}

                        {/* Employees */}
                        <td className="px-3 py-2.5 text-right text-gray-700">
                          {formatNumber(company.employees)}
                        </td>

                        {/* Location */}
                        <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap">
                          {company.location}
                        </td>

                        {/* Ownership */}
                        <td className="px-3 py-2.5">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${OWNERSHIP_COLORS[company.ownership]}`}>
                            {company.ownership}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1 justify-center">
                            <button
                              title="Add to pipeline"
                              onClick={() => navigate(`/companies/${company.id}`)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                            >
                              <Plus size={14} />
                            </button>
                            <button
                              title={company.watchlisted ? 'In watchlist' : 'Add to watchlist'}
                              className={`p-1.5 rounded-lg transition-colors ${company.watchlisted ? 'text-amber-500 hover:bg-amber-50' : 'text-gray-400 hover:text-amber-500 hover:bg-amber-50'}`}
                            >
                              {company.watchlisted ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                            </button>
                            <Link
                              to={`/companies/${company.id}`}
                              title="View detail"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                            >
                              <ArrowRight size={14} />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* ── Pagination ──────────────────────────────────────────────── */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50">
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <span>Rows per page:</span>
                {PAGE_SIZE_OPTIONS.map(n => (
                  <button
                    key={n}
                    onClick={() => { setPageSize(n); setPage(1) }}
                    className={`px-2 py-0.5 rounded text-sm font-medium transition-colors
                      ${pageSize === n ? 'bg-gray-200 text-gray-900' : 'hover:bg-gray-200 text-gray-600'}`}
                  >
                    {n}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-sm text-gray-500">
                <span>
                  Showing <span className="font-medium text-gray-900">{sorted.length === 0 ? 0 : pageStart + 1}</span>-
                  <span className="font-medium text-gray-900">{pageEnd}</span> of{' '}
                  <span className="font-medium text-gray-900">{sorted.length.toLocaleString()}</span> companies
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="px-2 font-medium text-gray-700">{page} / {totalPages}</span>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Bulk action bar ──────────────────────────────────────────────── */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 bg-gray-900 text-white px-5 py-3 rounded-2xl shadow-2xl animate-in slide-in-from-bottom-4 duration-200">
          <span className="text-sm font-semibold mr-1 text-gray-100">
            {selectedIds.size} selected
          </span>
          <div className="w-px h-4 bg-gray-600" />
          <button
            onClick={() => navigate('/pipeline')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-gray-900 hover:bg-gray-200 text-sm font-medium transition-colors"
          >
            <Plus size={13} /> Add to pipeline
          </button>
          <button
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-gray-700 text-sm font-medium transition-colors"
          >
            <Bookmark size={13} /> Watchlist
          </button>
          <button
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-gray-700 text-sm font-medium transition-colors"
          >
            Export CSV
          </button>
          {selectedIds.size >= 2 && selectedIds.size <= 5 && (
            <button
              onClick={() => navigate('/compare')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-gray-700 text-sm font-medium transition-colors"
            >
              Compare
            </button>
          )}
          <div className="w-px h-4 bg-gray-600" />
          <button
            onClick={() => setSelectedIds(new Set())}
            className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-gray-700 text-sm text-gray-400 hover:text-white transition-colors"
          >
            <X size={13} /> Deselect all
          </button>
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeft,
  ExternalLink,
  Star,
  Building2,
  MapPin,
  Globe,
  Plus,
  Eye,
  Linkedin,
  UserPlus,
  ChevronRight,
  FileText,
  MessageSquare,
  Mail,
  Users,
  Calendar,
  TrendingUp,
  Filter,
} from 'lucide-react'
import { companies, deals, people, getCompanyById, getDealByCompanyId } from '../data/mockData'
import { formatCurrency, formatPct, formatNumber, formatDate } from '../utils/formatting'
import { getMetricColor } from '../utils/colorThresholds'
import type { Company, FinancialYear, DealActivity, Sector } from '../types/index'

// ---------------------------------------------------------------------------
// Mini bar chart (inline SVG-free CSS approach)
// ---------------------------------------------------------------------------
function MiniBarChart({
  data,
  color = '#3B82F6',
}: {
  data: Array<{ label: string; value: number }>
  color?: string
}) {
  const max = Math.max(...data.map(d => Math.abs(d.value)))
  return (
    <div className="flex items-end gap-1 h-16">
      {data.map(d => (
        <div key={d.label} className="flex flex-col items-center gap-1 flex-1">
          <div
            style={{
              height: `${Math.abs(d.value) / max * 52}px`,
              backgroundColor: d.value >= 0 ? color : '#EF4444',
            }}
            className="w-full rounded-t min-h-[2px]"
          />
          <span className="text-[10px] text-gray-400">{d.label}</span>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function calcCAGR(start: number | undefined, end: number | undefined, years: number): number | undefined {
  if (!start || !end || start <= 0 || years <= 0) return undefined
  return (Math.pow(end / start, 1 / years) - 1) * 100
}

function pctCell(value: number | undefined, metric = 'revenueGrowth') {
  if (value === undefined || value === null) return <td className="px-3 py-2 text-center text-gray-400">-</td>
  const cls = getMetricColor(metric, value)
  return (
    <td className={`px-3 py-2 text-center font-medium ${cls}`}>
      {value > 0 ? '+' : ''}{value.toFixed(1)}%
    </td>
  )
}

function currCell(value: number | undefined) {
  if (value === undefined || value === null) return <td className="px-3 py-2 text-center text-gray-400">-</td>
  return <td className="px-3 py-2 text-center text-gray-800">{formatCurrency(value)}</td>
}

// Ownership badge colors
const ownershipColors: Record<string, string> = {
  'Founder-led': 'bg-violet-100 text-violet-800',
  'Family-owned': 'bg-amber-100 text-amber-800',
  'PE-backed': 'bg-gray-200 text-gray-900',
  'Corporate': 'bg-slate-100 text-slate-700',
  'Other': 'bg-gray-100 text-gray-700',
}

// Sector badge colors
const sectorColors: Record<string, string> = {
  'Technology - Software': 'bg-gray-200 text-gray-700',
  'Technology - Hardware & Semiconductors': 'bg-cyan-100 text-cyan-700',
  'Healthcare - Healthcare Services': 'bg-teal-100 text-teal-700',
  'Healthcare - Pharma & Biotech': 'bg-green-100 text-green-700',
  'Financials - Banking & Lending': 'bg-gray-200 text-gray-700',
  'Financials - Insurance & Pensions': 'bg-sky-100 text-sky-700',
  'Financials - Asset Management': 'bg-violet-100 text-violet-700',
  'Business Services - Professional Services': 'bg-orange-100 text-orange-700',
  'Industrial - Engineering & Manufacturing': 'bg-stone-100 text-stone-700',
  'Consumer - Retail & E-commerce': 'bg-pink-100 text-pink-700',
  'Consumer - Food & Beverage': 'bg-rose-100 text-rose-700',
  'Real Assets - Energy': 'bg-yellow-100 text-yellow-700',
  'Real Assets - Real Estate': 'bg-lime-100 text-lime-700',
  'Consumer - Education': 'bg-emerald-100 text-emerald-700',
}

const sectorBorderColors: Record<string, string> = {
  'Technology - Software': 'border-gray-500',
  'Technology - Hardware & Semiconductors': 'border-cyan-400',
  'Healthcare - Healthcare Services': 'border-teal-400',
  'Healthcare - Pharma & Biotech': 'border-green-400',
  'Financials - Banking & Lending': 'border-gray-500',
  'Financials - Insurance & Pensions': 'border-sky-400',
  'Financials - Asset Management': 'border-violet-400',
  'Business Services - Professional Services': 'border-orange-400',
  'Industrial - Engineering & Manufacturing': 'border-stone-400',
  'Consumer - Retail & E-commerce': 'border-pink-400',
  'Consumer - Food & Beverage': 'border-rose-400',
  'Real Assets - Energy': 'border-yellow-400',
  'Real Assets - Real Estate': 'border-lime-400',
  'Consumer - Education': 'border-emerald-400',
}

const stageColors: Record<string, string> = {
  'Initial Review': 'bg-gray-100 text-gray-700',
  'In Dialogue': 'bg-gray-200 text-gray-700',
  'Management Meeting': 'bg-violet-100 text-violet-700',
  'Due Diligence': 'bg-amber-100 text-amber-800',
  'Heads of Terms': 'bg-emerald-100 text-emerald-700',
  'Completion': 'bg-green-100 text-green-700',
  'Closed Lost': 'bg-red-100 text-red-700',
}

// ---------------------------------------------------------------------------
// Sector KPI config
// ---------------------------------------------------------------------------
interface KPIConfig {
  key: string
  label: string
  format: (v: number | undefined) => string
  metric?: string
}

function getSectorKPIs(sector: Sector): KPIConfig[] {
  switch (sector) {
    case 'Technology - Software':
      return [
        { key: 'arr', label: 'ARR', format: v => formatCurrency(v) },
        { key: 'ndr', label: 'NDR', format: v => formatPct(v), metric: 'ndr' },
        { key: 'gdr', label: 'GDR', format: v => formatPct(v), metric: 'gdr' },
        { key: 'ruleOf40', label: 'Rule of 40', format: v => v !== undefined ? `${v.toFixed(0)}` : '-', metric: 'ruleOf40' },
      ]
    case 'Technology - Hardware & Semiconductors':
      return [
        { key: 'revenuePerEmployee', label: 'Rev / Employee', format: v => formatCurrency(v) },
        { key: 'contractRenewalPct', label: 'Contract Renewal', format: v => formatPct(v) },
        { key: 'recurringRevenuePct', label: '% Recurring', format: v => formatPct(v) },
      ]
    case 'Healthcare - Healthcare Services':
      return [
        { key: 'revenuePerSite', label: 'Rev / Site', format: v => formatCurrency(v) },
        { key: 'occupancy', label: 'Occupancy', format: v => formatPct(v) },
        { key: 'nhsMix', label: 'NHS Mix', format: v => formatPct(v) },
        { key: 'staffCostRatio', label: 'Staff Cost Ratio', format: v => formatPct(v) },
      ]
    case 'Healthcare - Pharma & Biotech':
      return [
        { key: 'rdPct', label: 'R&D %', format: v => formatPct(v) },
        { key: 'grossMargin', label: 'Gross Margin', format: v => formatPct(v) },
      ]
    case 'Financials - Banking & Lending':
      return [
        { key: 'nim', label: 'NIM', format: v => formatPct(v), metric: 'nim' },
        { key: 'cet1', label: 'CET1', format: v => formatPct(v) },
        { key: 'costToIncome', label: 'Cost/Income', format: v => formatPct(v), metric: 'costToIncome' },
        { key: 'nplRatio', label: 'NPL Ratio', format: v => formatPct(v), metric: 'nplRatio' },
      ]
    case 'Financials - Insurance & Pensions':
      return [
        { key: 'combinedRatio', label: 'Combined Ratio', format: v => formatPct(v), metric: 'combinedRatio' },
        { key: 'lossRatio', label: 'Loss Ratio', format: v => formatPct(v), metric: 'lossRatio' },
        { key: 'solvencyRatio', label: 'Solvency Ratio', format: v => formatPct(v) },
        { key: 'gwp', label: 'GWP', format: v => formatCurrency(v) },
      ]
    case 'Financials - Asset Management':
      return [
        { key: 'aum', label: 'AUM', format: v => formatCurrency(v) },
        { key: 'aumGrowth', label: 'AUM Growth', format: v => formatPct(v), metric: 'aumGrowth' },
        { key: 'revenuePerAumBps', label: 'Rev/AUM (bps)', format: v => v !== undefined ? `${v.toFixed(0)} bps` : '-' },
        { key: 'netFlows', label: 'Net Flows', format: v => formatCurrency(v) },
      ]
    case 'Business Services - Professional Services':
      return [
        { key: 'clientRetention', label: 'Client Retention', format: v => formatPct(v) },
        { key: 'recurringRevenuePct', label: '% Recurring', format: v => formatPct(v) },
        { key: 'revenuePerEmployee', label: 'Rev / Employee', format: v => formatCurrency(v) },
      ]
    case 'Industrial - Engineering & Manufacturing':
      return [
        { key: 'capexRevenue', label: 'Capex / Rev', format: v => formatPct(v) },
        { key: 'assetTurnover', label: 'Asset Turnover', format: v => v !== undefined ? `${v.toFixed(2)}x` : '-' },
        { key: 'orderBook', label: 'Order Book', format: v => formatCurrency(v) },
      ]
    case 'Consumer - Retail & E-commerce':
      return [
        { key: 'lflGrowth', label: 'LFL Growth', format: v => formatPct(v), metric: 'lflGrowth' },
        { key: 'onlineMix', label: 'Online Mix', format: v => formatPct(v) },
        { key: 'storeCount', label: 'Store Count', format: v => v !== undefined ? `${v.toFixed(0)}` : '-' },
      ]
    case 'Consumer - Food & Beverage':
      return [
        { key: 'brandCount', label: 'Brand Count', format: v => v !== undefined ? `${v.toFixed(0)}` : '-' },
        { key: 'distributionPoints', label: 'Distribution Points', format: v => v !== undefined ? formatNumber(Math.round(v)) : '-' },
        { key: 'grossMargin', label: 'Gross Margin', format: v => formatPct(v) },
      ]
    case 'Real Assets - Energy':
      return [
        { key: 'capacityMw', label: 'Capacity (MW)', format: v => v !== undefined ? `${v.toFixed(0)} MW` : '-' },
        { key: 'utilisation', label: 'Utilisation', format: v => formatPct(v) },
        { key: 'contractBacklog', label: 'Contract Backlog', format: v => formatCurrency(v) },
      ]
    case 'Real Assets - Real Estate':
      return [
        { key: 'noi', label: 'NOI', format: v => formatCurrency(v) },
        { key: 'noiMargin', label: 'NOI Margin', format: v => formatPct(v) },
        { key: 'wault', label: 'WAULT (yrs)', format: v => v !== undefined ? `${v.toFixed(1)} yrs` : '-' },
      ]
    case 'Consumer - Education':
      return [
        { key: 'revenuePerStudent', label: 'Rev / Student', format: v => formatCurrency(v) },
        { key: 'enrolmentGrowth', label: 'Enrolment Growth', format: v => formatPct(v), metric: 'enrolmentGrowth' },
        { key: 'completionRate', label: 'Completion Rate', format: v => formatPct(v) },
        { key: 'regulatedPct', label: 'Regulated %', format: v => formatPct(v) },
      ]
    default:
      return [
        { key: 'grossMargin', label: 'Gross Margin', format: v => formatPct(v) },
      ]
  }
}

function getSectorDetailKPIs(sector: Sector): KPIConfig[] {
  switch (sector) {
    case 'Technology - Software':
      return [
        { key: 'churn', label: 'Monthly Churn', format: v => formatPct(v) },
        { key: 'cac', label: 'CAC', format: v => formatCurrency(v) },
        { key: 'ltv', label: 'LTV', format: v => formatCurrency(v) },
        { key: 'ltvCac', label: 'LTV:CAC', format: v => v !== undefined ? `${v.toFixed(1)}x` : '-' },
        { key: 'magicNumber', label: 'Magic Number', format: v => v !== undefined ? v.toFixed(2) : '-' },
        { key: 'paybackMonths', label: 'Payback (months)', format: v => v !== undefined ? `${v.toFixed(0)}m` : '-' },
        { key: 'recurringRevenuePct', label: '% Recurring', format: v => formatPct(v) },
        { key: 'arrGrowth', label: 'ARR Growth', format: v => formatPct(v) },
      ]
    case 'Financials - Banking & Lending':
      return [
        { key: 'roe', label: 'RoE', format: v => formatPct(v) },
        { key: 'nim', label: 'NIM', format: v => formatPct(v) },
        { key: 'cet1', label: 'CET1 Ratio', format: v => formatPct(v) },
        { key: 'costToIncome', label: 'Cost/Income', format: v => formatPct(v) },
        { key: 'nplRatio', label: 'NPL Ratio', format: v => formatPct(v) },
      ]
    default:
      return getSectorKPIs(sector)
  }
}

// ---------------------------------------------------------------------------
// Generate plausible shareholders
// ---------------------------------------------------------------------------
function generateShareholders(company: Company) {
  const seed = parseInt(company.id.replace('c', '')) || 1
  const r = (() => {
    let s = seed * 999983
    return () => {
      s = (s * 1664525 + 1013904223) & 0xffffffff
      return (s >>> 0) / 0xffffffff
    }
  })()

  const names = ['James Harrison', 'Sarah Clarke', 'Michael Patel', 'Emma Thompson', 'David Williams', 'Laura Davies', 'Robert Evans', 'Helen Wilson']
  const getName = () => names[Math.floor(r() * names.length)]

  if (company.ownership === 'PE-backed') {
    const mgmt1 = Math.round(r() * 10 + 8)
    const mgmt2 = Math.round(r() * 8 + 5)
    const other = Math.round(r() * 5 + 3)
    const pe = 100 - mgmt1 - mgmt2 - other
    return [
      { name: `${company.name.split(' ')[0]} Capital Partners`, pct: pe, type: 'PE Fund' },
      { name: getName(), pct: mgmt1, type: 'Management' },
      { name: getName(), pct: mgmt2, type: 'Management' },
      { name: 'Other investors', pct: other, type: 'Other' },
    ]
  } else if (company.ownership === 'Founder-led') {
    const f1 = Math.round(r() * 20 + 40)
    const f2 = Math.round(r() * 15 + 10)
    const emp = Math.round(r() * 8 + 3)
    const other = 100 - f1 - f2 - emp
    return [
      { name: getName(), pct: f1, type: 'Founder' },
      { name: getName(), pct: f2, type: 'Founder' },
      { name: 'Employee option pool', pct: emp, type: 'Management' },
      { name: 'Other', pct: Math.max(other, 0), type: 'Other' },
    ]
  } else if (company.ownership === 'Family-owned') {
    const surname = company.name.split(' ')[0]
    const f1 = Math.round(r() * 20 + 50)
    const f2 = Math.round(r() * 15 + 10)
    const other = 100 - f1 - f2
    return [
      { name: `${surname} Family Trust`, pct: f1, type: 'Family' },
      { name: getName(), pct: f2, type: 'Family' },
      { name: 'Other', pct: Math.max(other, 0), type: 'Other' },
    ]
  } else {
    return [
      { name: `${company.name.split(' ')[0]} Group plc`, pct: 100, type: 'Corporate' },
    ]
  }
}

// Generate directors
function generateDirectors(company: Company) {
  const seed = parseInt(company.id.replace('c', '')) || 1
  const r = (() => {
    let s = seed * 123457
    return () => {
      s = (s * 1664525 + 1013904223) & 0xffffffff
      return (s >>> 0) / 0xffffffff
    }
  })()

  const firstNames = ['James', 'Sarah', 'Michael', 'Emma', 'David', 'Laura', 'Robert', 'Helen', 'Andrew', 'Rachel']
  const surnames = ['Harrison', 'Clarke', 'Patel', 'Thompson', 'Williams', 'Davies', 'Evans', 'Wilson', 'Taylor', 'Brown']
  const getName = () => `${firstNames[Math.floor(r() * firstNames.length)]} ${surnames[Math.floor(r() * surnames.length)]}`

  const base = [
    { name: getName(), title: 'Chief Executive Officer', appointed: '2018-03-15', status: 'Active' as const },
    { name: getName(), title: 'Chief Financial Officer', appointed: '2019-07-22', status: 'Active' as const },
    { name: getName(), title: 'Non-Executive Director', appointed: '2020-01-10', status: 'Active' as const },
    { name: getName(), title: 'Non-Executive Director', appointed: '2021-06-01', status: 'Active' as const },
    { name: getName(), title: 'Chairman', appointed: '2017-11-30', status: 'Active' as const },
  ]
  if (r() > 0.5) {
    base.push({ name: getName(), title: 'Chief Operating Officer', appointed: '2022-04-01', status: 'Active' as const })
  }
  return base
}

// Generate recent filings
function generateFilings(company: Company) {
  const chNo = company.companiesHouseNumber
  return [
    { type: 'Confirmation statement', date: '2024-11-15', link: `https://find-and-update.company-information.service.gov.uk/company/${chNo}/filing-history` },
    { type: 'Annual accounts', date: '2024-09-30', link: `https://find-and-update.company-information.service.gov.uk/company/${chNo}/filing-history` },
    { type: 'Director appointment', date: '2024-06-12', link: `https://find-and-update.company-information.service.gov.uk/company/${chNo}/filing-history` },
    { type: 'Confirmation statement', date: '2023-11-10', link: `https://find-and-update.company-information.service.gov.uk/company/${chNo}/filing-history` },
    { type: 'Annual accounts', date: '2023-09-28', link: `https://find-and-update.company-information.service.gov.uk/company/${chNo}/filing-history` },
  ]
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export default function CompanyDetailPage() {
  const { companyId } = useParams<{ companyId: string }>()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'overview' | 'financials' | 'ownership' | 'activity' | 'similar'>('overview')
  const [watchlisted, setWatchlisted] = useState(false)
  const [activityFilter, setActivityFilter] = useState<'all' | 'note' | 'email' | 'meeting' | 'stage_change'>('all')
  const [noteText, setNoteText] = useState('')
  const [localActivities, setLocalActivities] = useState<DealActivity[]>([])

  const company = getCompanyById(companyId ?? '')
  const deal = companyId ? getDealByCompanyId(companyId) : undefined

  if (!company) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-700 mb-2">Company not found</h2>
          <p className="text-gray-500 mb-6">The company you're looking for doesn't exist.</p>
          <button
            onClick={() => navigate('/discover')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-black transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Discover
          </button>
        </div>
      </div>
    )
  }

  // Financials - newest first from data
  const financials = company.financials ?? []
  const fin = financials[0] // latest year
  const fin1 = financials[1]
  const fin3 = financials[3]
  const fin4 = financials[4]

  // Sorted years ascending for tables
  const sortedFin = [...financials].sort((a, b) => a.year - b.year)

  // YoY changes
  const revYoY = fin && fin1 ? ((fin.revenue - fin1.revenue) / fin1.revenue) * 100 : undefined
  const ebitdaYoY = fin && fin1 ? ((fin.ebitda - fin1.ebitda) / Math.abs(fin1.ebitda)) * 100 : undefined
  const fcfYoY = fin && fin1 ? ((fin.fcf - fin1.fcf) / Math.abs(fin1.fcf || 1)) * 100 : undefined

  // 3yr/5yr CAGR for revenue
  const cagr3 = calcCAGR(fin3?.revenue, fin?.revenue, 3)
  const cagr5 = calcCAGR(fin4?.revenue, fin?.revenue, 5)

  // EBITDA CAGR
  const ebitdaCagr3 = calcCAGR(fin3?.ebitda, fin?.ebitda, 3)
  const ebitdaCagr5 = calcCAGR(fin4?.ebitda, fin?.ebitda, 5)

  // Sector KPIs
  const kpis = getSectorKPIs(company.sector)
  const detailKPIs = getSectorDetailKPIs(company.sector)
  const borderColor = sectorBorderColors[company.sector] || 'border-gray-400'

  // Similar companies (same sector, exclude self)
  const similar = companies
    .filter(c => c.sector === company.sector && c.id !== company.id)
    .slice(0, 15)

  // Deal activities merged with local additions
  const allActivities: DealActivity[] = [
    ...localActivities,
    ...(deal?.activities ?? []),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  const filteredActivities = activityFilter === 'all'
    ? allActivities
    : allActivities.filter(a => a.type === activityFilter)

  function handleAddNote() {
    if (!noteText.trim()) return
    const newActivity: DealActivity = {
      id: `local-${Date.now()}`,
      date: new Date().toISOString(),
      type: 'note',
      description: noteText.trim(),
      userId: 'tm1',
    }
    setLocalActivities(prev => [newActivity, ...prev])
    setNoteText('')
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'financials', label: 'Financials' },
    { id: 'ownership', label: 'Ownership & Structure' },
    { id: 'activity', label: 'Activity' },
    { id: 'similar', label: 'Similar Companies' },
  ] as const

  const activityIcon = (type: string) => {
    switch (type) {
      case 'note': return <MessageSquare className="w-4 h-4 text-gray-700" />
      case 'email': return <Mail className="w-4 h-4 text-gray-700" />
      case 'meeting': return <Users className="w-4 h-4 text-violet-500" />
      case 'call': return <MessageSquare className="w-4 h-4 text-teal-500" />
      case 'stage_change': return <TrendingUp className="w-4 h-4 text-amber-500" />
      default: return <FileText className="w-4 h-4 text-gray-400" />
    }
  }

  // Chart data
  const revChartData = sortedFin.slice(-5).map(f => ({ label: String(f.year), value: f.revenue }))
  const ebitdaChartData = sortedFin.slice(-5).map(f => ({ label: String(f.year), value: f.ebitda }))

  // Stat card helper
  function StatCard({
    label,
    value,
    yoy,
    metric,
    subLabel,
  }: {
    label: string
    value: string
    yoy?: number
    metric?: string
    subLabel?: string
  }) {
    const yoyColor = yoy === undefined ? '' : yoy >= 0 ? 'text-emerald-600' : 'text-red-600'
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">{label}</p>
        <p className="text-2xl font-bold text-gray-900 leading-tight">{value}</p>
        {yoy !== undefined && (
          <p className={`text-xs mt-1 font-medium ${yoyColor}`}>
            {yoy >= 0 ? '+' : ''}{yoy.toFixed(1)}% YoY
          </p>
        )}
        {subLabel && <p className="text-xs text-gray-400 mt-1">{subLabel}</p>}
      </div>
    )
  }

  // Sector KPI card
  function KPICard({ kpi }: { kpi: KPIConfig }) {
    const raw = (company!.sectorKPIs as Record<string, number | undefined>)[kpi.key]
    const colorClass = kpi.metric ? getMetricColor(kpi.metric, raw) : 'text-gray-900'
    return (
      <div className={`bg-white border-l-4 ${borderColor} border border-gray-200 rounded-xl p-4 shadow-sm`}>
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">{kpi.label}</p>
        <p className={`text-2xl font-bold ${colorClass}`}>{kpi.format(raw)}</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ------------------------------------------------------------------ */}
      {/* Header */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          {/* Back button */}
          <button
            onClick={() => navigate('/discover')}
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Discover
          </button>

          {/* Company name row */}
          <div className="flex flex-wrap items-start gap-4 justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-gray-900 leading-tight">{company.name}</h1>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${sectorColors[company.sector] || 'bg-gray-100 text-gray-700'}`}>
                  {company.sector}
                </span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${ownershipColors[company.ownership] || 'bg-gray-100 text-gray-700'}`}>
                  {company.ownership}
                </span>
              </div>

              {/* Meta row */}
              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {company.location}, {company.region}
                </span>
                {company.website && (
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-gray-900 hover:text-black transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Website
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <a
                  href={`https://find-and-update.company-information.service.gov.uk/company/${company.companiesHouseNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-gray-900 hover:text-black transition-colors"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Companies House
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setWatchlisted(w => !w)}
                className={`p-2 rounded-lg border transition-colors ${watchlisted ? 'border-amber-300 bg-amber-50 text-amber-500' : 'border-gray-200 bg-white text-gray-400 hover:text-amber-500 hover:border-amber-200'}`}
                title="Bookmark"
              >
                <Star className={`w-5 h-5 ${watchlisted ? 'fill-current' : ''}`} />
              </button>

              {deal ? (
                <button
                  onClick={() => navigate(`/pipeline`)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${stageColors[deal.stage] || 'bg-gray-100 text-gray-700'} border-transparent`}
                >
                  <Eye className="w-4 h-4" />
                  View in pipeline
                  <ChevronRight className="w-4 h-4" />
                  <span className="font-semibold">{deal.stage}</span>
                </button>
              ) : (
                <button
                  onClick={() => navigate('/pipeline')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-black transition-colors shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  Add to pipeline
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Tabs - sticky */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex gap-0 border-b border-gray-200 -mb-px">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-gray-900 text-gray-900'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Tab content */}
      {/* ------------------------------------------------------------------ */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* ================================================================ */}
        {/* TAB 1: OVERVIEW */}
        {/* ================================================================ */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* Stat cards row 1 */}
            <div>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Key Metrics (Latest Year)</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                <StatCard label="Revenue" value={formatCurrency(fin?.revenue)} yoy={revYoY} />
                <StatCard label="EBITDA" value={formatCurrency(fin?.ebitda)} yoy={ebitdaYoY} />
                <StatCard label="EBITDA Margin" value={formatPct(fin?.ebitdaMargin)} />
                <StatCard label="FCF" value={formatCurrency(fin?.fcf)} yoy={fcfYoY} />
                <StatCard label="Cash Conversion" value={formatPct(fin?.cashConversion)} subLabel="FCF / EBITDA" />
                <StatCard label="Employees" value={formatNumber(company.employees)} />
                <StatCard label="Year Founded" value={String(company.yearFounded)} />
              </div>
            </div>

            {/* Stat cards row 2 - sector KPIs */}
            {kpis.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Sector KPIs</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {kpis.map(kpi => (
                    <KPICard key={kpi.key} kpi={kpi} />
                  ))}
                </div>
              </div>
            )}

            {/* Mini charts */}
            {revChartData.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">5-Year Performance</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Revenue (£000s)</p>
                    <MiniBarChart data={revChartData} color="#3B82F6" />
                    <div className="flex justify-between mt-2">
                      <span className="text-xs text-gray-400">5yr CAGR: <span className={cagr5 !== undefined ? (cagr5 >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium') : 'text-gray-400'}>{cagr5 !== undefined ? `${cagr5 >= 0 ? '+' : ''}${cagr5.toFixed(1)}%` : '-'}</span></span>
                      <span className="text-xs text-gray-400">3yr CAGR: <span className={cagr3 !== undefined ? (cagr3 >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium') : 'text-gray-400'}>{cagr3 !== undefined ? `${cagr3 >= 0 ? '+' : ''}${cagr3.toFixed(1)}%` : '-'}</span></span>
                    </div>
                  </div>
                  <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">EBITDA (£000s)</p>
                    <MiniBarChart data={ebitdaChartData} color="#10B981" />
                    <div className="flex justify-between mt-2">
                      <span className="text-xs text-gray-400">5yr CAGR: <span className={ebitdaCagr5 !== undefined ? (ebitdaCagr5 >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium') : 'text-gray-400'}>{ebitdaCagr5 !== undefined ? `${ebitdaCagr5 >= 0 ? '+' : ''}${ebitdaCagr5.toFixed(1)}%` : '-'}</span></span>
                      <span className="text-xs text-gray-400">3yr CAGR: <span className={ebitdaCagr3 !== undefined ? (ebitdaCagr3 >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium') : 'text-gray-400'}>{ebitdaCagr3 !== undefined ? `${ebitdaCagr3 >= 0 ? '+' : ''}${ebitdaCagr3.toFixed(1)}%` : '-'}</span></span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Description */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">About</h2>
              <p className="text-gray-700 leading-relaxed">{company.description}</p>
            </div>

            {/* Key contacts */}
            {company.keyContacts?.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Key Contacts</h2>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Name</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Title</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">LinkedIn</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Network</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {company.keyContacts.map(contact => {
                      const strengthColors: Record<string, string> = {
                        'Cold': 'bg-gray-100 text-gray-600',
                        'Warm': 'bg-amber-100 text-amber-700',
                        'Active': 'bg-gray-200 text-gray-700',
                        'Close': 'bg-emerald-100 text-emerald-700',
                      }
                      return (
                        <tr key={contact.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-3 font-medium text-gray-900">
                            {contact.inNetwork && contact.personId ? (
                              <Link to={`/network/${contact.personId}`} className="text-gray-900 hover:text-black hover:underline">
                                {contact.name}
                              </Link>
                            ) : (
                              contact.name
                            )}
                          </td>
                          <td className="px-6 py-3 text-gray-600">{contact.title}</td>
                          <td className="px-6 py-3">
                            {contact.linkedin ? (
                              <a
                                href={contact.linkedin}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-gray-900 hover:text-black transition-colors"
                              >
                                <Linkedin className="w-4 h-4" />
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="text-gray-300">-</span>
                            )}
                          </td>
                          <td className="px-6 py-3">
                            {contact.inNetwork ? (
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${strengthColors[contact.relationshipStrength ?? 'Cold'] ?? 'bg-gray-100 text-gray-600'}`}>
                                {contact.relationshipStrength ?? 'In network'}
                              </span>
                            ) : (
                              <button className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors">
                                <UserPlus className="w-3.5 h-3.5" />
                                Add to network
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 2: FINANCIALS */}
        {/* ================================================================ */}
        {activeTab === 'financials' && (
          <div className="space-y-8">
            {/* 5-year financials table */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h2 className="text-base font-semibold text-gray-800">5-Year Financial Summary</h2>
                <p className="text-xs text-gray-400 mt-0.5">Figures in £000s unless stated</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-40">Metric</th>
                      {sortedFin.map(f => (
                        <th key={f.year} className="px-3 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">{f.year}</th>
                      ))}
                      <th className="px-3 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide bg-gray-100">3yr CAGR</th>
                      <th className="px-3 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide bg-gray-100">5yr CAGR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {/* Revenue */}
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-700">Revenue</td>
                      {sortedFin.map(f => currCell(f.revenue))}
                      {pctCell(cagr3, 'revenueGrowth')}
                      {pctCell(cagr5, 'revenueGrowth')}
                    </tr>
                    {/* Revenue growth */}
                    <tr className="hover:bg-gray-50 bg-gray-50/50">
                      <td className="px-4 py-2.5 font-medium text-gray-500 text-xs pl-6">↳ Growth %</td>
                      {sortedFin.map(f => pctCell(f.revenueGrowth, 'revenueGrowth'))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* CoS */}
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-700">CoS</td>
                      {sortedFin.map(f => currCell(f.cogs))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* Gross profit */}
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-700">Gross Profit</td>
                      {sortedFin.map(f => currCell(f.grossProfit))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* GP margin */}
                    <tr className="hover:bg-gray-50 bg-gray-50/50">
                      <td className="px-4 py-2.5 font-medium text-gray-500 text-xs pl-6">↳ GP Margin %</td>
                      {sortedFin.map(f => pctCell(f.grossMargin))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* EBITDA */}
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-700">EBITDA</td>
                      {sortedFin.map(f => currCell(f.ebitda))}
                      {pctCell(ebitdaCagr3, 'ebitdaGrowth')}
                      {pctCell(ebitdaCagr5, 'ebitdaGrowth')}
                    </tr>
                    {/* EBITDA margin */}
                    <tr className="hover:bg-gray-50 bg-gray-50/50">
                      <td className="px-4 py-2.5 font-medium text-gray-500 text-xs pl-6">↳ EBITDA Margin %</td>
                      {sortedFin.map(f => pctCell(f.ebitdaMargin))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* EBITDA growth */}
                    <tr className="hover:bg-gray-50 bg-gray-50/50">
                      <td className="px-4 py-2.5 font-medium text-gray-500 text-xs pl-6">↳ EBITDA Growth %</td>
                      {sortedFin.map(f => pctCell(f.ebitdaGrowth, 'ebitdaGrowth'))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* Net profit */}
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-700">Net Profit</td>
                      {sortedFin.map(f => currCell(f.netProfit))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* FCF */}
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-700">FCF</td>
                      {sortedFin.map(f => {
                        const cls = getMetricColor('fcf', f.fcf)
                        return (
                          <td key={f.year} className={`px-3 py-2.5 text-center font-medium ${cls}`}>
                            {formatCurrency(f.fcf)}
                          </td>
                        )
                      })}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* Cash conversion */}
                    <tr className="hover:bg-gray-50 bg-gray-50/50">
                      <td className="px-4 py-2.5 font-medium text-gray-500 text-xs pl-6">↳ Cash Conversion %</td>
                      {sortedFin.map(f => {
                        const cls = getMetricColor('cashConversion', f.cashConversion)
                        return (
                          <td key={f.year} className={`px-3 py-2.5 text-center font-medium ${cls}`}>
                            {formatPct(f.cashConversion)}
                          </td>
                        )
                      })}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* Total assets */}
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-700">Total Assets</td>
                      {sortedFin.map(f => currCell(f.totalAssets))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* Total liabilities */}
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-700">Total Liabilities</td>
                      {sortedFin.map(f => currCell(f.totalLiabilities))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                    {/* Net assets */}
                    <tr className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-700">Net Assets</td>
                      {sortedFin.map(f => currCell(f.netAssets))}
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                      <td className="px-3 py-2.5 text-center text-gray-300">-</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sector KPI history table */}
            {company.sectorKPIHistory && company.sectorKPIHistory.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                  <h2 className="text-base font-semibold text-gray-800">Sector KPI History</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">KPI</th>
                        {company.sectorKPIHistory.map(h => (
                          <th key={h.year} className="px-3 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">{h.year}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {kpis.map(kpi => (
                        <tr key={kpi.key} className="hover:bg-gray-50">
                          <td className="px-4 py-2.5 font-medium text-gray-700">{kpi.label}</td>
                          {company.sectorKPIHistory!.map(h => {
                            const v = (h as unknown as Record<string, number | undefined>)[kpi.key]
                            const cls = kpi.metric ? getMetricColor(kpi.metric, v) : 'text-gray-800'
                            return (
                              <td key={h.year} className={`px-3 py-2.5 text-center font-medium ${cls}`}>
                                {kpi.format(v)}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Sector detail KPIs */}
            {detailKPIs.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                  <h2 className="text-base font-semibold text-gray-800">Detailed Sector Metrics</h2>
                </div>
                <div className="p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {detailKPIs.map(kpi => {
                    const raw = (company.sectorKPIs as Record<string, number | undefined>)[kpi.key]
                    const colorClass = kpi.metric ? getMetricColor(kpi.metric, raw) : 'text-gray-900'
                    return (
                      <div key={kpi.key} className={`border-l-4 ${borderColor} bg-gray-50 rounded-lg p-4`}>
                        <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">{kpi.label}</p>
                        <p className={`text-xl font-bold ${colorClass}`}>{kpi.format(raw)}</p>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 3: OWNERSHIP & STRUCTURE */}
        {/* ================================================================ */}
        {activeTab === 'ownership' && (
          <div className="space-y-8">
            {/* Shareholders */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h2 className="text-base font-semibold text-gray-800">Shareholders</h2>
                <p className="text-xs text-gray-400 mt-0.5">Indicative based on ownership type - confirm via Companies House</p>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Name</th>
                    <th className="px-6 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">Stake</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {generateShareholders(company).map((sh, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-6 py-3 font-medium text-gray-900">{sh.name}</td>
                      <td className="px-6 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="flex-1 max-w-24 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="h-full bg-gray-700 rounded-full"
                              style={{ width: `${sh.pct}%` }}
                            />
                          </div>
                          <span className="font-semibold text-gray-800 w-10 text-right">{sh.pct}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          sh.type === 'PE Fund' ? 'bg-gray-200 text-gray-700' :
                          sh.type === 'Founder' ? 'bg-violet-100 text-violet-700' :
                          sh.type === 'Family' ? 'bg-amber-100 text-amber-700' :
                          sh.type === 'Management' ? 'bg-teal-100 text-teal-700' :
                          sh.type === 'Corporate' ? 'bg-slate-100 text-slate-700' :
                          'bg-gray-100 text-gray-600'
                        }`}>
                          {sh.type}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Directors */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h2 className="text-base font-semibold text-gray-800">Directors</h2>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Title</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Appointed</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {generateDirectors(company).map((dir, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-6 py-3 font-medium text-gray-900">{dir.name}</td>
                      <td className="px-6 py-3 text-gray-600">{dir.title}</td>
                      <td className="px-6 py-3 text-gray-500">{formatDate(dir.appointed)}</td>
                      <td className="px-6 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          dir.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {dir.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Recent filings */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h2 className="text-base font-semibold text-gray-800">Recent Filings</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Companies House No: <a
                    href={`https://find-and-update.company-information.service.gov.uk/company/${company.companiesHouseNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-900 hover:underline"
                  >
                    {company.companiesHouseNumber}
                  </a>
                </p>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {generateFilings(company).map((filing, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-6 py-3 text-gray-800">{filing.type}</td>
                      <td className="px-6 py-3 text-gray-500">{formatDate(filing.date)}</td>
                      <td className="px-6 py-3">
                        <a
                          href={filing.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-gray-900 hover:text-black text-xs transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          View filing
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 4: ACTIVITY */}
        {/* ================================================================ */}
        {activeTab === 'activity' && (
          <div>
            {deal ? (
              <div className="space-y-6">
                {/* Add note form */}
                <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5">
                  <h2 className="text-sm font-semibold text-gray-700 mb-3">Add Note</h2>
                  <textarea
                    value={noteText}
                    onChange={e => setNoteText(e.target.value)}
                    placeholder="Add a note about this company..."
                    className="w-full text-sm text-gray-800 placeholder-gray-400 border border-gray-200 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent resize-none"
                    rows={3}
                  />
                  <div className="flex justify-end mt-3">
                    <button
                      onClick={handleAddNote}
                      disabled={!noteText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-black disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Add note
                    </button>
                  </div>
                </div>

                {/* Filter tabs */}
                <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl p-1 shadow-sm w-fit">
                  {(['all', 'note', 'email', 'meeting', 'stage_change'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setActivityFilter(f)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors ${
                        activityFilter === f
                          ? 'bg-gray-900 text-white'
                          : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {f === 'stage_change' ? 'Stage changes' : f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1) + 's'}
                    </button>
                  ))}
                </div>

                {/* Activity feed */}
                <div className="space-y-3">
                  {filteredActivities.length === 0 ? (
                    <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
                      <Filter className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500 text-sm">No activities match this filter.</p>
                    </div>
                  ) : (
                    filteredActivities.map(activity => (
                      <div key={activity.id} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex gap-3">
                        <div className="flex-shrink-0 mt-0.5">
                          <div className="w-8 h-8 bg-gray-50 border border-gray-200 rounded-full flex items-center justify-center">
                            {activityIcon(activity.type)}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide capitalize">
                              {activity.type === 'stage_change' ? 'Stage Change' : activity.type}
                            </span>
                            <div className="flex items-center gap-1 text-xs text-gray-400 flex-shrink-0">
                              <Calendar className="w-3 h-3" />
                              {formatDate(activity.date)}
                            </div>
                          </div>
                          <p className="text-sm text-gray-700 leading-relaxed">{activity.description}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              /* No deal - empty state */
              <div className="flex items-center justify-center py-20">
                <div className="text-center max-w-sm">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <TrendingUp className="w-8 h-8 text-gray-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">Track activity for this company</h3>
                  <p className="text-gray-500 text-sm mb-6 leading-relaxed">
                    Add this company to your pipeline to start logging notes, emails, meetings, and track deal progression.
                  </p>
                  <button
                    onClick={() => navigate('/pipeline')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-black transition-colors shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Add to pipeline
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 5: SIMILAR COMPANIES */}
        {/* ================================================================ */}
        {activeTab === 'similar' && (
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-800">Similar Companies</h2>
              <p className="text-xs text-gray-400 mt-0.5">{company.sector} - sorted by revenue</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Company</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Location</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">Revenue</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">EBITDA</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">Margin</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">Rev Growth</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Ownership</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Pipeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {similar
                    .sort((a, b) => (b.financials?.[0]?.revenue ?? 0) - (a.financials?.[0]?.revenue ?? 0))
                    .map(c => {
                      const cf = c.financials?.[0]
                      const revGrowth = cf?.revenueGrowth
                      return (
                        <tr
                          key={c.id}
                          className="hover:bg-gray-50 cursor-pointer transition-colors"
                          onClick={() => navigate(`/companies/${c.id}`)}
                        >
                          <td className="px-4 py-3">
                            <span className="font-medium text-gray-900 hover:text-black">{c.name}</span>
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs">{c.location}</td>
                          <td className="px-4 py-3 text-right text-gray-800">{formatCurrency(cf?.revenue)}</td>
                          <td className="px-4 py-3 text-right text-gray-800">{formatCurrency(cf?.ebitda)}</td>
                          <td className={`px-4 py-3 text-right font-medium ${getMetricColor('ebitdaMargin', cf?.ebitdaMargin)}`}>
                            {formatPct(cf?.ebitdaMargin)}
                          </td>
                          <td className={`px-4 py-3 text-right font-medium ${getMetricColor('revenueGrowth', revGrowth)}`}>
                            {revGrowth !== undefined ? `${revGrowth >= 0 ? '+' : ''}${revGrowth.toFixed(1)}%` : '-'}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ownershipColors[c.ownership] ?? 'bg-gray-100 text-gray-600'}`}>
                              {c.ownership}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {c.pipelineStatus ? (
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${stageColors[c.pipelineStatus] ?? 'bg-gray-100 text-gray-700'}`}>
                                {c.pipelineStatus}
                              </span>
                            ) : (
                              <span className="text-gray-300 text-xs">-</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}

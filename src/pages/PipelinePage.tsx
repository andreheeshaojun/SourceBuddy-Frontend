import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutGrid, List, Plus, X, ChevronDown, Search, GripVertical,
} from 'lucide-react'
import {
  companies, deals as initialDeals, teamMembers, pipelineStageConfigs, getCompanyById,
} from '../data/mockData'
import { formatCurrency, formatDate, daysSince } from '../utils/formatting'
import type { Deal, PipelineStage, Company } from '../types/index'

// ─── helpers ────────────────────────────────────────────────────────────────

const ACTIVE_STAGES = pipelineStageConfigs.filter(s => s.name !== 'Closed Lost').sort((a, b) => a.order - b.order)

function priorityDot(priority: 'Low' | 'Medium' | 'High') {
  const map = { Low: 'bg-gray-400', Medium: 'bg-amber-400', High: 'bg-red-500' }
  return map[priority]
}

function urgencyColor(days: number, amber: number, red: number) {
  if (days >= red) return 'bg-red-400'
  if (days >= amber) return 'bg-amber-400'
  return 'bg-green-400'
}

function urgencyText(days: number, amber: number, red: number) {
  if (days >= red) return 'text-red-600'
  if (days >= amber) return 'text-amber-600'
  return 'text-green-600'
}

// ─── types ───────────────────────────────────────────────────────────────────

interface Filters {
  assignedTo: string[]
  sectors: string[]
  revenueMin: string
  revenueMax: string
}

type SortKey = 'newest' | 'oldest' | 'revenue_desc'

// ─── sub-components ──────────────────────────────────────────────────────────

function Avatar({ initials, color, size = 6 }: { initials: string; color: string; size?: number }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full text-white font-medium text-xs w-${size} h-${size} flex-shrink-0`}
      style={{ backgroundColor: color, width: `${size * 4}px`, height: `${size * 4}px`, fontSize: '11px' }}
    >
      {initials}
    </span>
  )
}

function DealCard({ deal, stageConfig, onClick, onDragStart }: {
  deal: Deal
  stageConfig: typeof ACTIVE_STAGES[0]
  onClick: () => void
  onDragStart: (e: React.DragEvent) => void
}) {
  const company = getCompanyById(deal.companyId)
  if (!company) return null
  const latest = company.financials[0]
  const days = daysSince(deal.stageChangedAt)
  const assigned = teamMembers.filter(tm => deal.assignedTo.includes(tm.id))

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm hover:shadow-md cursor-pointer mb-2 select-none"
    >
      <div className="flex items-start justify-between mb-1">
        <span className="font-semibold text-gray-900 text-sm leading-tight flex-1 mr-2">{company.name}</span>
        <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 mt-0.5 ${priorityDot(deal.priority)}`} />
      </div>
      <div className="flex items-center gap-1 mb-1.5 flex-wrap">
        <span className="text-xs bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-medium truncate max-w-[120px]">
          {company.sector.split(' - ')[0]}
        </span>
        <span className="text-xs text-gray-500">Rev: {formatCurrency(latest?.revenue)}</span>
      </div>
      <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
        <span>EBITDA: {formatCurrency(latest?.ebitda)}</span>
        <div className="flex -space-x-1">
          {assigned.slice(0, 3).map(tm => (
            <Avatar key={tm.id} initials={tm.avatarInitials} color={tm.avatarColor} size={5} />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className={`text-xs font-medium ${urgencyText(days, stageConfig.amberDays, stageConfig.redDays)}`}>
          {days}d in stage
        </span>
        {deal.estimatedEV && (
          <span className="text-xs text-gray-600 font-medium">EV £{deal.estimatedEV}M</span>
        )}
      </div>
      <div className={`mt-2 h-1 rounded-full ${urgencyColor(days, stageConfig.amberDays, stageConfig.redDays)}`} />
    </div>
  )
}

// ─── Add to Pipeline Modal ────────────────────────────────────────────────────

function AddToPipelineModal({
  initialStage,
  onClose,
  onAdd,
}: {
  initialStage: PipelineStage
  onClose: () => void
  onAdd: (deal: Deal) => void
}) {
  const [search, setSearch] = useState('')
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null)
  const [stage, setStage] = useState<PipelineStage>(initialStage)
  const [assigned, setAssigned] = useState<string[]>([])
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High'>('Medium')
  const [estimatedEV, setEstimatedEV] = useState('')

  const notInPipeline = companies.filter(c => !c.pipelineStatus)
  const filtered = search.length > 1
    ? notInPipeline.filter(c => c.name.toLowerCase().includes(search.toLowerCase())).slice(0, 8)
    : []

  const toggleAssign = (id: string) =>
    setAssigned(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const handleSubmit = () => {
    if (!selectedCompany) return
    const now = new Date().toISOString().split('T')[0]
    const newDeal: Deal = {
      id: `deal-new-${Date.now()}`,
      companyId: selectedCompany.id,
      stage,
      assignedTo: assigned,
      priority,
      estimatedEV: estimatedEV ? parseFloat(estimatedEV) : undefined,
      createdAt: now,
      updatedAt: now,
      stageChangedAt: now,
      activities: [],
      tasks: [],
      documents: [],
      linkedPeople: [],
    }
    onAdd(newDeal)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-gray-900">Add to Pipeline</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>

        {/* Company search */}
        <div className="mb-3 relative">
          <label className="block text-xs font-medium text-gray-700 mb-1">Company</label>
          {selectedCompany ? (
            <div className="flex items-center justify-between bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2">
              <span className="text-sm font-medium text-indigo-800">{selectedCompany.name}</span>
              <button onClick={() => setSelectedCompany(null)} className="text-indigo-400 hover:text-indigo-600"><X size={14} /></button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  placeholder="Search companies..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              {filtered.length > 0 && (
                <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {filtered.map(c => (
                    <button
                      key={c.id}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 flex items-center justify-between"
                      onClick={() => { setSelectedCompany(c); setSearch('') }}
                    >
                      <span className="font-medium text-gray-900">{c.name}</span>
                      <span className="text-xs text-gray-400">{c.sector.split(' - ')[0]}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Stage */}
        <div className="mb-3">
          <label className="block text-xs font-medium text-gray-700 mb-1">Stage</label>
          <select
            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300"
            value={stage}
            onChange={e => setStage(e.target.value as PipelineStage)}
          >
            {ACTIVE_STAGES.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
        </div>

        {/* Priority */}
        <div className="mb-3">
          <label className="block text-xs font-medium text-gray-700 mb-1">Priority</label>
          <div className="flex gap-2">
            {(['Low', 'Medium', 'High'] as const).map(p => (
              <button
                key={p}
                onClick={() => setPriority(p)}
                className={`flex-1 text-sm py-1.5 rounded-lg border font-medium transition-colors ${priority === p ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'}`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Estimated EV */}
        <div className="mb-3">
          <label className="block text-xs font-medium text-gray-700 mb-1">Estimated EV (£M)</label>
          <input
            type="number"
            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300"
            placeholder="e.g. 45"
            value={estimatedEV}
            onChange={e => setEstimatedEV(e.target.value)}
          />
        </div>

        {/* Assign to */}
        <div className="mb-5">
          <label className="block text-xs font-medium text-gray-700 mb-1">Assign to</label>
          <div className="flex flex-wrap gap-1.5">
            {teamMembers.map(tm => (
              <button
                key={tm.id}
                onClick={() => toggleAssign(tm.id)}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs border transition-colors ${assigned.includes(tm.id) ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'}`}
              >
                <Avatar initials={tm.avatarInitials} color={assigned.includes(tm.id) ? '#fff' : tm.avatarColor} size={4} />
                {tm.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 py-2 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">Cancel</button>
          <button
            onClick={handleSubmit}
            disabled={!selectedCompany}
            className="flex-1 py-2 text-sm bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Add to Pipeline
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function PipelinePage() {
  const navigate = useNavigate()
  const [deals, setDeals] = useState<Deal[]>(initialDeals)
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban')
  const [showClosedLost, setShowClosedLost] = useState(false)
  const [filters, setFilters] = useState<Filters>({ assignedTo: [], sectors: [], revenueMin: '', revenueMax: '' })
  const [sortKey, setSortKey] = useState<SortKey>('newest')
  const [addModal, setAddModal] = useState<PipelineStage | null>(null)
  const [showAssignedDropdown, setShowAssignedDropdown] = useState(false)
  const [showSectorDropdown, setShowSectorDropdown] = useState(false)
  const dragDealId = useRef<string | null>(null)

  const activeDeals = deals.filter(d => d.stage !== 'Closed Lost')
  const totalEV = activeDeals.reduce((s, d) => s + (d.estimatedEV ?? 0), 0)

  // Filter logic
  const applyFilters = (d: Deal): boolean => {
    if (filters.assignedTo.length > 0 && !filters.assignedTo.some(id => d.assignedTo.includes(id))) return false
    const company = getCompanyById(d.companyId)
    if (!company) return false
    if (filters.sectors.length > 0 && !filters.sectors.includes(company.sector)) return false
    const rev = company.financials[0]?.revenue ?? 0
    if (filters.revenueMin && rev < parseFloat(filters.revenueMin) * 1000) return false
    if (filters.revenueMax && rev > parseFloat(filters.revenueMax) * 1000) return false
    return true
  }

  const sortDeals = (a: Deal, b: Deal): number => {
    if (sortKey === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    if (sortKey === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    // revenue_desc
    const revA = getCompanyById(a.companyId)?.financials[0]?.revenue ?? 0
    const revB = getCompanyById(b.companyId)?.financials[0]?.revenue ?? 0
    return revB - revA
  }

  const visibleDeals = deals
    .filter(d => (showClosedLost ? true : d.stage !== 'Closed Lost'))
    .filter(applyFilters)
    .sort(sortDeals)

  const visibleStages = showClosedLost ? pipelineStageConfigs.sort((a, b) => a.order - b.order) : ACTIVE_STAGES

  const stageDealsMap: Record<string, Deal[]> = {}
  visibleStages.forEach(s => {
    stageDealsMap[s.name] = visibleDeals.filter(d => d.stage === s.name)
  })

  // Drag-drop
  const handleDragStart = (e: React.DragEvent, dealId: string) => {
    dragDealId.current = dealId
    e.dataTransfer.effectAllowed = 'move'
  }
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }
  const handleDrop = (e: React.DragEvent, targetStage: PipelineStage) => {
    e.preventDefault()
    if (!dragDealId.current) return
    const id = dragDealId.current
    setDeals(prev => prev.map(d =>
      d.id === id && d.stage !== targetStage
        ? { ...d, stage: targetStage, stageChangedAt: new Date().toISOString().split('T')[0] }
        : d
    ))
    dragDealId.current = null
  }

  const allSectors = Array.from(new Set(companies.map(c => c.sector))).sort()

  const toggleFilter = (key: 'assignedTo' | 'sectors', val: string) => {
    setFilters(prev => {
      const arr = prev[key]
      return { ...prev, [key]: arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val] }
    })
  }

  const hasFilters = filters.assignedTo.length > 0 || filters.sectors.length > 0 || filters.revenueMin || filters.revenueMax
  const clearFilters = () => setFilters({ assignedTo: [], sectors: [], revenueMin: '', revenueMax: '' })

  const handleAddDeal = (deal: Deal) => setDeals(prev => [...prev, deal])

  // Stage bar chart segments
  const stageBarData = ACTIVE_STAGES.map(s => ({
    ...s,
    count: activeDeals.filter(d => d.stage === s.name).length,
  })).filter(s => s.count > 0)
  const totalForBar = stageBarData.reduce((s, x) => s + x.count, 0)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* ── Summary bar ── */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-gray-900">Pipeline</h1>
            <span className="bg-indigo-100 text-indigo-700 text-xs font-semibold px-2 py-0.5 rounded-full">
              {activeDeals.length} active
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowClosedLost(v => !v)}
              className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium transition-colors ${showClosedLost ? 'bg-gray-100 text-gray-700 border-gray-300' : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'}`}
            >
              {showClosedLost ? 'Hide Closed Lost' : 'Show Closed Lost'}
            </button>
            <div className="flex rounded-lg border border-gray-200 overflow-hidden">
              <button
                onClick={() => setViewMode('kanban')}
                className={`px-3 py-1.5 text-sm flex items-center gap-1.5 transition-colors ${viewMode === 'kanban' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                <LayoutGrid size={14} /> Kanban
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 text-sm flex items-center gap-1.5 transition-colors ${viewMode === 'list' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                <List size={14} /> List
              </button>
            </div>
          </div>
        </div>

        {/* Stats row */}
        <div className="flex items-center gap-6 mb-3">
          <div>
            <p className="text-xs text-gray-500">Total EV</p>
            <p className="text-sm font-semibold text-gray-900">£{totalEV.toFixed(0)}M</p>
          </div>
          <div className="flex-1">
            <p className="text-xs text-gray-500 mb-1">Deals by stage</p>
            <div className="flex h-2 rounded-full overflow-hidden gap-px">
              {stageBarData.map(s => (
                <div
                  key={s.id}
                  title={`${s.name}: ${s.count}`}
                  style={{ width: `${(s.count / totalForBar) * 100}%`, backgroundColor: s.color }}
                  className="transition-all"
                />
              ))}
            </div>
            <div className="flex gap-3 mt-1 flex-wrap">
              {stageBarData.map(s => (
                <span key={s.id} className="text-xs text-gray-500 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: s.color }} />
                  {s.name} ({s.count})
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Filters bar ── */}
      <div className="bg-white border-b border-gray-200 px-6 py-2.5 flex items-center gap-3 flex-shrink-0 flex-wrap">
        {/* Assigned to */}
        <div className="relative">
          <button
            onClick={() => { setShowAssignedDropdown(v => !v); setShowSectorDropdown(false) }}
            className="flex items-center gap-1.5 text-sm border border-gray-200 rounded-lg px-3 py-1.5 hover:border-gray-300 bg-white"
          >
            Assigned to
            {filters.assignedTo.length > 0 && (
              <span className="bg-indigo-100 text-indigo-700 text-xs rounded-full px-1.5 py-0.5 font-medium">{filters.assignedTo.length}</span>
            )}
            <ChevronDown size={14} className="text-gray-400" />
          </button>
          {showAssignedDropdown && (
            <div className="absolute top-full mt-1 left-0 bg-white border border-gray-200 rounded-xl shadow-lg z-20 w-52 p-2">
              {teamMembers.map(tm => (
                <button
                  key={tm.id}
                  onClick={() => toggleFilter('assignedTo', tm.id)}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm hover:bg-gray-50 ${filters.assignedTo.includes(tm.id) ? 'bg-indigo-50' : ''}`}
                >
                  <Avatar initials={tm.avatarInitials} color={tm.avatarColor} size={5} />
                  <span className="flex-1 text-left text-gray-700">{tm.name}</span>
                  {filters.assignedTo.includes(tm.id) && <span className="text-indigo-600 text-xs">✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sector */}
        <div className="relative">
          <button
            onClick={() => { setShowSectorDropdown(v => !v); setShowAssignedDropdown(false) }}
            className="flex items-center gap-1.5 text-sm border border-gray-200 rounded-lg px-3 py-1.5 hover:border-gray-300 bg-white"
          >
            Sector
            {filters.sectors.length > 0 && (
              <span className="bg-indigo-100 text-indigo-700 text-xs rounded-full px-1.5 py-0.5 font-medium">{filters.sectors.length}</span>
            )}
            <ChevronDown size={14} className="text-gray-400" />
          </button>
          {showSectorDropdown && (
            <div className="absolute top-full mt-1 left-0 bg-white border border-gray-200 rounded-xl shadow-lg z-20 w-64 p-2 max-h-64 overflow-y-auto">
              {allSectors.map(s => (
                <button
                  key={s}
                  onClick={() => toggleFilter('sectors', s)}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs hover:bg-gray-50 ${filters.sectors.includes(s) ? 'bg-indigo-50' : ''}`}
                >
                  <span className="text-gray-700 text-left">{s}</span>
                  {filters.sectors.includes(s) && <span className="text-indigo-600">✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Revenue range */}
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            placeholder="Rev min £M"
            value={filters.revenueMin}
            onChange={e => setFilters(p => ({ ...p, revenueMin: e.target.value }))}
            className="w-24 text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />
          <span className="text-gray-400 text-xs">–</span>
          <input
            type="number"
            placeholder="max £M"
            value={filters.revenueMax}
            onChange={e => setFilters(p => ({ ...p, revenueMax: e.target.value }))}
            className="w-24 text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </div>

        {/* Sort */}
        <select
          value={sortKey}
          onChange={e => setSortKey(e.target.value as SortKey)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="revenue_desc">Revenue ↓</option>
        </select>

        {hasFilters && (
          <button onClick={clearFilters} className="text-sm text-indigo-600 hover:text-indigo-800 font-medium">
            Clear filters
          </button>
        )}

        {/* Click outside to close dropdowns */}
        {(showAssignedDropdown || showSectorDropdown) && (
          <div className="fixed inset-0 z-10" onClick={() => { setShowAssignedDropdown(false); setShowSectorDropdown(false) }} />
        )}
      </div>

      {/* ── Content area ── */}
      <div className="flex-1 overflow-hidden">
        {viewMode === 'kanban' ? (
          /* ── Kanban ── */
          <div className="h-full overflow-x-auto">
            <div className="flex gap-3 p-4 h-full" style={{ minWidth: `${visibleStages.length * 296}px` }}>
              {visibleStages.map(stageConfig => {
                const stageDeals = stageDealsMap[stageConfig.name] ?? []
                return (
                  <div
                    key={stageConfig.id}
                    className="bg-gray-50 rounded-xl p-3 min-w-[280px] max-w-[280px] flex flex-col"
                    onDragOver={handleDragOver}
                    onDrop={e => handleDrop(e, stageConfig.name as PipelineStage)}
                  >
                    {/* Column header */}
                    <div className="flex items-center justify-between mb-3 flex-shrink-0">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stageConfig.color }} />
                        <span className="text-sm font-semibold text-gray-900">{stageConfig.name}</span>
                        <span className="text-xs bg-gray-200 text-gray-600 font-medium rounded-full px-2 py-0.5">
                          {stageDeals.length}
                        </span>
                      </div>
                      <button
                        onClick={() => setAddModal(stageConfig.name as PipelineStage)}
                        className="text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg p-1 transition-colors"
                        title={`Add to ${stageConfig.name}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    {/* Cards */}
                    <div className="flex-1 overflow-y-auto">
                      {stageDeals.length === 0 ? (
                        <div className="flex items-center justify-center h-20 border-2 border-dashed border-gray-200 rounded-lg">
                          <span className="text-xs text-gray-400">Drop here</span>
                        </div>
                      ) : (
                        stageDeals.map(deal => (
                          <DealCard
                            key={deal.id}
                            deal={deal}
                            stageConfig={stageConfig}
                            onClick={() => navigate(`/pipeline/${deal.id}`)}
                            onDragStart={e => handleDragStart(e, deal.id)}
                          />
                        ))
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          /* ── List view ── */
          <div className="h-full overflow-y-auto p-4">
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    {['Company', 'Sector', 'Revenue', 'EBITDA', 'Stage', 'Assigned', 'Days in Stage', 'Last Activity'].map(col => (
                      <th key={col} className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wide">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleDeals.map(deal => {
                    const company = getCompanyById(deal.companyId)
                    if (!company) return null
                    const latest = company.financials[0]
                    const days = daysSince(deal.stageChangedAt)
                    const stageConf = pipelineStageConfigs.find(s => s.name === deal.stage)!
                    const assigned = teamMembers.filter(tm => deal.assignedTo.includes(tm.id))
                    const lastActivity = deal.activities[0]
                    return (
                      <tr
                        key={deal.id}
                        className="border-b border-gray-100 hover:bg-indigo-50/30 cursor-pointer transition-colors"
                        onClick={() => navigate(`/pipeline/${deal.id}`)}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${priorityDot(deal.priority)}`} />
                            <span className="font-medium text-gray-900">{company.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{company.sector.split(' - ')[0]}</td>
                        <td className="px-4 py-3 text-gray-700">{formatCurrency(latest?.revenue)}</td>
                        <td className="px-4 py-3 text-gray-700">{formatCurrency(latest?.ebitda)}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ backgroundColor: stageConf?.color + '20', color: stageConf?.color }}>
                            {deal.stage}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex -space-x-1">
                            {assigned.slice(0, 3).map(tm => (
                              <Avatar key={tm.id} initials={tm.avatarInitials} color={tm.avatarColor} size={6} />
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`font-medium text-xs ${urgencyText(days, stageConf?.amberDays ?? 30, stageConf?.redDays ?? 60)}`}>
                            {days}d
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs">
                          {lastActivity ? formatDate(lastActivity.date) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {visibleDeals.length === 0 && (
                <div className="text-center py-12 text-gray-400 text-sm">No deals match current filters.</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Add to pipeline modal ── */}
      {addModal && (
        <AddToPipelineModal
          initialStage={addModal}
          onClose={() => setAddModal(null)}
          onAdd={handleAddDeal}
        />
      )}
    </div>
  )
}

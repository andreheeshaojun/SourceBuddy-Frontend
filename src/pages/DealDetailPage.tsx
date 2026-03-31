import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeft, MessageSquare, Mail, Phone, Users, GitBranch,
  FileText, CheckSquare, Square, Plus, X, Upload, ChevronDown, Pencil, Check,
} from 'lucide-react'
import {
  deals as initialDeals, teamMembers, people, pipelineStageConfigs, getCompanyById,
} from '../data/mockData'
import { formatCurrency, formatDate, formatRelativeDate, daysSince } from '../utils/formatting'
import type {
  Deal, DealActivity, DealTask, DealDocument, DealLinkedPerson,
  PipelineStage,
} from '../types/index'

// ─── helpers ─────────────────────────────────────────────────────────────────

const STAGES: PipelineStage[] = [
  'Initial Review', 'In Dialogue', 'Management Meeting',
  'Due Diligence', 'Heads of Terms', 'Completion', 'Closed Lost',
]

function priorityConfig(priority: 'Low' | 'Medium' | 'High') {
  return {
    Low:    { dot: 'bg-gray-400',   badge: 'bg-gray-100 text-gray-600' },
    Medium: { dot: 'bg-amber-400',  badge: 'bg-amber-100 text-amber-700' },
    High:   { dot: 'bg-red-500',    badge: 'bg-red-100 text-red-700' },
  }[priority]
}

function strengthConfig(s: string) {
  const map: Record<string, string> = {
    Cold:   'bg-gray-100 text-gray-500',
    Warm:   'bg-yellow-100 text-yellow-700',
    Active: 'bg-blue-100 text-blue-700',
    Close:  'bg-green-100 text-green-700',
  }
  return map[s] ?? 'bg-gray-100 text-gray-500'
}

function activityIcon(type: DealActivity['type']) {
  const cls = 'flex-shrink-0'
  switch (type) {
    case 'note':         return <MessageSquare size={14} className={`${cls} text-gray-500`} />
    case 'email':        return <Mail           size={14} className={`${cls} text-blue-500`} />
    case 'call':         return <Phone          size={14} className={`${cls} text-green-500`} />
    case 'meeting':      return <Users          size={14} className={`${cls} text-purple-500`} />
    case 'stage_change': return <GitBranch      size={14} className={`${cls} text-indigo-500`} />
    case 'document':     return <FileText       size={14} className={`${cls} text-amber-500`} />
    default:             return <MessageSquare  size={14} className={`${cls} text-gray-400`} />
  }
}

function Avatar({ initials, color, size = 6 }: { initials: string; color: string; size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full text-white font-medium flex-shrink-0"
      style={{ backgroundColor: color, width: `${size * 4}px`, height: `${size * 4}px`, fontSize: '11px' }}
    >
      {initials}
    </span>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function DealDetailPage() {
  const { dealId } = useParams<{ dealId: string }>()
  const navigate = useNavigate()

  // Local deal state (seeded from mock)
  const [deal, setDeal] = useState<Deal | null>(() => {
    const found = initialDeals.find(d => d.id === dealId)
    return found ? { ...found, activities: [...found.activities], tasks: [...found.tasks], documents: [...found.documents], linkedPeople: [...found.linkedPeople] } : null
  })

  // Activity feed state
  const [activityFilter, setActivityFilter] = useState<DealActivity['type'] | 'all'>('all')
  const [noteText, setNoteText] = useState('')
  const [showLogForm, setShowLogForm] = useState(false)
  const [logType, setLogType] = useState<'email' | 'call' | 'meeting'>('call')
  const [logDate, setLogDate] = useState(new Date().toISOString().split('T')[0])
  const [logDesc, setLogDesc] = useState('')

  // Stage dropdown
  const [showStageDropdown, setShowStageDropdown] = useState(false)

  // EV inline edit
  const [editingEV, setEditingEV] = useState(false)
  const [evDraft, setEvDraft] = useState('')

  // Tasks
  const [showAddTask, setShowAddTask] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskAssignee, setTaskAssignee] = useState('')
  const [taskDue, setTaskDue] = useState('')

  // Assigned manage
  const [showAssignDropdown, setShowAssignDropdown] = useState(false)

  // Link person modal
  const [showLinkPerson, setShowLinkPerson] = useState(false)
  const [personSearch, setPersonSearch] = useState('')
  const [personRole, setPersonRole] = useState('')

  if (!deal) {
    return (
      <div className="p-6">
        <button onClick={() => navigate('/pipeline')} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 mb-4">
          <ArrowLeft size={16} /> Pipeline
        </button>
        <p className="text-gray-500">Deal not found.</p>
      </div>
    )
  }

  const company = getCompanyById(deal.companyId)
  if (!company) return <div className="p-6 text-gray-500">Company not found.</div>

  const latest = company.financials[0]
  const stageConf = pipelineStageConfigs.find(s => s.name === deal.stage)
  const daysInStage = daysSince(deal.stageChangedAt)
  const daysSinceFirstContact = deal.firstContactDate ? daysSince(deal.firstContactDate) : null
  const assignedMembers = teamMembers.filter(tm => deal.assignedTo.includes(tm.id))
  const pc = priorityConfig(deal.priority)

  // ── Handlers ──

  const logNote = () => {
    if (!noteText.trim()) return
    const act: DealActivity = {
      id: `act-${Date.now()}`,
      date: new Date().toISOString(),
      type: 'note',
      description: noteText.trim(),
    }
    setDeal(prev => prev ? { ...prev, activities: [act, ...prev.activities] } : prev)
    setNoteText('')
  }

  const logActivity = () => {
    if (!logDesc.trim()) return
    const act: DealActivity = {
      id: `act-${Date.now()}`,
      date: logDate,
      type: logType,
      description: logDesc.trim(),
    }
    setDeal(prev => prev ? { ...prev, activities: [act, ...prev.activities] } : prev)
    setLogDesc('')
    setShowLogForm(false)
  }

  const changeStage = (stage: PipelineStage) => {
    const changeAct: DealActivity = {
      id: `act-sc-${Date.now()}`,
      date: new Date().toISOString(),
      type: 'stage_change',
      description: `Stage changed from "${deal.stage}" to "${stage}"`,
    }
    setDeal(prev => prev ? {
      ...prev,
      stage,
      stageChangedAt: new Date().toISOString().split('T')[0],
      activities: [changeAct, ...prev.activities],
    } : prev)
    setShowStageDropdown(false)
  }

  const saveEV = () => {
    const val = parseFloat(evDraft)
    if (!isNaN(val)) setDeal(prev => prev ? { ...prev, estimatedEV: val } : prev)
    setEditingEV(false)
  }

  const toggleTask = (taskId: string) => {
    setDeal(prev => prev ? {
      ...prev,
      tasks: prev.tasks.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t),
    } : prev)
  }

  const addTask = () => {
    if (!taskTitle.trim()) return
    const t: DealTask = {
      id: `task-${Date.now()}`,
      title: taskTitle.trim(),
      assigneeId: taskAssignee || undefined,
      dueDate: taskDue || undefined,
      completed: false,
    }
    setDeal(prev => prev ? { ...prev, tasks: [t, ...prev.tasks] } : prev)
    setTaskTitle(''); setTaskAssignee(''); setTaskDue('')
    setShowAddTask(false)
  }

  const toggleAssigned = (id: string) => {
    setDeal(prev => {
      if (!prev) return prev
      const assignedTo = prev.assignedTo.includes(id)
        ? prev.assignedTo.filter(x => x !== id)
        : [...prev.assignedTo, id]
      return { ...prev, assignedTo }
    })
  }

  const linkPerson = (personId: string) => {
    if (deal.linkedPeople.some(lp => lp.personId === personId)) return
    const lp: DealLinkedPerson = { personId, role: personRole || 'Contact' }
    setDeal(prev => prev ? { ...prev, linkedPeople: [...prev.linkedPeople, lp] } : prev)
    setPersonSearch(''); setPersonRole(''); setShowLinkPerson(false)
  }

  // Filtered activities
  const filteredActivities = activityFilter === 'all'
    ? deal.activities
    : deal.activities.filter(a => a.type === activityFilter)

  const filteredPeople = personSearch.length > 1
    ? people.filter(p =>
        p.name.toLowerCase().includes(personSearch.toLowerCase()) &&
        !deal.linkedPeople.some(lp => lp.personId === p.id)
      ).slice(0, 8)
    : []

  return (
    <div className="flex flex-col h-full overflow-hidden bg-gray-50">
      {/* ── Header ── */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex-shrink-0">
        <button
          onClick={() => navigate('/pipeline')}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 mb-3 transition-colors"
        >
          <ArrowLeft size={15} /> Pipeline
        </button>

        <div className="flex items-center gap-4 flex-wrap">
          {/* Company name */}
          <Link
            to={`/companies/${company.id}`}
            className="text-xl font-bold text-gray-900 hover:text-indigo-600 transition-colors"
          >
            {company.name}
          </Link>

          {/* Stage dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowStageDropdown(v => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors hover:bg-gray-50"
              style={{ borderColor: stageConf?.color, color: stageConf?.color }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: stageConf?.color }} />
              {deal.stage}
              <ChevronDown size={13} />
            </button>
            {showStageDropdown && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowStageDropdown(false)} />
                <div className="absolute top-full mt-1 left-0 bg-white border border-gray-200 rounded-xl shadow-lg z-20 w-52 py-1">
                  {STAGES.map(s => {
                    const sc = pipelineStageConfigs.find(c => c.name === s)
                    return (
                      <button
                        key={s}
                        onClick={() => changeStage(s)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-gray-50 text-left ${deal.stage === s ? 'font-semibold' : 'text-gray-700'}`}
                      >
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: sc?.color }} />
                        {s}
                        {deal.stage === s && <Check size={12} className="ml-auto text-indigo-600" />}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>

          {/* Priority badge */}
          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${pc.badge}`}>
            <span className={`w-2 h-2 rounded-full ${pc.dot}`} />
            {deal.priority}
          </span>

          {/* Estimated EV */}
          <div className="flex items-center gap-1.5">
            {editingEV ? (
              <>
                <input
                  autoFocus
                  type="number"
                  value={evDraft}
                  onChange={e => setEvDraft(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') saveEV(); if (e.key === 'Escape') setEditingEV(false) }}
                  className="w-24 text-sm border border-indigo-300 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  placeholder="£M"
                />
                <button onClick={saveEV} className="text-indigo-600 hover:text-indigo-800"><Check size={14} /></button>
                <button onClick={() => setEditingEV(false)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
              </>
            ) : (
              <button
                onClick={() => { setEvDraft(String(deal.estimatedEV ?? '')); setEditingEV(true) }}
                className="flex items-center gap-1 text-sm text-gray-700 hover:text-indigo-600 font-medium group"
              >
                EV: <span className="text-indigo-700">{deal.estimatedEV ? `£${deal.estimatedEV}M` : '—'}</span>
                <Pencil size={12} className="text-gray-400 group-hover:text-indigo-400 ml-0.5" />
              </button>
            )}
          </div>

          {/* Assigned avatars */}
          <div className="relative flex items-center gap-1.5 ml-auto">
            <div className="flex -space-x-1">
              {assignedMembers.map(tm => (
                <Avatar key={tm.id} initials={tm.avatarInitials} color={tm.avatarColor} size={7} />
              ))}
            </div>
            <button
              onClick={() => setShowAssignDropdown(v => !v)}
              className="w-7 h-7 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-indigo-400 hover:text-indigo-400 transition-colors"
            >
              <Plus size={12} />
            </button>
            {showAssignDropdown && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowAssignDropdown(false)} />
                <div className="absolute top-full right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-20 w-52 p-2">
                  {teamMembers.map(tm => (
                    <button
                      key={tm.id}
                      onClick={() => toggleAssigned(tm.id)}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm hover:bg-gray-50 ${deal.assignedTo.includes(tm.id) ? 'bg-indigo-50' : ''}`}
                    >
                      <Avatar initials={tm.avatarInitials} color={tm.avatarColor} size={5} />
                      <span className="flex-1 text-left text-gray-700">{tm.name}</span>
                      {deal.assignedTo.includes(tm.id) && <Check size={12} className="text-indigo-600" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Two-column layout ── */}
      <div className="flex-1 overflow-hidden flex gap-4 p-4">
        {/* ── LEFT: Activity feed (60%) ── */}
        <div className="flex flex-col gap-3" style={{ flex: '0 0 60%', minWidth: 0, overflowY: 'auto' }}>
          {/* Add note */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <textarea
              rows={3}
              placeholder="Add a note..."
              value={noteText}
              onChange={e => setNoteText(e.target.value)}
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-none"
            />
            <div className="flex items-center justify-between mt-2">
              <button
                onClick={() => setShowLogForm(v => !v)}
                className="text-sm text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1"
              >
                <Plus size={14} /> Log activity
              </button>
              <button
                onClick={logNote}
                disabled={!noteText.trim()}
                className="px-4 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Log note
              </button>
            </div>

            {/* Log activity form */}
            {showLogForm && (
              <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-3 gap-2">
                <select
                  value={logType}
                  onChange={e => setLogType(e.target.value as 'email' | 'call' | 'meeting')}
                  className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                >
                  <option value="email">Email</option>
                  <option value="call">Call</option>
                  <option value="meeting">Meeting</option>
                </select>
                <input
                  type="date"
                  value={logDate}
                  onChange={e => setLogDate(e.target.value)}
                  className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
                <button
                  onClick={logActivity}
                  disabled={!logDesc.trim()}
                  className="bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-40"
                >
                  Save
                </button>
                <input
                  className="col-span-3 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  placeholder="Description..."
                  value={logDesc}
                  onChange={e => setLogDesc(e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Filter tabs */}
          <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1 shadow-sm">
            {(['all', 'note', 'email', 'call', 'meeting'] as const).map(f => (
              <button
                key={f}
                onClick={() => setActivityFilter(f)}
                className={`flex-1 text-xs py-1.5 rounded-md font-medium capitalize transition-colors ${activityFilter === f ? 'bg-indigo-600 text-white' : 'text-gray-500 hover:bg-gray-100'}`}
              >
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1) + 's'}
              </button>
            ))}
          </div>

          {/* Activity feed */}
          <div className="flex flex-col gap-2">
            {filteredActivities.length === 0 && (
              <div className="bg-white border border-gray-200 rounded-lg p-6 text-center text-gray-400 text-sm shadow-sm">
                No activities yet.
              </div>
            )}
            {filteredActivities.map(act => {
              const linkedPerson = act.linkedPersonId ? people.find(p => p.id === act.linkedPersonId) : null
              const actor = act.userId ? teamMembers.find(tm => tm.id === act.userId) : null
              return (
                <div key={act.id} className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm flex gap-3">
                  <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    {activityIcon(act.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-semibold text-gray-700 capitalize">{act.type.replace('_', ' ')}</span>
                      <span className="text-xs text-gray-400">{formatRelativeDate(act.date)}</span>
                      {actor && <span className="text-xs text-gray-400">· {actor.name}</span>}
                    </div>
                    <p className="text-sm text-gray-700 leading-snug">{act.description}</p>
                    {linkedPerson && (
                      <Link to={`/network/${linkedPerson.id}`} className="text-xs text-indigo-600 hover:underline mt-0.5 block">
                        {linkedPerson.name}
                      </Link>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* ── RIGHT: Deal summary (40%) ── */}
        <div className="flex flex-col gap-3 overflow-y-auto" style={{ flex: '0 0 40%', minWidth: 0 }}>
          {/* Deal summary card */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Deal Summary</h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <dt className="text-xs text-gray-500">Stage</dt>
                <dd className="font-medium text-gray-900">{deal.stage}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Days in stage</dt>
                <dd className={`font-medium ${daysInStage >= (stageConf?.redDays ?? 99) ? 'text-red-600' : daysInStage >= (stageConf?.amberDays ?? 99) ? 'text-amber-600' : 'text-green-600'}`}>
                  {daysInStage}d
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">First contact</dt>
                <dd className="font-medium text-gray-900">{daysSinceFirstContact !== null ? `${daysSinceFirstContact}d ago` : '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Priority</dt>
                <dd>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${pc.badge}`}>{deal.priority}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Est. EV</dt>
                <dd className="font-medium text-indigo-700">{deal.estimatedEV ? `£${deal.estimatedEV}M` : '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Created</dt>
                <dd className="font-medium text-gray-900">{formatDate(deal.createdAt)}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-gray-500 mb-1">Assigned</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {assignedMembers.map(tm => (
                    <div key={tm.id} className="flex items-center gap-1.5">
                      <Avatar initials={tm.avatarInitials} color={tm.avatarColor} size={5} />
                      <span className="text-xs text-gray-700">{tm.name}</span>
                    </div>
                  ))}
                </dd>
              </div>
            </dl>
          </div>

          {/* Key financials */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Key Financials</h3>
            <dl className="grid grid-cols-3 gap-x-4 gap-y-2 text-sm">
              <div>
                <dt className="text-xs text-gray-500">Revenue</dt>
                <dd className="font-medium text-gray-900">{formatCurrency(latest?.revenue)}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">EBITDA</dt>
                <dd className="font-medium text-gray-900">{formatCurrency(latest?.ebitda)}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">EBITDA Margin</dt>
                <dd className="font-medium text-gray-900">{latest?.ebitdaMargin?.toFixed(1)}%</dd>
              </div>
            </dl>
          </div>

          {/* Key people */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-900">Key People</h3>
              <button
                onClick={() => setShowLinkPerson(true)}
                className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1 font-medium"
              >
                <Plus size={12} /> Link person
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {deal.linkedPeople.length === 0 && (
                <p className="text-xs text-gray-400">No people linked yet.</p>
              )}
              {deal.linkedPeople.map(lp => {
                const person = people.find(p => p.id === lp.personId)
                if (!person) return null
                return (
                  <div key={lp.personId} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/network/${person.id}`}
                        className="text-sm font-medium text-indigo-700 hover:underline truncate block"
                      >
                        {person.name}
                      </Link>
                      <span className="text-xs text-gray-500">{lp.role}</span>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${strengthConfig(person.relationshipStrength)}`}>
                      {person.relationshipStrength}
                    </span>
                  </div>
                )
              })}
            </div>

            {/* Link person modal */}
            {showLinkPerson && (
              <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-gray-900">Link Person</h4>
                    <button onClick={() => setShowLinkPerson(false)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
                  </div>
                  <div className="relative mb-2">
                    <input
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      placeholder="Search people..."
                      value={personSearch}
                      onChange={e => setPersonSearch(e.target.value)}
                    />
                    {filteredPeople.length > 0 && (
                      <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                        {filteredPeople.map(p => (
                          <button
                            key={p.id}
                            onClick={() => { setPersonSearch(p.name) }}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 flex justify-between"
                          >
                            <span className="font-medium text-gray-900">{p.name}</span>
                            <span className="text-xs text-gray-400">{p.organisation}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <input
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 mb-3 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                    placeholder="Role (e.g. Lead Adviser)"
                    value={personRole}
                    onChange={e => setPersonRole(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button onClick={() => setShowLinkPerson(false)} className="flex-1 py-2 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">Cancel</button>
                    <button
                      onClick={() => {
                        const found = people.find(p => p.name.toLowerCase() === personSearch.toLowerCase())
                        if (found) linkPerson(found.id)
                      }}
                      disabled={!personSearch.trim()}
                      className="flex-1 py-2 text-sm bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-40"
                    >
                      Link
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Tasks */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-900">Tasks</h3>
              <button
                onClick={() => setShowAddTask(v => !v)}
                className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1 font-medium"
              >
                <Plus size={12} /> Add task
              </button>
            </div>

            {showAddTask && (
              <div className="mb-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                <input
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-1.5 mb-2 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  placeholder="Task title..."
                  value={taskTitle}
                  onChange={e => setTaskTitle(e.target.value)}
                />
                <div className="flex gap-2">
                  <select
                    value={taskAssignee}
                    onChange={e => setTaskAssignee(e.target.value)}
                    className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  >
                    <option value="">Assignee</option>
                    {teamMembers.map(tm => <option key={tm.id} value={tm.id}>{tm.name}</option>)}
                  </select>
                  <input
                    type="date"
                    value={taskDue}
                    onChange={e => setTaskDue(e.target.value)}
                    className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  />
                </div>
                <div className="flex gap-2 mt-2">
                  <button onClick={() => setShowAddTask(false)} className="flex-1 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-100">Cancel</button>
                  <button
                    onClick={addTask}
                    disabled={!taskTitle.trim()}
                    className="flex-1 py-1.5 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-40 font-medium"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              {deal.tasks.length === 0 && <p className="text-xs text-gray-400">No tasks yet.</p>}
              {deal.tasks.map(task => {
                const assignee = task.assigneeId ? teamMembers.find(tm => tm.id === task.assigneeId) : null
                return (
                  <div
                    key={task.id}
                    className="flex items-center gap-2 group"
                  >
                    <button onClick={() => toggleTask(task.id)} className="text-gray-400 hover:text-indigo-600 transition-colors flex-shrink-0">
                      {task.completed
                        ? <CheckSquare size={16} className="text-indigo-600" />
                        : <Square size={16} />}
                    </button>
                    <span className={`flex-1 text-sm ${task.completed ? 'line-through text-gray-400' : 'text-gray-700'}`}>
                      {task.title}
                    </span>
                    {assignee && (
                      <Avatar initials={assignee.avatarInitials} color={assignee.avatarColor} size={5} />
                    )}
                    {task.dueDate && (
                      <span className="text-xs text-gray-400 flex-shrink-0">{formatDate(task.dueDate)}</span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Documents */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-900">Documents</h3>
              <button
                className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1 font-medium"
                onClick={() => {/* visual only */}}
              >
                <Upload size={12} /> Upload
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {deal.documents.length === 0 && <p className="text-xs text-gray-400">No documents.</p>}
              {deal.documents.map((doc: DealDocument) => (
                <div key={doc.id} className="flex items-center gap-2 py-1.5 border-b border-gray-100 last:border-0">
                  <FileText size={14} className="text-indigo-400 flex-shrink-0" />
                  <span className="flex-1 text-sm text-gray-800 truncate font-medium">{doc.name}</span>
                  <span className="text-xs text-gray-400 flex-shrink-0">{doc.size}</span>
                  <span className="text-xs text-gray-400 flex-shrink-0">{formatDate(doc.uploadDate)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

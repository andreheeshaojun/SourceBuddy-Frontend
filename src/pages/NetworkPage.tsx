import { useState, useMemo, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus, ChevronDown, ChevronUp, X, Mail, Phone, Linkedin,
  MessageSquare, Calendar, Users, Building2, ArrowUpDown,
} from 'lucide-react'
import { people, getCompanyById } from '../data/mockData'
import type { Person, PersonType, RelationshipStrength, InteractionType } from '../types/index'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const PERSON_TYPES: PersonType[] = [
  'Operator', 'Investor', 'Advisor', 'Intermediary', 'Founder-Owner', 'Board member', 'Industry expert',
]
const REL_STRENGTHS: RelationshipStrength[] = ['Cold', 'Warm', 'Active', 'Close']

const REL_CHIP: Record<RelationshipStrength, string> = {
  Cold:   'bg-gray-100 text-gray-600',
  Warm:   'bg-blue-100 text-blue-700',
  Active: 'bg-amber-100 text-amber-700',
  Close:  'bg-emerald-100 text-emerald-700',
}

const INTERACTION_ICONS: Record<InteractionType, ReactElement> = {
  Email:    <Mail size={12} />,
  Call:     <Phone size={12} />,
  Meeting:  <Calendar size={12} />,
  LinkedIn: <Linkedin size={12} />,
  Event:    <Users size={12} />,
  Intro:    <MessageSquare size={12} />,
}

const LAST_INTERACTION_PRESETS = ['Any', '30+ days ago', '90+ days ago', 'Never'] as const
type LastInteractionPreset = typeof LAST_INTERACTION_PRESETS[number]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function getLastInteraction(person: Person) {
  if (!person.interactions.length) return null
  return person.interactions.slice().sort((a, b) => b.date.localeCompare(a.date))[0]
}

function relativeDate(dateStr: string): string {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 30) return `${days}d ago`
  if (days < 365) return `${Math.floor(days / 30)}mo ago`
  return `${Math.floor(days / 365)}y ago`
}

function uniqueSorted(arr: string[]): string[] {
  return [...new Set(arr)].sort()
}

const allSectorExpertise = uniqueSorted(people.flatMap(p => p.sectorExpertise ?? []))
const allRegions = uniqueSorted(people.map(p => p.region).filter(Boolean) as string[])
const allTags = uniqueSorted(people.flatMap(p => p.tags))

type SortKey = 'name' | 'organisation' | 'relationshipStrength' | 'lastInteraction'
type SortDir = 'asc' | 'desc'

// ---------------------------------------------------------------------------
// Add Person Modal
// ---------------------------------------------------------------------------
interface AddPersonModalProps {
  onClose: () => void
  onSave: (person: Person) => void
}

function AddPersonModal({ onClose, onSave }: AddPersonModalProps) {
  const [form, setForm] = useState({
    name: '', title: '', organisation: '', email: '', phone: '', linkedin: '',
    types: [] as PersonType[], relationshipStrength: 'Cold' as RelationshipStrength,
    tags: '', notes: '',
  })

  function toggleType(t: PersonType) {
    setForm(f => ({
      ...f,
      types: f.types.includes(t) ? f.types.filter(x => x !== t) : [...f.types, t],
    }))
  }

  function handleSave() {
    if (!form.name.trim() || !form.title.trim() || !form.organisation.trim()) return
    const newPerson: Person = {
      id: `p_new_${Date.now()}`,
      name: form.name.trim(),
      title: form.title.trim(),
      organisation: form.organisation.trim(),
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
      linkedin: form.linkedin.trim() || undefined,
      types: form.types.length ? form.types : ['Operator'],
      relationshipStrength: form.relationshipStrength,
      linkedCompanies: [],
      linkedDeals: [],
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
      interactions: [],
      notes: form.notes.trim() || undefined,
    }
    onSave(newPerson)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-slate-900">Add person</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
        </div>

        <div className="space-y-4">
          {(['name', 'title', 'organisation'] as const).map(field => (
            <div key={field}>
              <label className="block text-sm font-medium text-slate-700 mb-1 capitalize">
                {field} <span className="text-red-500">*</span>
              </label>
              <input
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                value={form[field]}
                onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))}
                placeholder={field.charAt(0).toUpperCase() + field.slice(1)}
              />
            </div>
          ))}

          <div className="grid grid-cols-2 gap-3">
            {(['email', 'phone', 'linkedin'] as const).map(field => (
              <div key={field} className={field === 'linkedin' ? 'col-span-2' : ''}>
                <label className="block text-sm font-medium text-slate-700 mb-1 capitalize">{field}</label>
                <input
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  value={form[field]}
                  onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))}
                  placeholder={field}
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Type</label>
            <div className="flex flex-wrap gap-2">
              {PERSON_TYPES.map(t => (
                <button
                  key={t}
                  onClick={() => toggleType(t)}
                  className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                    form.types.includes(t)
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-violet-100 text-violet-700 border-violet-200 hover:bg-violet-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Relationship strength</label>
            <select
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
              value={form.relationshipStrength}
              onChange={e => setForm(f => ({ ...f, relationshipStrength: e.target.value as RelationshipStrength }))}
            >
              {REL_STRENGTHS.map(r => <option key={r}>{r}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tags (comma-separated)</label>
            <input
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
              value={form.tags}
              onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
              placeholder="e.g. sourcing, co-invest, BD"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={3}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Initial context or meeting notes…"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-slate-600 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!form.name.trim() || !form.title.trim() || !form.organisation.trim()}
            className="px-4 py-2 text-sm bg-violet-600 text-white rounded-lg hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Multi-select dropdown filter
// ---------------------------------------------------------------------------
interface MultiSelectProps {
  label: string
  options: string[]
  selected: string[]
  onChange: (vals: string[]) => void
}

function MultiSelect({ label, options, selected, onChange }: MultiSelectProps) {
  const [open, setOpen] = useState(false)

  function toggle(val: string) {
    onChange(selected.includes(val) ? selected.filter(v => v !== val) : [...selected, val])
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border transition-colors ${
          selected.length ? 'bg-violet-50 border-violet-300 text-violet-700' : 'bg-white border-gray-200 text-slate-600 hover:bg-gray-50'
        }`}
      >
        {label}{selected.length > 0 && ` (${selected.length})`}
        <ChevronDown size={14} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[180px] max-h-64 overflow-y-auto">
            {options.map(opt => (
              <label key={opt} className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 cursor-pointer text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={selected.includes(opt)}
                  onChange={() => toggle(opt)}
                  className="accent-violet-600"
                />
                {opt}
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// People Table Row
// ---------------------------------------------------------------------------
function PersonRow({ person }: { person: Person }) {
  const [hovering, setHovering] = useState(false)
  const lastInteraction = getLastInteraction(person)

  const linkedCompanyNames = person.linkedCompanies.map(lc => {
    const co = getCompanyById(lc.companyId)
    return co?.name ?? lc.companyId
  })

  return (
    <tr className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3">
        <Link to={`/network/${person.id}`} className="font-semibold text-slate-900 hover:text-violet-700 text-sm">
          {person.name}
        </Link>
      </td>
      <td className="px-4 py-3 text-sm text-slate-600">{person.title}</td>
      <td className="px-4 py-3 text-sm text-slate-600">{person.organisation}</td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-1">
          {person.types.map(t => (
            <span key={t} className="bg-violet-100 text-violet-700 text-xs px-2 py-0.5 rounded-full">{t}</span>
          ))}
        </div>
      </td>
      <td className="px-4 py-3">
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${REL_CHIP[person.relationshipStrength]}`}>
          {person.relationshipStrength}
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-slate-600">
        <div
          className="relative cursor-default"
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
        >
          <span className="underline decoration-dotted">{person.linkedCompanies.length}</span>
          {hovering && person.linkedCompanies.length > 0 && (
            <div className="absolute left-0 top-full mt-1 z-20 bg-slate-800 text-white text-xs rounded-lg px-3 py-2 shadow-lg whitespace-nowrap min-w-[140px]">
              {linkedCompanyNames.map((n, i) => (
                <div key={i} className="py-0.5">{n}</div>
              ))}
            </div>
          )}
        </div>
      </td>
      <td className="px-4 py-3 text-sm text-slate-500">
        {lastInteraction ? (
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">{INTERACTION_ICONS[lastInteraction.type]}</span>
            {relativeDate(lastInteraction.date)}
          </div>
        ) : (
          <span className="text-slate-300">Never</span>
        )}
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-1">
          {person.tags.slice(0, 3).map(t => (
            <span key={t} className="bg-slate-100 text-slate-600 text-xs px-2 py-0.5 rounded-full">{t}</span>
          ))}
          {person.tags.length > 3 && (
            <span className="text-xs text-slate-400">+{person.tags.length - 3} more</span>
          )}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <Link
            to={`/network/${person.id}`}
            className="text-xs px-2.5 py-1 border border-gray-200 rounded-lg text-slate-600 hover:bg-gray-50"
          >
            View
          </Link>
          <button
            title="Log interaction"
            className="p-1 text-slate-400 hover:text-violet-600 hover:bg-violet-50 rounded-lg transition-colors"
          >
            <MessageSquare size={14} />
          </button>
        </div>
      </td>
    </tr>
  )
}

// ---------------------------------------------------------------------------
// Organisations view
// ---------------------------------------------------------------------------
function OrganisationsView({ filteredPeople }: { filteredPeople: Person[] }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const grouped = useMemo(() => {
    const map: Record<string, Person[]> = {}
    for (const p of filteredPeople) {
      if (!map[p.organisation]) map[p.organisation] = []
      map[p.organisation].push(p)
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
  }, [filteredPeople])

  return (
    <div className="space-y-2">
      {grouped.map(([org, members]) => (
        <div key={org} className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <button
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
            onClick={() => setExpanded(e => ({ ...e, [org]: !e[org] }))}
          >
            <div className="flex items-center gap-2">
              <Building2 size={16} className="text-slate-400" />
              <span className="font-semibold text-slate-900 text-sm">{org}</span>
              <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                {members.length} {members.length === 1 ? 'person' : 'people'}
              </span>
            </div>
            {expanded[org] ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
          </button>
          {expanded[org] && (
            <div className="border-t border-gray-100 divide-y divide-gray-100">
              {members.map(p => (
                <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <div>
                      <Link to={`/network/${p.id}`} className="text-sm font-medium text-slate-900 hover:text-violet-700">
                        {p.name}
                      </Link>
                      <p className="text-xs text-slate-500">{p.title}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {p.types.map(t => (
                      <span key={t} className="bg-violet-100 text-violet-700 text-xs px-2 py-0.5 rounded-full">{t}</span>
                    ))}
                    <span className={`text-xs px-2 py-0.5 rounded-full ${REL_CHIP[p.relationshipStrength]}`}>
                      {p.relationshipStrength}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// NetworkPage
// ---------------------------------------------------------------------------
export default function NetworkPage() {
  const [localPeople, setLocalPeople] = useState<Person[]>(people)
  const [view, setView] = useState<'people' | 'organisations'>('people')
  const [showAddModal, setShowAddModal] = useState(false)

  // Filters
  const [filterTypes, setFilterTypes] = useState<string[]>([])
  const [filterStrengths, setFilterStrengths] = useState<string[]>([])
  const [filterSectors, setFilterSectors] = useState<string[]>([])
  const [filterRegions, setFilterRegions] = useState<string[]>([])
  const [filterLastInteraction, setFilterLastInteraction] = useState<LastInteractionPreset>('Any')
  const [filterTags, setFilterTags] = useState<string[]>([])

  // Sort
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const now = Date.now()

  const filteredPeople = useMemo(() => {
    return localPeople
      .filter(p => {
        if (filterTypes.length && !p.types.some(t => filterTypes.includes(t))) return false
        if (filterStrengths.length && !filterStrengths.includes(p.relationshipStrength)) return false
        if (filterSectors.length && !p.sectorExpertise?.some(s => filterSectors.includes(s))) return false
        if (filterRegions.length && (!p.region || !filterRegions.includes(p.region))) return false
        if (filterTags.length && !p.tags.some(t => filterTags.includes(t))) return false
        if (filterLastInteraction !== 'Any') {
          const last = getLastInteraction(p)
          if (filterLastInteraction === 'Never') return !last
          if (!last) return false
          const days = (now - new Date(last.date).getTime()) / 86400000
          if (filterLastInteraction === '30+ days ago' && days < 30) return false
          if (filterLastInteraction === '90+ days ago' && days < 90) return false
        }
        return true
      })
      .sort((a, b) => {
        let cmp = 0
        if (sortKey === 'name') cmp = a.name.localeCompare(b.name)
        else if (sortKey === 'organisation') cmp = a.organisation.localeCompare(b.organisation)
        else if (sortKey === 'relationshipStrength') {
          const order: RelationshipStrength[] = ['Close', 'Active', 'Warm', 'Cold']
          cmp = order.indexOf(a.relationshipStrength) - order.indexOf(b.relationshipStrength)
        } else if (sortKey === 'lastInteraction') {
          const la = getLastInteraction(a)?.date ?? ''
          const lb = getLastInteraction(b)?.date ?? ''
          cmp = lb.localeCompare(la)
        }
        return sortDir === 'asc' ? cmp : -cmp
      })
  }, [localPeople, filterTypes, filterStrengths, filterSectors, filterRegions, filterTags, filterLastInteraction, sortKey, sortDir, now])

  const activeFilterCount =
    filterTypes.length + filterStrengths.length + filterSectors.length +
    filterRegions.length + filterTags.length + (filterLastInteraction !== 'Any' ? 1 : 0)

  function clearAll() {
    setFilterTypes([]); setFilterStrengths([]); setFilterSectors([])
    setFilterRegions([]); setFilterTags([]); setFilterLastInteraction('Any')
  }

  const SortIcon = ({ k }: { k: SortKey }) => (
    sortKey === k
      ? (sortDir === 'asc' ? <ChevronUp size={13} className="inline ml-0.5" /> : <ChevronDown size={13} className="inline ml-0.5" />)
      : <ArrowUpDown size={12} className="inline ml-0.5 text-slate-300" />
  )

  return (
    <div className="p-6 max-w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Network</h1>
          <p className="text-slate-500 text-sm mt-0.5">{localPeople.length} contacts</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-medium hover:bg-violet-700 transition-colors"
        >
          <Plus size={16} /> Add person
        </button>
      </div>

      {/* View toggle */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit mb-5">
        {(['people', 'organisations'] as const).map(v => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors capitalize ${
              view === v ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {v === 'people' ? <><Users size={14} className="inline mr-1.5" />People</> : <><Building2 size={14} className="inline mr-1.5" />Organisations</>}
          </button>
        ))}
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <MultiSelect label="Type" options={PERSON_TYPES} selected={filterTypes} onChange={setFilterTypes} />
        <MultiSelect label="Relationship" options={REL_STRENGTHS} selected={filterStrengths} onChange={setFilterStrengths} />
        <MultiSelect label="Sector expertise" options={allSectorExpertise} selected={filterSectors} onChange={setFilterSectors} />
        <MultiSelect label="Region" options={allRegions} selected={filterRegions} onChange={setFilterRegions} />
        <MultiSelect label="Tags" options={allTags} selected={filterTags} onChange={setFilterTags} />

        {/* Last interaction preset */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-1 py-1">
          {LAST_INTERACTION_PRESETS.map(preset => (
            <button
              key={preset}
              onClick={() => setFilterLastInteraction(preset)}
              className={`text-xs px-2 py-1 rounded-md transition-colors ${
                filterLastInteraction === preset ? 'bg-violet-600 text-white' : 'text-slate-500 hover:bg-gray-100'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        {activeFilterCount > 0 && (
          <button onClick={clearAll} className="text-xs text-slate-500 hover:text-red-600 flex items-center gap-1 ml-1">
            <X size={13} /> Clear all ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Active filter chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {filterTypes.map(t => (
            <span key={t} className="flex items-center gap-1 text-xs bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full">
              {t} <button onClick={() => setFilterTypes(filterTypes.filter(x => x !== t))}><X size={10} /></button>
            </span>
          ))}
          {filterStrengths.map(t => (
            <span key={t} className="flex items-center gap-1 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
              {t} <button onClick={() => setFilterStrengths(filterStrengths.filter(x => x !== t))}><X size={10} /></button>
            </span>
          ))}
          {filterSectors.map(t => (
            <span key={t} className="flex items-center gap-1 text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
              {t} <button onClick={() => setFilterSectors(filterSectors.filter(x => x !== t))}><X size={10} /></button>
            </span>
          ))}
          {filterRegions.map(t => (
            <span key={t} className="flex items-center gap-1 text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
              {t} <button onClick={() => setFilterRegions(filterRegions.filter(x => x !== t))}><X size={10} /></button>
            </span>
          ))}
          {filterTags.map(t => (
            <span key={t} className="flex items-center gap-1 text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
              {t} <button onClick={() => setFilterTags(filterTags.filter(x => x !== t))}><X size={10} /></button>
            </span>
          ))}
          {filterLastInteraction !== 'Any' && (
            <span className="flex items-center gap-1 text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">
              Last: {filterLastInteraction} <button onClick={() => setFilterLastInteraction('Any')}><X size={10} /></button>
            </span>
          )}
        </div>
      )}

      {/* People table */}
      {view === 'people' ? (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  {[
                    { label: 'Name', key: 'name' as SortKey },
                    { label: 'Title', key: null },
                    { label: 'Organisation', key: 'organisation' as SortKey },
                    { label: 'Type', key: null },
                    { label: 'Relationship', key: 'relationshipStrength' as SortKey },
                    { label: 'Companies', key: null },
                    { label: 'Last interaction', key: 'lastInteraction' as SortKey },
                    { label: 'Tags', key: null },
                    { label: '', key: null },
                  ].map(({ label, key }, i) => (
                    <th
                      key={i}
                      className={`px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide ${key ? 'cursor-pointer select-none hover:text-slate-700' : ''}`}
                      onClick={key ? () => handleSort(key) : undefined}
                    >
                      {label}{key && <SortIcon k={key} />}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredPeople.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-400 text-sm">
                      No people match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredPeople.slice(0, 100).map(p => <PersonRow key={p.id} person={p} />)
                )}
              </tbody>
            </table>
          </div>
          {filteredPeople.length > 100 && (
            <div className="px-4 py-3 border-t border-gray-100 text-sm text-slate-500 bg-gray-50">
              Showing first 100 of {filteredPeople.length} results. Use filters to narrow down.
            </div>
          )}
        </div>
      ) : (
        <OrganisationsView filteredPeople={filteredPeople} />
      )}

      {showAddModal && (
        <AddPersonModal
          onClose={() => setShowAddModal(false)}
          onSave={p => setLocalPeople(prev => [p, ...prev])}
        />
      )}
    </div>
  )
}

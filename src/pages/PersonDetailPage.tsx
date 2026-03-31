import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft, Mail, Phone, Linkedin, MessageSquare, Plus,
  ChevronDown, ArrowUp, ArrowDown, Building2, Briefcase,
  Tag, Star, X, Check, Edit2,
} from 'lucide-react'
import { people, getPersonById, getCompanyById, getDealById } from '../data/mockData'
import type {
  Person, RelationshipStrength, InteractionType, Interaction,
} from '../types/index'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const REL_CHIP: Record<RelationshipStrength, string> = {
  Cold:   'bg-gray-100 text-gray-600',
  Warm:   'bg-blue-100 text-blue-700',
  Active: 'bg-amber-100 text-amber-700',
  Close:  'bg-emerald-100 text-emerald-700',
}

const INTERACTION_TYPES: InteractionType[] = ['Email', 'Call', 'Meeting', 'LinkedIn', 'Event', 'Intro']

const INTERACTION_COLORS: Record<InteractionType, { dot: string; bg: string; text: string; border: string }> = {
  Email:    { dot: 'bg-blue-500',   bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200' },
  Call:     { dot: 'bg-green-500',  bg: 'bg-green-50',  text: 'text-green-700',  border: 'border-green-200' },
  Meeting:  { dot: 'bg-purple-500', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  LinkedIn: { dot: 'bg-sky-500',    bg: 'bg-sky-50',    text: 'text-sky-700',    border: 'border-sky-200' },
  Event:    { dot: 'bg-orange-500', bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  Intro:    { dot: 'bg-pink-500',   bg: 'bg-pink-50',   text: 'text-pink-700',   border: 'border-pink-200' },
}

const REL_STRENGTHS: RelationshipStrength[] = ['Cold', 'Warm', 'Active', 'Close']

const DEAL_STAGE_COLORS: Record<string, string> = {
  'Initial Review':     'bg-gray-100 text-gray-600',
  'In Dialogue':        'bg-blue-100 text-blue-700',
  'Management Meeting': 'bg-purple-100 text-purple-700',
  'Due Diligence':      'bg-amber-100 text-amber-700',
  'Heads of Terms':     'bg-emerald-100 text-emerald-700',
  'Completion':         'bg-green-100 text-green-700',
  'Closed Lost':        'bg-red-100 text-red-600',
}

function relativeDate(dateStr: string): string {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 30) return `${days}d ago`
  if (days < 365) return `${Math.floor(days / 30)}mo ago`
  return `${Math.floor(days / 365)}y ago`
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// ---------------------------------------------------------------------------
// Log Interaction Form (inline, collapsible)
// ---------------------------------------------------------------------------
interface LogInteractionFormProps {
  onSave: (interaction: Interaction) => void
  onCancel: () => void
}

function LogInteractionForm({ onSave, onCancel }: LogInteractionFormProps) {
  const [form, setForm] = useState({
    type: 'Meeting' as InteractionType,
    direction: 'out' as 'in' | 'out',
    date: new Date().toISOString().split('T')[0],
    summary: '',
  })

  function handleSave() {
    if (!form.summary.trim()) return
    onSave({
      id: `int_${Date.now()}`,
      date: form.date,
      type: form.type,
      direction: form.direction,
      summary: form.summary.trim(),
    })
  }

  return (
    <div className="bg-white border border-violet-200 rounded-lg p-4 shadow-sm mb-4">
      <h3 className="text-sm font-semibold text-slate-800 mb-3">Log interaction</h3>
      <div className="grid grid-cols-2 gap-3 mb-3">
        {/* Type */}
        <div>
          <label className="block text-xs text-slate-500 mb-1 font-medium">Type</label>
          <div className="flex flex-wrap gap-1.5">
            {INTERACTION_TYPES.map(t => {
              const c = INTERACTION_COLORS[t]
              return (
                <button
                  key={t}
                  onClick={() => setForm(f => ({ ...f, type: t }))}
                  className={`text-xs px-2 py-1 rounded-full border transition-colors ${
                    form.type === t ? `${c.bg} ${c.text} ${c.border}` : 'bg-white border-gray-200 text-slate-500 hover:bg-gray-50'
                  }`}
                >
                  {t}
                </button>
              )
            })}
          </div>
        </div>
        {/* Direction + Date */}
        <div className="space-y-2">
          <div>
            <label className="block text-xs text-slate-500 mb-1 font-medium">Direction</label>
            <div className="flex gap-2">
              {(['out', 'in'] as const).map(d => (
                <button
                  key={d}
                  onClick={() => setForm(f => ({ ...f, direction: d }))}
                  className={`flex items-center gap-1 text-xs px-3 py-1 rounded-full border transition-colors ${
                    form.direction === d ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-gray-200 text-slate-500 hover:bg-gray-50'
                  }`}
                >
                  {d === 'out' ? <><ArrowUp size={10} /> Outbound</> : <><ArrowDown size={10} /> Inbound</>}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1 font-medium">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-violet-400"
            />
          </div>
        </div>
      </div>
      {/* Summary */}
      <div className="mb-3">
        <label className="block text-xs text-slate-500 mb-1 font-medium">Summary</label>
        <textarea
          rows={3}
          value={form.summary}
          onChange={e => setForm(f => ({ ...f, summary: e.target.value }))}
          placeholder="Describe the interaction…"
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
        />
      </div>
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-slate-500 hover:bg-gray-50">
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={!form.summary.trim()}
          className="text-xs px-3 py-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Save interaction
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Interaction Timeline Item
// ---------------------------------------------------------------------------
function InteractionItem({ interaction }: { interaction: Interaction }) {
  const c = INTERACTION_COLORS[interaction.type]
  return (
    <div className={`relative pl-4 border-l-2 ${c.border} pb-4`}>
      <div className={`absolute -left-[5px] top-1 w-2 h-2 rounded-full ${c.dot}`} />
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${c.bg} ${c.text}`}>
              {interaction.type}
            </span>
            <span className="flex items-center gap-0.5 text-xs text-slate-400">
              {interaction.direction === 'out' ? <><ArrowUp size={11} /> Outbound</> : <><ArrowDown size={11} /> Inbound</>}
            </span>
            <span className="text-xs text-slate-400">{formatDate(interaction.date)}</span>
            <span className="text-xs text-slate-300">·</span>
            <span className="text-xs text-slate-400">{relativeDate(interaction.date)}</span>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{interaction.summary}</p>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// PersonDetailPage
// ---------------------------------------------------------------------------
export default function PersonDetailPage() {
  const { personId } = useParams<{ personId: string }>()
  const [localPeople, setLocalPeople] = useState<Person[]>(people)
  const [showLogForm, setShowLogForm] = useState(false)
  const [interactionFilter, setInteractionFilter] = useState<'All' | InteractionType>('All')
  const [editingNotes, setEditingNotes] = useState(false)
  const [notesValue, setNotesValue] = useState('')
  const [editingTags, setEditingTags] = useState(false)
  const [tagsInput, setTagsInput] = useState('')
  const [editingRel, setEditingRel] = useState(false)

  const person = localPeople.find(p => p.id === personId)

  if (!person) {
    return (
      <div className="p-6">
        <Link to="/network" className="flex items-center gap-1 text-sm text-slate-500 hover:text-violet-700 mb-4">
          <ArrowLeft size={16} /> Network
        </Link>
        <p className="text-slate-500">Person not found.</p>
      </div>
    )
  }

  const currentPerson: Person = person

  function updatePerson(updates: Partial<Person>) {
    setLocalPeople(prev => prev.map(p => p.id === currentPerson.id ? { ...p, ...updates } : p))
  }

  function handleLogInteraction(interaction: Interaction) {
    updatePerson({ interactions: [interaction, ...currentPerson.interactions] })
    setShowLogForm(false)
  }

  function handleSaveNotes() {
    updatePerson({ notes: notesValue })
    setEditingNotes(false)
  }

  function handleSaveTags() {
    const newTags = tagsInput.split(',').map(t => t.trim()).filter(Boolean)
    updatePerson({ tags: newTags })
    setEditingTags(false)
  }

  function startEditNotes() {
    setNotesValue(currentPerson.notes ?? '')
    setEditingNotes(true)
  }

  function startEditTags() {
    setTagsInput(currentPerson.tags.join(', '))
    setEditingTags(true)
  }

  const sortedInteractions = [...person.interactions].sort((a, b) => b.date.localeCompare(a.date))
  const filteredInteractions = interactionFilter === 'All'
    ? sortedInteractions
    : sortedInteractions.filter(i => i.type === interactionFilter)

  const introducedBy = person.introducedById ? getPersonById(person.introducedById) : undefined

  return (
    <div className="p-6 max-w-full">
      {/* Back */}
      <Link to="/network" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-violet-700 mb-5 transition-colors">
        <ArrowLeft size={16} /> Network
      </Link>

      {/* Header card */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-5 mb-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold text-slate-900">{person.name}</h1>
            <p className="text-slate-600 text-sm mt-0.5">{person.title} · {person.organisation}</p>

            {/* Type chips */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              {person.types.map(t => (
                <span key={t} className="bg-violet-100 text-violet-700 text-xs px-2 py-0.5 rounded-full">{t}</span>
              ))}
            </div>

            {/* Contact links */}
            <div className="flex items-center gap-4 mt-3">
              {person.email && (
                <a href={`mailto:${person.email}`} className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-600 transition-colors">
                  <Mail size={14} /> {person.email}
                </a>
              )}
              {person.phone && (
                <a href={`tel:${person.phone}`} className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-green-600 transition-colors">
                  <Phone size={14} /> {person.phone}
                </a>
              )}
              {person.linkedin && (
                <a href={person.linkedin} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-sky-600 transition-colors">
                  <Linkedin size={14} /> LinkedIn
                </a>
              )}
            </div>
          </div>

          {/* Right: Relationship + Log button */}
          <div className="flex items-center gap-3">
            {/* Relationship strength editable */}
            <div className="relative">
              <button
                onClick={() => setEditingRel(r => !r)}
                className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg font-medium ${REL_CHIP[person.relationshipStrength]}`}
              >
                <Star size={13} /> {person.relationshipStrength} <ChevronDown size={13} />
              </button>
              {editingRel && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setEditingRel(false)} />
                  <div className="absolute right-0 top-full mt-1 z-20 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[140px]">
                    {REL_STRENGTHS.map(r => (
                      <button
                        key={r}
                        onClick={() => { updatePerson({ relationshipStrength: r }); setEditingRel(false) }}
                        className={`w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-gray-50 ${
                          person.relationshipStrength === r ? 'font-semibold' : ''
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${REL_CHIP[r].split(' ')[0].replace('bg-', 'bg-').replace('100', '400')}`} />
                        {r}
                        {person.relationshipStrength === r && <Check size={12} className="ml-auto text-violet-600" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setShowLogForm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-medium hover:bg-violet-700 transition-colors"
            >
              <MessageSquare size={15} /> Log interaction
            </button>
          </div>
        </div>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">

        {/* Left: Timeline (60%) */}
        <div className="xl:col-span-3">
          {/* Log form */}
          {showLogForm && (
            <LogInteractionForm
              onSave={handleLogInteraction}
              onCancel={() => setShowLogForm(false)}
            />
          )}

          {/* Filter tabs */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg w-fit mb-4">
            {(['All', ...INTERACTION_TYPES] as const).map(f => (
              <button
                key={f}
                onClick={() => setInteractionFilter(f)}
                className={`text-xs px-3 py-1 rounded-md transition-colors ${
                  interactionFilter === f ? 'bg-white shadow-sm text-slate-900 font-medium' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {f}
                {f !== 'All' && (
                  <span className="ml-1 text-slate-400">
                    ({sortedInteractions.filter(i => i.type === f).length})
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Timeline */}
          <div className="space-y-0 pl-2">
            {filteredInteractions.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm bg-white border border-gray-200 rounded-lg">
                No interactions yet.{' '}
                <button onClick={() => setShowLogForm(true)} className="text-violet-600 hover:underline">Log one now.</button>
              </div>
            ) : (
              filteredInteractions.map(interaction => (
                <InteractionItem key={interaction.id} interaction={interaction} />
              ))
            )}
          </div>
        </div>

        {/* Right: Detail panels (40%) */}
        <div className="xl:col-span-2 space-y-4">

          {/* Linked companies */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <Building2 size={14} className="text-slate-400" /> Linked companies
              </h3>
              <button className="flex items-center gap-1 text-xs text-violet-600 hover:text-violet-700">
                <Plus size={12} /> Link company
              </button>
            </div>
            {person.linkedCompanies.length === 0 ? (
              <p className="text-xs text-slate-400">No linked companies.</p>
            ) : (
              <div className="space-y-2">
                {person.linkedCompanies.map((lc, i) => {
                  const co = getCompanyById(lc.companyId)
                  return (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        {co ? (
                          <Link to={`/companies/${lc.companyId}`} className="text-sm font-medium text-slate-800 hover:text-violet-700 truncate block">
                            {co.name}
                          </Link>
                        ) : (
                          <span className="text-sm text-slate-500">{lc.companyId}</span>
                        )}
                        <span className="text-xs text-slate-400">{lc.role}</span>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${
                        lc.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                      }`}>
                        {lc.status === 'active' ? 'Active' : 'Former'}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Linked deals */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <Briefcase size={14} className="text-slate-400" /> Linked deals
              </h3>
              <button className="flex items-center gap-1 text-xs text-violet-600 hover:text-violet-700">
                <Plus size={12} /> Link deal
              </button>
            </div>
            {person.linkedDeals.length === 0 ? (
              <p className="text-xs text-slate-400">No linked deals.</p>
            ) : (
              <div className="space-y-2">
                {person.linkedDeals.map((ld, i) => {
                  const deal = getDealById(ld.dealId)
                  const co = deal ? getCompanyById(deal.companyId) : undefined
                  return (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-slate-800 truncate block">
                          {co?.name ?? ld.dealId}
                        </span>
                        <span className="text-xs text-slate-400">{ld.role}</span>
                      </div>
                      {deal && (
                        <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${DEAL_STAGE_COLORS[deal.stage] ?? 'bg-gray-100 text-gray-600'}`}>
                          {deal.stage}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Relationship notes */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-800">Relationship notes</h3>
              {!editingNotes && (
                <button onClick={startEditNotes} className="text-xs text-slate-400 hover:text-violet-600 flex items-center gap-1">
                  <Edit2 size={12} /> Edit
                </button>
              )}
            </div>
            {editingNotes ? (
              <>
                <textarea
                  rows={4}
                  value={notesValue}
                  onChange={e => setNotesValue(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                  placeholder="Add notes about this relationship…"
                />
                <div className="flex justify-end gap-2 mt-2">
                  <button onClick={() => setEditingNotes(false)} className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-slate-500 hover:bg-gray-50">
                    Cancel
                  </button>
                  <button onClick={handleSaveNotes} className="text-xs px-3 py-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700">
                    Save notes
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-600 leading-relaxed">
                {person.notes ?? <span className="text-slate-400 italic">No notes yet.</span>}
              </p>
            )}
          </div>

          {/* Introduced by */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <h3 className="text-sm font-semibold text-slate-800 mb-2">Introduced by</h3>
            {introducedBy ? (
              <Link to={`/network/${introducedBy.id}`} className="flex items-center gap-2 hover:bg-gray-50 rounded-lg p-1 -m-1 transition-colors">
                <div className="w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center text-xs font-semibold text-violet-700">
                  {introducedBy.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-800">{introducedBy.name}</p>
                  <p className="text-xs text-slate-400">{introducedBy.title} · {introducedBy.organisation}</p>
                </div>
              </Link>
            ) : (
              <button className="text-xs text-violet-600 hover:text-violet-700 hover:underline">
                + Set introducer
              </button>
            )}
          </div>

          {/* Tags */}
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <Tag size={13} className="text-slate-400" /> Tags
              </h3>
              {!editingTags && (
                <button onClick={startEditTags} className="text-xs text-slate-400 hover:text-violet-600 flex items-center gap-1">
                  <Edit2 size={12} /> Edit
                </button>
              )}
            </div>
            {editingTags ? (
              <>
                <input
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  value={tagsInput}
                  onChange={e => setTagsInput(e.target.value)}
                  placeholder="Comma-separated tags…"
                />
                <div className="flex justify-end gap-2 mt-2">
                  <button onClick={() => setEditingTags(false)} className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg text-slate-500 hover:bg-gray-50">
                    <X size={12} className="inline" /> Cancel
                  </button>
                  <button onClick={handleSaveTags} className="text-xs px-3 py-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700">
                    <Check size={12} className="inline mr-1" /> Save
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {person.tags.length > 0 ? person.tags.map(t => (
                  <span key={t} className="bg-slate-100 text-slate-600 text-xs px-2 py-0.5 rounded-full">{t}</span>
                )) : <span className="text-xs text-slate-400">No tags.</span>}
              </div>
            )}
          </div>

          {/* Sector expertise */}
          {person.sectorExpertise && person.sectorExpertise.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-2">Sector expertise</h3>
              <div className="flex flex-wrap gap-1.5">
                {person.sectorExpertise.map(s => (
                  <span key={s} className="bg-amber-50 text-amber-700 border border-amber-200 text-xs px-2 py-0.5 rounded-full">{s}</span>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}

import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Bell, ChevronDown } from 'lucide-react'
import { companies as mockCompanies } from '../data/mockData'
import type { Company } from '../types/index'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function searchCompanies(query: string): Company[] {
  if (!query.trim()) return []
  const q = query.toLowerCase().trim()
  return mockCompanies
    .filter(
      (c: Company) =>
        c.name.toLowerCase().includes(q) ||
        c.companiesHouseNumber.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q),
    )
    .slice(0, 8)
}

// ─── Mock notifications ───────────────────────────────────────────────────────

const NOTIFICATIONS = [
  { id: 'n1', title: 'New filing', body: 'Meridian Software filed accounts', read: false },
  { id: 'n2', title: 'Deal update', body: 'Fortis Compliance moved to Initial Review', read: false },
  { id: 'n3', title: 'Reminder', body: 'Follow-up with James Hartley due tomorrow', read: true },
]

// ─── Component ────────────────────────────────────────────────────────────────

export default function TopBar() {
  const navigate = useNavigate()

  // Search state
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Company[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const searchRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Notifications state
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)
  const unreadCount = NOTIFICATIONS.filter((n) => !n.read).length

  // ── Search logic ────────────────────────────────────────────────────────────

  const handleQueryChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setQuery(val)
    const found = searchCompanies(val)
    setResults(found)
    setSearchOpen(found.length > 0)
    setActiveIndex(-1)
  }, [])

  const handleSelectResult = useCallback(
    (company: Company) => {
      setQuery('')
      setResults([])
      setSearchOpen(false)
      navigate(`/companies/${company.id}`)
    },
    [navigate],
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!searchOpen) return
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => Math.min(i + 1, results.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => Math.max(i - 1, 0))
      } else if (e.key === 'Enter' && activeIndex >= 0) {
        e.preventDefault()
        handleSelectResult(results[activeIndex])
      } else if (e.key === 'Escape') {
        setSearchOpen(false)
        inputRef.current?.blur()
      }
    },
    [searchOpen, results, activeIndex, handleSelectResult],
  )

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <header className="fixed top-0 left-0 right-0 h-14 bg-white border-b border-[#e6ebf1] z-50 flex items-center px-4 gap-4">
      {/* Logo */}
      <button
        onClick={() => navigate('/')}
        className="flex items-center gap-1.5 shrink-0 w-16 justify-center"
        aria-label="Go to home"
      >
        <span className="text-base font-semibold text-[#0a2540] tracking-tight leading-none">
          SB
        </span>
      </button>

      {/* Global search */}
      <div ref={searchRef} className="relative flex-1 flex justify-center">
        <div className="relative w-full max-w-[400px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleQueryChange}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              if (results.length > 0) setSearchOpen(true)
            }}
            placeholder="Search companies..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-slate-100 border border-transparent focus:border-gray-400 focus:bg-white focus:outline-none rounded-lg text-slate-800 placeholder:text-slate-400 transition-colors duration-150"
            aria-label="Search companies"
            aria-expanded={searchOpen}
            aria-controls="search-dropdown"
            role="combobox"
            aria-autocomplete="list"
            aria-activedescendant={activeIndex >= 0 ? `search-result-${activeIndex}` : undefined}
          />

          {/* Search dropdown */}
          {searchOpen && results.length > 0 && (
            <div
              id="search-dropdown"
              role="listbox"
              className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-lg shadow-lg border border-slate-200 overflow-hidden z-50"
            >
              {results.map((company, idx) => (
                <button
                  key={company.id}
                  id={`search-result-${idx}`}
                  role="option"
                  aria-selected={idx === activeIndex}
                  onClick={() => handleSelectResult(company)}
                  className={[
                    'w-full text-left px-4 py-3 flex items-start gap-3',
                    'transition-colors duration-100 group',
                    idx === activeIndex
                      ? 'bg-gray-100'
                      : 'hover:bg-slate-50',
                  ].join(' ')}
                >
                  {/* Company initial avatar */}
                  <span className="w-7 h-7 rounded bg-gray-200 text-gray-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {company.name.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate leading-tight">
                      {company.name}
                    </p>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {company.sector} &middot; {company.location} &middot; {company.companiesHouseNumber}
                    </p>
                  </div>
                  {company.pipelineStatus && (
                    <span className="ml-auto shrink-0 text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full font-medium self-center">
                      {company.pipelineStatus}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right-side controls */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Notification bell */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setNotifOpen((o) => !o)}
            className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors duration-150"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notification dropdown */}
          {notifOpen && (
            <div className="absolute top-full right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-slate-200 overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-800">Notifications</span>
                {unreadCount > 0 && (
                  <span className="text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full font-medium">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {NOTIFICATIONS.map((n) => (
                  <div
                    key={n.id}
                    className={[
                      'px-4 py-3',
                      n.read ? 'bg-white' : 'bg-gray-100',
                    ].join(' ')}
                  >
                    <div className="flex items-start gap-2">
                      {!n.read && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#635bff] mt-1.5 shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-slate-800">{n.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{n.body}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User avatar + team */}
        <div className="flex items-center gap-2 pl-1">
          <div className="w-8 h-8 rounded-full bg-[#0a2540] text-white text-xs font-bold flex items-center justify-center shrink-0 select-none">
            AH
          </div>
          <div className="hidden sm:flex flex-col leading-tight">
            <span className="text-xs font-semibold text-slate-800">Andre Hee</span>
            <span className="text-[11px] text-slate-400">Apex Capital</span>
          </div>
          <ChevronDown size={14} className="text-slate-400 hidden sm:block" />
        </div>
      </div>
    </header>
  )
}

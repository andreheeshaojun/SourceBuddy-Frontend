import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  Search,
  Columns2,
  Users,
  LayoutDashboard,
  Bookmark,
  Settings,
} from 'lucide-react'

interface NavItem {
  label: string
  path: string
  icon: React.ComponentType<{ size?: number; className?: string }>
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Discover',   path: '/discover',   icon: Search },
  { label: 'Compare',    path: '/compare',    icon: Columns2 },
  { label: 'Network',    path: '/network',    icon: Users },
  { label: 'Pipeline',   path: '/pipeline',   icon: LayoutDashboard },
  { label: 'Watchlists', path: '/watchlists', icon: Bookmark },
  { label: 'Settings',   path: '/settings',   icon: Settings },
]

export default function Sidebar() {
  const [expanded, setExpanded] = useState(false)
  const location = useLocation()

  return (
    <aside
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      style={{ width: expanded ? 240 : 64, top: 56, transition: 'width 200ms ease' }}
      className="fixed left-0 bottom-0 bg-slate-900 z-40 flex flex-col overflow-hidden select-none"
    >
      <nav className="flex-1 pt-3 pb-4 flex flex-col gap-1">
        {NAV_ITEMS.map(({ label, path, icon: Icon }) => {
          // Treat /network/* as active for /network, etc.
          const isActive = location.pathname === path || location.pathname.startsWith(path + '/')

          return (
            <NavLink
              key={path}
              to={path}
              className={[
                'relative flex items-center gap-3 mx-2 px-3 py-2.5 rounded-md',
                'transition-colors duration-150 group/item',
                isActive
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100',
              ].join(' ')}
            >
              {/* Active left border indicator */}
              {isActive && (
                <span
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 bg-blue-500 rounded-r-full"
                  aria-hidden="true"
                />
              )}

              <Icon
                size={18}
                className={[
                  'shrink-0 transition-colors duration-150',
                  isActive ? 'text-white' : 'text-slate-400 group-hover/item:text-slate-100',
                ].join(' ')}
              />

              <span
                style={{
                  opacity: expanded ? 1 : 0,
                  maxWidth: expanded ? 160 : 0,
                  transition: 'opacity 150ms ease, max-width 200ms ease',
                }}
                className="whitespace-nowrap text-sm font-medium overflow-hidden"
              >
                {label}
              </span>
            </NavLink>
          )
        })}
      </nav>
    </aside>
  )
}

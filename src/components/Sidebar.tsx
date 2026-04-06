import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  Search,
  Columns2,
  Users,
  LayoutDashboard,
  Bookmark,
  Settings,
  Sparkles,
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
  { label: 'AI',         path: '/ai',         icon: Sparkles },
  { label: 'Settings',   path: '/settings',   icon: Settings },
]

export default function Sidebar() {
  const [expanded, setExpanded] = useState(false)
  const location = useLocation()

  return (
    <aside
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      style={{ width: expanded ? 200 : 56, top: 56, transition: 'width 200ms ease' }}
      className="fixed left-0 bottom-0 bg-[#0a2540] z-40 flex flex-col overflow-hidden select-none"
    >
      <nav className="flex-1 pt-3 pb-4 flex flex-col gap-0.5">
        {NAV_ITEMS.map(({ label, path, icon: Icon }) => {
          const isActive = location.pathname === path || location.pathname.startsWith(path + '/')

          return (
            <NavLink
              key={path}
              to={path}
              className={[
                'relative flex items-center gap-3 mx-2 px-2.5 py-2.5 rounded-md',
                'transition-colors duration-150 group/item',
                isActive
                  ? 'bg-white/10 text-white'
                  : 'text-white/40 hover:bg-white/[0.06] hover:text-white/80',
              ].join(' ')}
            >
              {isActive && (
                <span
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-5 bg-white rounded-r-full"
                  aria-hidden="true"
                />
              )}

              <Icon
                size={16}
                className={[
                  'shrink-0 transition-colors duration-150',
                  isActive ? 'text-white' : 'text-white/40 group-hover/item:text-white/80',
                ].join(' ')}
              />

              <span
                style={{
                  opacity: expanded ? 1 : 0,
                  maxWidth: expanded ? 140 : 0,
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

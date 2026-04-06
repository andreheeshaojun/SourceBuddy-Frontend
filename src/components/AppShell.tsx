import { Outlet } from 'react-router-dom'
import TopBar from './TopBar'
import Sidebar from './Sidebar'

/**
 * AppShell - wraps all authenticated pages.
 *
 * Layout:
 *  ┌────────────────────────────────────────┐
 *  │ TopBar (fixed, h-14, z-50)             │
 *  ├──────┬─────────────────────────────────┤
 *  │      │                                 │
 *  │ Side │  Main content (scrollable)      │
 *  │ bar  │                                 │
 *  │      │                                 │
 *  └──────┴─────────────────────────────────┘
 *
 * Sidebar: 64px collapsed, 240px on hover (transition handled inside Sidebar).
 * Content: margin-left 64px (collapsed width), padding-top 56px (topbar height).
 */
export default function AppShell() {
  return (
    <div className="min-h-screen bg-[#f6f9fc]">
      {/* Fixed top bar */}
      <TopBar />

      {/* Fixed sidebar */}
      <Sidebar />

      {/* Scrollable content area */}
      <main
        className="min-h-screen bg-[#f6f9fc]"
        style={{ marginLeft: 56, paddingTop: 56 }}
      >
        <div className="max-w-[1440px] mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

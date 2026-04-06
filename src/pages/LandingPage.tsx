import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Search, SlidersHorizontal, BarChart3, Users } from 'lucide-react'

// ─── Utilities ────────────────────────────────────────────────────────────────

function FadeIn({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => setVisible(true), delay)
          observer.disconnect()
        }
      },
      { threshold: 0.08 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [delay])

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(22px)',
        transition: `opacity 0.6s cubic-bezier(.16,1,.3,1) ${delay}ms, transform 0.6s cubic-bezier(.16,1,.3,1) ${delay}ms`,
      }}
    >
      {children}
    </div>
  )
}

function AnimatedNumber({ value, suffix = '' }: { value: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [display, setDisplay] = useState('0')
  const [started, setStarted] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started) {
          setStarted(true)
          observer.disconnect()
        }
      },
      { threshold: 0.5 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [started])

  useEffect(() => {
    if (!started) return
    const numericPart = value.replace(/[^0-9.]/g, '')
    const target = parseFloat(numericPart) || 0
    const duration = 1600
    const startTime = Date.now()
    const tick = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Math.round(eased * target)
      setDisplay(`${current.toLocaleString()}${suffix}`)
      if (progress < 1) requestAnimationFrame(tick)
      else setDisplay(value + suffix)
    }
    requestAnimationFrame(tick)
  }, [started, value, suffix])

  return <span ref={ref}>{display}</span>
}

// ─── Navigation ───────────────────────────────────────────────────────────────

function Nav() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-[#e6ebf1] shadow-[0_1px_0_0_rgba(0,0,0,0.04)]'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-8 h-[68px] flex items-center justify-between">
        <span
          className="text-[15px] font-bold tracking-[-0.03em] text-[#0a2540]"
          style={{ letterSpacing: '-0.03em' }}
        >
          Source<span className="text-[#0a2540]">Buddy</span>
        </span>

        <div className="hidden md:flex items-center gap-8">
          <a
            href="#features"
            className="text-[13.5px] text-[#425466] hover:text-[#0a2540] transition-colors duration-200 font-medium"
          >
            Product
          </a>
          <a
            href="#how-it-works"
            className="text-[13.5px] text-[#425466] hover:text-[#0a2540] transition-colors duration-200 font-medium"
          >
            How it works
          </a>
          <Link
            to="/about"
            className="text-[13.5px] text-[#425466] hover:text-[#0a2540] transition-colors duration-200 font-medium"
          >
            About
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/discover"
            className="text-[13.5px] text-[#425466] hover:text-[#0a2540] transition-colors duration-200 font-medium px-3 py-2"
          >
            Sign in
          </Link>
          <Link
            to="/discover"
            className="text-[13.5px] font-semibold bg-[#0a2540] hover:bg-[#0d2f54] text-white px-5 py-2.5 rounded-lg transition-all duration-200 shadow-sm hover:shadow-[0_4px_12px_rgba(10,37,64,0.25)]"
            style={{ letterSpacing: '-0.01em' }}
          >
            Request access
          </Link>
        </div>
      </div>
    </nav>
  )
}

// ─── Product UI Mockup ────────────────────────────────────────────────────────

function ProductMockup() {
  const rows = [
    { name: 'Meridian Group Ltd', sector: 'Manufacturing', rev: '£42.1m', ebitda: '18.4%', status: 'Founder-led' },
    { name: 'Castleford Holdings', sector: 'Business Svcs', rev: '£28.7m', ebitda: '22.1%', status: 'Founder-led' },
    { name: 'Thornton & Partners', sector: 'Distribution', rev: '£61.3m', ebitda: '11.8%', status: 'Family-owned' },
    { name: 'Blackmoor Capital', sector: 'Tech Services', rev: '£19.4m', ebitda: '31.2%', status: 'PE-backed' },
    { name: 'Harwick Industrial', sector: 'Engineering', rev: '£55.6m', ebitda: '14.9%', status: 'Founder-led' },
  ]

  return (
    <div
      className="relative w-full rounded-2xl overflow-hidden border border-[#dde3ee] shadow-[0_20px_80px_rgba(10,37,64,0.14),0_4px_20px_rgba(10,37,64,0.06)]"
      style={{ background: '#f8fafc' }}
    >
      {/* Browser chrome */}
      <div className="bg-[#f1f5f9] border-b border-[#dde3ee] px-4 py-3 flex items-center gap-2">
        <div className="flex gap-1.5">
          <div className="w-3 h-3 rounded-full bg-[#fc685d]" />
          <div className="w-3 h-3 rounded-full bg-[#fdbc40]" />
          <div className="w-3 h-3 rounded-full bg-[#35c759]" />
        </div>
        <div className="flex-1 mx-4">
          <div className="bg-white border border-[#dde3ee] rounded-md px-3 py-1 text-[11px] text-[#8898aa] font-medium max-w-[240px] mx-auto text-center">
            app.sourcebuddy.co.uk/discover
          </div>
        </div>
      </div>

      {/* App UI */}
      <div className="bg-white">
        {/* Top bar */}
        <div className="border-b border-[#e6ebf1] px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-[#f6f9fc] border border-[#e6ebf1] rounded-lg px-3 py-1.5 flex items-center gap-2 w-52">
              <Search className="w-3 h-3 text-[#8898aa]" />
              <span className="text-[11px] text-[#8898aa]">Search 50,000+ companies…</span>
            </div>
            <div className="flex items-center gap-1 bg-[#f6f9fc] border border-[#e6ebf1] rounded-lg px-3 py-1.5 cursor-pointer">
              <SlidersHorizontal className="w-3 h-3 text-[#425466]" />
              <span className="text-[11px] text-[#425466] font-medium">Filters</span>
              <span className="ml-1 bg-[#0a2540] text-white text-[9px] font-bold rounded-full px-1.5 py-0.5 leading-none">3</span>
            </div>
          </div>
          <span className="text-[11px] text-[#8898aa]">4,218 results</span>
        </div>

        {/* Table header */}
        <div className="grid grid-cols-5 px-5 py-2 bg-[#f8fafc] border-b border-[#e6ebf1]">
          {['Company', 'Sector', 'Revenue', 'EBITDA %', 'Ownership'].map(h => (
            <span key={h} className="text-[10px] font-semibold text-[#8898aa] uppercase tracking-wider">{h}</span>
          ))}
        </div>

        {/* Table rows */}
        {rows.map((row, i) => (
          <div
            key={row.name}
            className={`grid grid-cols-5 px-5 py-3 border-b border-[#f0f4f8] hover:bg-[#f8fafc] transition-colors cursor-pointer ${i === 0 ? 'bg-[#fdfeff]' : ''}`}
          >
            <div>
              <p className="text-[12px] font-semibold text-[#0a2540] leading-tight">{row.name}</p>
            </div>
            <span className="text-[11px] text-[#425466] self-center">{row.sector}</span>
            <span className="text-[11px] font-semibold text-[#0a2540] self-center tabular-nums">{row.rev}</span>
            <div className="self-center">
              <span
                className="text-[11px] font-semibold tabular-nums"
                style={{ color: parseFloat(row.ebitda) > 20 ? '#0d9b6c' : '#425466' }}
              >
                {row.ebitda}
              </span>
            </div>
            <div className="self-center">
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  background: row.status === 'Founder-led' ? '#dce8f5' : row.status === 'Family-owned' ? '#fdf4e7' : '#f0fdf4',
                  color: row.status === 'Founder-led' ? '#0a2540' : row.status === 'Family-owned' ? '#b45309' : '#15803d',
                }}
              >
                {row.status}
              </span>
            </div>
          </div>
        ))}

        {/* Bottom bar */}
        <div className="px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-[#0a2540]" />
            <span className="text-[10px] text-[#8898aa]">Live data · Updated 2h ago</span>
          </div>
          <button className="text-[11px] font-semibold text-[#0a2540] flex items-center gap-1 hover:underline">
            Add to pipeline <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

function Hero() {
  return (
    <section className="relative min-h-[100vh] flex flex-col justify-center overflow-hidden bg-white pt-[68px]">
      {/* Gradient orbs */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse 60% 50% at 70% 50%, rgba(10,37,64,0.06) 0%, transparent 60%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse 40% 40% at 10% 80%, rgba(10,37,64,0.04) 0%, transparent 60%)',
        }}
      />

      <div className="relative max-w-[1200px] mx-auto px-8 py-20 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-16 items-center">
          {/* Left — copy */}
          <div>
            <FadeIn>
              <div
                className="inline-flex items-center gap-2 border border-[#e6ebf1] rounded-full px-3.5 py-1.5 mb-8"
                style={{ background: 'rgba(99,91,255,0.04)' }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#0a2540] shrink-0" />
                <span className="text-[12px] font-medium text-[#0a2540]" style={{ letterSpacing: '-0.01em' }}>
                  UK private markets intelligence
                </span>
              </div>
            </FadeIn>

            <FadeIn delay={60}>
              <h1
                className="text-[clamp(2.8rem,4.5vw,4.2rem)] font-extrabold leading-[1.05] text-[#0a2540] mb-6"
                style={{ letterSpacing: '-0.04em' }}
              >
                Find the deals that
                <br />
                <span style={{ color: '#0a2540' }}>never reach</span>
                <br />
                <span
                  className="relative inline-block"
                  style={{
                    background: 'linear-gradient(135deg, #0a2540 0%, #0d2f54 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  the market.
                </span>
              </h1>
            </FadeIn>

            <FadeIn delay={130}>
              <p
                className="text-[17px] text-[#425466] max-w-[440px] mb-10 leading-[1.7]"
                style={{ letterSpacing: '-0.01em' }}
              >
                Screen 50,000+ private UK companies by revenue, margins, and ownership.
                Built for PE and buy-side teams who source off-market.
              </p>
            </FadeIn>

            <FadeIn delay={200}>
              <div className="flex flex-wrap items-center gap-3 mb-12">
                <Link
                  to="/discover"
                  className="group inline-flex items-center gap-2 bg-[#0a2540] hover:bg-[#0d2f54] text-white font-semibold px-6 py-3.5 rounded-lg text-[14px] transition-all duration-200 shadow-[0_2px_8px_rgba(10,37,64,0.2)] hover:shadow-[0_6px_20px_rgba(10,37,64,0.28)]"
                  style={{ letterSpacing: '-0.01em' }}
                >
                  Request access
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#425466] hover:text-[#0a2540] transition-colors duration-200 px-2 py-3.5"
                  style={{ letterSpacing: '-0.01em' }}
                >
                  See how it works
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </FadeIn>

            {/* Social proof */}
            <FadeIn delay={280}>
              <div className="flex items-center gap-4">
                <div className="flex -space-x-2">
                  {['#0a2540', '#1a3a5c', '#425466', '#0d9b6c'].map((c, i) => (
                    <div
                      key={i}
                      className="w-8 h-8 rounded-full border-2 border-white flex items-center justify-center"
                      style={{ background: c }}
                    >
                      <span className="text-[9px] font-bold text-white">
                        {['JW', 'SR', 'MK', 'AT'][i]}
                      </span>
                    </div>
                  ))}
                </div>
                <div>
                  <p
                    className="text-[13px] font-semibold text-[#0a2540]"
                    style={{ letterSpacing: '-0.01em' }}
                  >
                    Trusted by 40+ PE & buy-side teams
                  </p>
                  <p className="text-[12px] text-[#8898aa]">across the UK mid-market</p>
                </div>
              </div>
            </FadeIn>
          </div>

          {/* Right — product mockup */}
          <FadeIn delay={160} className="w-full">
            <ProductMockup />
          </FadeIn>
        </div>
      </div>

      <div aria-hidden className="absolute bottom-0 left-0 right-0 h-px bg-[#e6ebf1]" />
    </section>
  )
}

// ─── Logo bar ─────────────────────────────────────────────────────────────────

function LogoBar() {
  const firms = ['Apex Capital', 'Northern Star PE', 'Aldgate Partners', 'Summit Growth', 'Fairfax & Co.', 'Greybridge Capital']

  return (
    <section className="bg-[#f8fafc] border-b border-[#e6ebf1] py-10 px-8 overflow-hidden">
      <div className="max-w-[1200px] mx-auto">
        <p
          className="text-center text-[11px] font-semibold uppercase tracking-[0.1em] text-[#aab7c4] mb-7"
        >
          Trusted by teams at
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-4">
          {firms.map(firm => (
            <span
              key={firm}
              className="text-[13px] font-bold text-[#c4cdda] hover:text-[#8898aa] transition-colors duration-200"
              style={{ letterSpacing: '-0.02em' }}
            >
              {firm}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Feature blocks (alternating) ────────────────────────────────────────────

function FeatureBlock({
  eyebrow,
  title,
  body,
  visual,
  reverse = false,
  delay = 0,
}: {
  eyebrow: string
  title: string
  body: string
  visual: React.ReactNode
  reverse?: boolean
  delay?: number
}) {
  return (
    <div
      className={`grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center ${
        reverse ? 'lg:[&>*:first-child]:order-2 lg:[&>*:last-child]:order-1' : ''
      }`}
    >
      <FadeIn delay={delay}>
        <div>
          <p
            className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0a2540] mb-4"
          >
            {eyebrow}
          </p>
          <h3
            className="text-[1.75rem] font-extrabold text-[#0a2540] mb-5 leading-[1.15]"
            style={{ letterSpacing: '-0.03em' }}
          >
            {title}
          </h3>
          <p
            className="text-[16px] text-[#425466] leading-[1.75]"
            style={{ letterSpacing: '-0.01em' }}
          >
            {body}
          </p>
        </div>
      </FadeIn>
      <FadeIn delay={delay + 80}>
        {visual}
      </FadeIn>
    </div>
  )
}

function FilterVisual() {
  const filters = [
    { label: 'Revenue', value: '£10m – £100m' },
    { label: 'EBITDA margin', value: '> 15%' },
    { label: 'Ownership', value: 'Founder-led' },
    { label: 'Sector', value: 'Manufacturing, B2B Services' },
    { label: 'Geography', value: 'England & Wales' },
  ]
  return (
    <div className="bg-white rounded-2xl border border-[#e6ebf1] shadow-[0_4px_24px_rgba(10,37,64,0.08)] p-6">
      <div className="flex items-center gap-2 mb-5">
        <SlidersHorizontal className="w-4 h-4 text-[#0a2540]" />
        <span className="text-[13px] font-semibold text-[#0a2540]" style={{ letterSpacing: '-0.02em' }}>
          Active filters
        </span>
        <span className="ml-auto text-[11px] font-semibold text-[#0a2540] bg-[#dce8f5] rounded-full px-2 py-0.5">
          5 applied
        </span>
      </div>
      <div className="space-y-2.5">
        {filters.map(f => (
          <div key={f.label} className="flex items-center justify-between bg-[#f8fafc] rounded-lg px-3.5 py-2.5">
            <span className="text-[12px] text-[#8898aa]">{f.label}</span>
            <span className="text-[12px] font-semibold text-[#0a2540]" style={{ letterSpacing: '-0.01em' }}>
              {f.value}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-5 bg-[#0a2540] rounded-lg py-2.5 text-center cursor-pointer hover:bg-[#0d2f54] transition-colors">
        <span className="text-[13px] font-semibold text-white" style={{ letterSpacing: '-0.01em' }}>
          Show 4,218 results
        </span>
      </div>
    </div>
  )
}

function ProfileVisual() {
  return (
    <div className="bg-white rounded-2xl border border-[#e6ebf1] shadow-[0_4px_24px_rgba(10,37,64,0.08)] p-6">
      <div className="flex items-start gap-4 mb-6 pb-6 border-b border-[#f0f4f8]">
        <div className="w-12 h-12 rounded-xl bg-[#0a2540] flex items-center justify-center shrink-0">
          <span className="text-white font-bold text-[14px]">MG</span>
        </div>
        <div>
          <p className="text-[14px] font-bold text-[#0a2540]" style={{ letterSpacing: '-0.02em' }}>
            Meridian Group Ltd
          </p>
          <p className="text-[12px] text-[#8898aa] mt-0.5">Manufacturing · Leeds, UK · Est. 1987</p>
          <div className="flex gap-2 mt-2">
            <span className="text-[10px] font-semibold text-[#0a2540] bg-[#dce8f5] rounded-full px-2 py-0.5">
              Founder-led
            </span>
            <span className="text-[10px] font-semibold text-[#15803d] bg-[#f0fdf4] rounded-full px-2 py-0.5">
              High margin
            </span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3 mb-5">
        {[
          { label: 'Revenue', val: '£42.1m', trend: '+8.4%' },
          { label: 'EBITDA', val: '£7.7m', trend: '+11.2%' },
          { label: 'FCF', val: '£5.1m', trend: '+6.8%' },
        ].map(s => (
          <div key={s.label} className="bg-[#f8fafc] rounded-xl p-3">
            <p className="text-[10px] text-[#8898aa] mb-1">{s.label}</p>
            <p className="text-[14px] font-bold text-[#0a2540] tabular-nums" style={{ letterSpacing: '-0.02em' }}>
              {s.val}
            </p>
            <p className="text-[10px] font-semibold text-[#0d9b6c] mt-0.5">{s.trend} YoY</p>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Users className="w-3.5 h-3.5 text-[#8898aa]" />
        <span className="text-[12px] text-[#425466]">
          <span className="font-semibold text-[#0a2540]">John Meridian</span>, Founder & CEO · Age 61
        </span>
      </div>
    </div>
  )
}

function PipelineVisual() {
  const stages = [
    { label: 'Prospecting', count: 38, color: '#e6ebf1', text: '#425466' },
    { label: 'Initial contact', count: 14, color: '#dbeafe', text: '#1d4ed8' },
    { label: 'NDA signed', count: 6, color: '#dce8f5', text: '#0a2540' },
    { label: 'In diligence', count: 3, color: '#d1fae5', text: '#059669' },
  ]
  return (
    <div className="bg-white rounded-2xl border border-[#e6ebf1] shadow-[0_4px_24px_rgba(10,37,64,0.08)] p-6">
      <div className="flex items-center gap-2 mb-5">
        <BarChart3 className="w-4 h-4 text-[#0a2540]" />
        <span className="text-[13px] font-semibold text-[#0a2540]" style={{ letterSpacing: '-0.02em' }}>
          Deal pipeline
        </span>
        <span className="ml-auto text-[11px] text-[#8898aa]">61 targets tracked</span>
      </div>
      <div className="space-y-2.5 mb-5">
        {stages.map(s => (
          <div key={s.label} className="flex items-center gap-3">
            <span className="text-[11px] text-[#8898aa] w-28 shrink-0">{s.label}</span>
            <div className="flex-1 bg-[#f8fafc] rounded-full h-6 relative overflow-hidden">
              <div
                className="h-full rounded-full flex items-center pl-2.5 transition-all duration-700"
                style={{
                  width: `${(s.count / 38) * 100}%`,
                  background: s.color,
                }}
              >
                <span className="text-[10px] font-bold" style={{ color: s.text }}>
                  {s.count}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 bg-[#f8fafc] rounded-xl px-3 py-2.5">
        <div className="w-2 h-2 rounded-full bg-[#0d9b6c]" />
        <span className="text-[11px] text-[#425466]">
          <span className="font-semibold text-[#0a2540]">3 new companies</span> match your mandate this week
        </span>
      </div>
    </div>
  )
}

function FeaturesSection() {
  return (
    <section id="features" className="bg-white py-28 px-8">
      <div className="max-w-[1200px] mx-auto space-y-28">
        <FeatureBlock
          eyebrow="Smart screening"
          title="Your mandate. Not the market's."
          body="Build precise filters across 40+ metrics — revenue, EBITDA margins, FCF yield, ownership type, sector, and geography. Surface only the companies that fit your thesis, not thousands of irrelevant hits."
          visual={<FilterVisual />}
          delay={0}
        />
        <FeatureBlock
          eyebrow="Deep company profiles"
          title="Know who you're calling before you dial."
          body="Structured financials, trend data, key people, and filing history in one place. Identify founder age, tenure, and succession signals. No more switching between Companies House, LinkedIn, and spreadsheets."
          visual={<ProfileVisual />}
          reverse
          delay={0}
        />
        <FeatureBlock
          eyebrow="Pipeline management"
          title="From first screen to signed NDA."
          body="Move targets through your deal pipeline, track outreach status, add notes, and share with your team. Get weekly alerts when new companies match your saved mandate."
          visual={<PipelineVisual />}
          delay={0}
        />
      </div>
    </section>
  )
}

// ─── How it works ─────────────────────────────────────────────────────────────

function HowItWorksSection() {
  const steps = [
    {
      n: '01',
      title: 'Define your mandate',
      body: 'Set revenue bands, margin thresholds, sector filters, and ownership criteria. Save your search and let SourceBuddy run it continuously.',
    },
    {
      n: '02',
      title: 'Research targets',
      body: 'Each match comes with structured financials, ownership detail, and trend data. Understand a company in minutes, not hours.',
    },
    {
      n: '03',
      title: 'Build pipeline & outreach',
      body: 'Track companies through your funnel. Get alerted when financial profiles change or new companies enter your mandate.',
    },
  ]

  return (
    <section id="how-it-works" className="bg-[#f8fafc] py-28 px-8">
      <div className="max-w-[1200px] mx-auto">
        <FadeIn>
          <div className="max-w-[520px] mb-16">
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0a2540] mb-4"
            >
              How it works
            </p>
            <h2
              className="text-[2.25rem] font-extrabold text-[#0a2540] leading-[1.1]"
              style={{ letterSpacing: '-0.04em' }}
            >
              From zero to deal flow in a day.
            </h2>
          </div>
        </FadeIn>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step, i) => (
            <FadeIn key={step.n} delay={i * 100}>
              <div className="relative">
                <p
                  className="text-[3.5rem] font-black leading-none mb-5"
                  style={{
                    letterSpacing: '-0.04em',
                    color: '#e6ebf1',
                  }}
                >
                  {step.n}
                </p>
                <h3
                  className="text-[16px] font-bold text-[#0a2540] mb-3"
                  style={{ letterSpacing: '-0.02em' }}
                >
                  {step.title}
                </h3>
                <p className="text-[14px] text-[#425466] leading-[1.7]">
                  {step.body}
                </p>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Stats ────────────────────────────────────────────────────────────────────

function StatsSection() {
  const stats = [
    { value: '50,000', suffix: '+', label: 'Private UK companies indexed' },
    { value: '35', suffix: '+', label: 'Sectors covered' },
    { value: '500', suffix: 'B+', label: 'Total revenue tracked (£)' },
    { value: '7', suffix: 'd', label: 'Data refresh cycle' },
  ]

  return (
    <section className="bg-[#0a2540] py-24 px-8">
      <div className="max-w-[1200px] mx-auto">
        <FadeIn>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-20">
            {stats.map((s, i) => (
              <FadeIn key={s.label} delay={i * 70}>
                <div>
                  <p
                    className="text-[2.8rem] font-black text-white mb-2 tabular-nums"
                    style={{ letterSpacing: '-0.04em' }}
                  >
                    <AnimatedNumber value={s.value} suffix={s.suffix} />
                  </p>
                  <p className="text-[13px] text-[#5a7a9a] leading-snug">{s.label}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </FadeIn>

        <FadeIn delay={200}>
          <div
            className="border border-[#1a3a5c] rounded-2xl px-8 py-10 relative overflow-hidden"
            style={{ background: 'rgba(255,255,255,0.03)' }}
          >
            <div
              aria-hidden
              className="absolute inset-0 pointer-events-none"
              style={{
                background: 'radial-gradient(ellipse 50% 80% at 100% 50%, rgba(10,37,64,0.12) 0%, transparent 60%)',
              }}
            />
            <div className="relative grid grid-cols-1 md:grid-cols-[1fr_auto] gap-8 items-center">
              <div>
                <p
                  className="text-[1.35rem] font-bold text-white leading-snug mb-3"
                  style={{ letterSpacing: '-0.03em' }}
                >
                  "SourceBuddy cut our sourcing time in half. We found 3 platform acquisitions in the first month."
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#1a3a5c] flex items-center justify-center">
                    <span className="text-[11px] font-bold text-[#8898aa]">JW</span>
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-white" style={{ letterSpacing: '-0.01em' }}>
                      James W.
                    </p>
                    <p className="text-[12px] text-[#5a7a9a]">Principal, Apex Capital</p>
                  </div>
                </div>
              </div>
              <div className="hidden md:block">
                <div className="flex flex-col gap-2 items-end">
                  {['3 acquisitions', 'First month', '50% less time'].map(t => (
                    <span
                      key={t}
                      className="text-[11px] font-semibold bg-[#1a3a5c] text-[#8898aa] rounded-full px-3 py-1"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </FadeIn>
      </div>
    </section>
  )
}

// ─── Final CTA ────────────────────────────────────────────────────────────────

function FinalCTA() {
  return (
    <section className="bg-white py-32 px-8">
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-[640px]">
          <FadeIn>
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0a2540] mb-5"
            >
              Get started
            </p>
            <h2
              className="text-[clamp(2rem,4vw,3rem)] font-extrabold text-[#0a2540] mb-6 leading-[1.08]"
              style={{ letterSpacing: '-0.04em' }}
            >
              Stop sourcing from your inbox.
            </h2>
            <p
              className="text-[17px] text-[#425466] mb-10 leading-[1.7]"
              style={{ letterSpacing: '-0.01em' }}
            >
              Join the PE teams building proprietary pipelines in the UK mid-market.
              Request access and we'll be in touch within 24 hours.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/discover"
                className="group inline-flex items-center gap-2 bg-[#0a2540] hover:bg-[#0d2f54] text-white font-semibold px-7 py-3.5 rounded-lg text-[15px] transition-all duration-200 shadow-[0_2px_8px_rgba(10,37,64,0.2)] hover:shadow-[0_8px_24px_rgba(10,37,64,0.25)]"
                style={{ letterSpacing: '-0.01em' }}
              >
                Request access
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#425466] hover:text-[#0a2540] transition-colors duration-200 px-3 py-3.5"
                style={{ letterSpacing: '-0.01em' }}
              >
                Learn about us
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  )
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer className="bg-[#f8fafc] border-t border-[#e6ebf1] py-10 px-8">
      <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-5">
        <span
          className="text-[15px] font-bold text-[#0a2540]"
          style={{ letterSpacing: '-0.03em' }}
        >
          Source<span className="text-[#0a2540]">Buddy</span>
        </span>
        <p className="text-[12px] text-[#aab7c4]">
          &copy; {new Date().getFullYear()} SourceBuddy Ltd. All rights reserved.
        </p>
        <div className="flex gap-7 text-[12px] text-[#8898aa]">
          <a href="#" className="hover:text-[#0a2540] transition-colors duration-200 font-medium">Privacy</a>
          <a href="#" className="hover:text-[#0a2540] transition-colors duration-200 font-medium">Terms</a>
          <a href="#" className="hover:text-[#0a2540] transition-colors duration-200 font-medium">Contact</a>
        </div>
      </div>
    </footer>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="min-h-screen font-sans antialiased">
      <Nav />
      <Hero />
      <LogoBar />
      <FeaturesSection />
      <HowItWorksSection />
      <StatsSection />
      <FinalCTA />
      <Footer />
    </div>
  )
}

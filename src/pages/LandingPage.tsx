import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  Database,
  Target,
  ChevronDown,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react'

// ─── Sticky Nav ──────────────────────────────────────────────────────────────

function Nav() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-slate-900/95 backdrop-blur-md shadow-lg'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <span className="text-xl font-bold tracking-tight text-white">
          Source<span className="text-blue-400">Buddy</span>
        </span>

        {/* Links */}
        <div className="flex items-center gap-8">
          <a
            href="#how-it-works"
            className="text-sm text-slate-300 hover:text-white transition-colors"
          >
            Product
          </a>
          <a
            href="#social-proof"
            className="text-sm text-slate-300 hover:text-white transition-colors"
          >
            About
          </a>
          <Link
            to="/discover"
            className="text-sm text-slate-300 hover:text-white transition-colors"
          >
            Login
          </Link>
          <Link
            to="/discover"
            className="text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg transition-colors"
          >
            Request access
          </Link>
        </div>
      </div>
    </nav>
  )
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

function Hero() {
  return (
    <section className="relative min-h-screen bg-slate-900 flex flex-col items-center justify-center px-6 text-center overflow-hidden">
      {/* Subtle grid overlay */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />

      {/* Glow blob */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] rounded-full bg-blue-600/10 blur-3xl"
      />

      <div className="relative max-w-4xl">
        {/* Eyebrow */}
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-8 rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-300 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4" />
          Purpose-built for private equity
        </div>

        <h1 className="text-[clamp(2.5rem,6vw,4rem)] font-bold leading-tight tracking-tight text-white mb-6">
          Every off-market deal in the UK.{' '}
          <span className="text-blue-400">One search.</span>
        </h1>

        <p className="text-xl text-slate-300 max-w-2xl mx-auto mb-10 leading-relaxed">
          Purpose-built for private equity. Search 50,000+ private UK companies
          by revenue, margins, ownership, and sector — not just the ones brokers
          send you.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/discover"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-8 py-4 rounded-xl text-lg transition-colors shadow-lg shadow-blue-900/40"
          >
            Request access
            <ArrowRight className="w-5 h-5" />
          </Link>
          <a
            href="#how-it-works"
            className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-semibold px-8 py-4 rounded-xl text-lg transition-colors"
          >
            See how it works
          </a>
        </div>
      </div>

      {/* Scroll indicator */}
      <a
        href="#problem"
        aria-label="Scroll down"
        className="absolute bottom-10 left-1/2 -translate-x-1/2 text-slate-500 hover:text-slate-300 transition-colors animate-bounce"
      >
        <ChevronDown className="w-7 h-7" />
      </a>
    </section>
  )
}

// ─── Problem section ──────────────────────────────────────────────────────────

interface ProblemCardProps {
  icon: React.ReactNode
  title: string
  body: string
}

function ProblemCard({ icon, title, body }: ProblemCardProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      <p className="text-slate-500 leading-relaxed">{body}</p>
    </div>
  )
}

function ProblemSection() {
  return (
    <section id="problem" className="bg-white py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-600 mb-3">
            The problem
          </p>
          <h2 className="text-4xl font-bold text-slate-900">
            The deal flow gap no one talks about
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          <ProblemCard
            icon={<Building2 className="w-6 h-6 text-emerald-500" />}
            title="Brokers show you what everyone else sees"
            body="80% of UK mid-market deals are sourced off-market. Start your search before the IM lands."
          />
          <ProblemCard
            icon={<Database className="w-6 h-6 text-emerald-500" />}
            title="Companies House is a filing cabinet, not a search engine"
            body="We index, clean, and structure filings so you can filter by margins, growth, and ownership — not just SIC codes."
          />
          <ProblemCard
            icon={<Target className="w-6 h-6 text-emerald-500" />}
            title="Your CRM tracks deals. It doesn't find them."
            body="It doesn't know the 12,000 founder-led healthcare businesses you haven't spoken to."
          />
        </div>
      </div>
    </section>
  )
}

// ─── Walkthrough / How it works ───────────────────────────────────────────────

interface StepProps {
  number: number
  title: string
  description: string
}

function Step({ number, title, description }: StepProps) {
  return (
    <div className="flex flex-col items-start gap-4">
      <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
        {number}
      </div>
      <div>
        <h3 className="text-lg font-bold text-slate-900 mb-2">{title}</h3>
        <p className="text-slate-500 leading-relaxed">{description}</p>
      </div>
    </div>
  )
}

function WalkthroughSection() {
  return (
    <section id="how-it-works" className="bg-slate-50 py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-600 mb-3">
            How it works
          </p>
          <h2 className="text-4xl font-bold text-slate-900">
            Three steps from idea to outreach
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 relative">
          {/* Connector line (desktop only) */}
          <div
            aria-hidden
            className="hidden md:block absolute top-5 left-[calc(16.67%+20px)] right-[calc(16.67%+20px)] h-px bg-slate-200"
          />

          <Step
            number={1}
            title="Set your filters"
            description="Define your mandate with precision: sector, revenue, EBITDA margins, ownership type, employee count, geography, and more. The filter bar surfaces the companies that match — not hundreds of irrelevant results."
          />
          <Step
            number={2}
            title="Research targets"
            description="Open any company to see structured financials, growth trends, key people, filing history, and comparable peers — all in one place. No more tab-switching between Companies House, LinkedIn, and spreadsheets."
          />
          <Step
            number={3}
            title="Build your pipeline"
            description="Move targets directly onto your Kanban pipeline. Track outreach status, add notes, set reminders, and share opportunities with your team — from first contact to signed NDA."
          />
        </div>
      </div>
    </section>
  )
}

// ─── Social proof ─────────────────────────────────────────────────────────────

function SocialProofSection() {
  const metrics = [
    { value: '50,000+', label: 'Companies indexed' },
    { value: 'Weekly', label: 'Data refresh' },
    { value: '£500B+', label: 'Revenue tracked' },
    { value: '35+', label: 'Sectors covered' },
  ]

  return (
    <section id="social-proof" className="bg-white py-24 px-6">
      <div className="max-w-7xl mx-auto">
        {/* Metric strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-20">
          {metrics.map((m) => (
            <div key={m.label} className="text-center">
              <p className="text-4xl font-bold text-slate-900 mb-1">{m.value}</p>
              <p className="text-sm text-slate-500 uppercase tracking-wide font-medium">
                {m.label}
              </p>
            </div>
          ))}
        </div>

        {/* Trusted-by logos */}
        <div className="text-center mb-10">
          <p className="text-sm text-slate-400 uppercase tracking-widest font-medium mb-8">
            Leading PE firms use SourceBuddy
          </p>
          <div className="flex flex-wrap justify-center gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="w-36 h-12 rounded-lg bg-slate-100 border border-slate-200"
                aria-label={`Partner logo ${i + 1}`}
              />
            ))}
          </div>
        </div>

        {/* Testimonial */}
        <div className="mt-16 max-w-2xl mx-auto">
          <figure className="bg-slate-50 border border-slate-200 rounded-2xl px-8 py-10 text-center">
            <blockquote className="text-xl font-medium text-slate-800 leading-relaxed mb-6">
              "SourceBuddy cut our sourcing time in half. We found 3 platform
              acquisitions in the first month."
            </blockquote>
            <figcaption className="flex items-center justify-center gap-3">
              {/* Avatar placeholder */}
              <div className="w-10 h-10 rounded-full bg-slate-200" />
              <div className="text-left">
                <p className="text-sm font-semibold text-slate-900">James W.</p>
                <p className="text-sm text-slate-500">Principal, Apex Capital</p>
              </div>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}

// ─── Final CTA ────────────────────────────────────────────────────────────────

function FinalCTA() {
  return (
    <section className="bg-slate-900 py-28 px-6 text-center">
      <div className="max-w-2xl mx-auto">
        <h2 className="text-4xl font-bold text-white mb-6 leading-tight">
          Stop sourcing from your inbox.
        </h2>
        <p className="text-slate-400 text-lg mb-10">
          Join the PE teams who find deals before they go to market.
        </p>
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-10 py-4 rounded-xl text-lg transition-colors shadow-lg shadow-blue-900/50"
        >
          Request access
          <ArrowRight className="w-5 h-5" />
        </Link>
      </div>
    </section>
  )
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer className="bg-slate-950 border-t border-slate-800 py-8 px-6">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <span className="text-sm font-bold text-white">
          Source<span className="text-blue-400">Buddy</span>
        </span>
        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} SourceBuddy Ltd. All rights reserved.
        </p>
        <div className="flex gap-6 text-xs text-slate-500">
          <a href="#" className="hover:text-slate-300 transition-colors">Privacy</a>
          <a href="#" className="hover:text-slate-300 transition-colors">Terms</a>
          <a href="#" className="hover:text-slate-300 transition-colors">Contact</a>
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
      <ProblemSection />
      <WalkthroughSection />
      <SocialProofSection />
      <FinalCTA />
      <Footer />
    </div>
  )
}

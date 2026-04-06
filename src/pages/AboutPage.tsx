import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-gray-100 font-sans antialiased">
      {/* Nav */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-[#0a0a0a] border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="text-xl font-bold tracking-tight text-white">
            Source<span className="text-gray-400">Buddy</span>
          </Link>
          <Link
            to="/"
            className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors duration-300"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </Link>
        </div>
      </nav>

      {/* Content */}
      <main className="pt-32 pb-24 px-6">
        <div className="max-w-2xl mx-auto">
          <p className="text-sm font-semibold uppercase tracking-widest text-gray-500 mb-4">
            Founder's Note
          </p>
          <h1 className="text-4xl font-bold text-[#1a1a1a] mb-8 leading-tight">
            Why we built SourceBuddy
          </h1>

          <div className="prose prose-lg text-gray-600 leading-relaxed space-y-6">
            <p>
              The UK mid-market is one of the most active private equity environments in Europe,
              yet the tools available to source deals have barely evolved. Most platforms focus
              on high-growth, VC-backed businesses or public markets data. The 50,000+ private
              companies filing accounts at Companies House every year remain largely invisible
              to the buy-side.
            </p>

            <p>
              We started SourceBuddy because we believed there was a better way.
              A platform that parses, structures, and surfaces private company data so that
              PE teams can find proprietary deal flow without relying on broker introductions.
            </p>

            <p>
              Our mission is simple: make every off-market opportunity in the UK discoverable.
              We want to level the playing field so that the best investors win on conviction,
              not on who they know.
            </p>

            <p>
              We are building this for the analysts, associates, and partners who spend their
              weekends trawling Companies House PDFs. You deserve better tools.
            </p>

            <div className="pt-8 border-t border-gray-200">
              <p className="text-[#1a1a1a] font-semibold">The SourceBuddy Team</p>
              <p className="text-sm text-gray-500">London, 2026</p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-[#0a0a0a] border-t border-white/[0.06] py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-sm font-bold text-white">
            Source<span className="text-gray-400">Buddy</span>
          </span>
          <p className="text-xs text-gray-500">
            &copy; {new Date().getFullYear()} SourceBuddy Ltd. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}

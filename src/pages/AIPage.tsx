import { useState, useRef, useEffect } from 'react'
import { Send, Plus, Search, ChevronRight, Sparkles, FileText, Globe, Layers } from 'lucide-react'

interface Thread {
  id: string
  title: string
  preview: string
  time: string
}

interface Message {
  id: number
  role: 'user' | 'assistant'
  text: string
  timestamp: string
}

const MOCK_THREADS: Thread[] = [
  { id: 't1', title: 'EBITDA margins in healthcare sector', preview: 'What is the average EBITDA...', time: '2h ago' },
  { id: 't2', title: 'Founder-led businesses under £20M', preview: 'Find me companies with...', time: 'Yesterday' },
  { id: 't3', title: 'Industrial M&A comparables', preview: 'Compare Fortis Compliance...', time: '3d ago' },
  { id: 't4', title: 'Owner-managed succession signals', preview: 'Which companies have...', time: '1w ago' },
  { id: 't5', title: 'Technology sector revenue trends', preview: 'Show me year-on-year...', time: '2w ago' },
]

const SUGGESTIONS = [
  { icon: Layers, label: 'Screen companies by EBITDA margin > 15%' },
  { icon: FileText, label: 'Summarise recent filings for Apex Industrials' },
  { icon: Globe, label: 'Find founder-led businesses in Yorkshire' },
  { icon: Sparkles, label: 'Compare mid-market valuations in Technology' },
]

const INITIAL_MESSAGES: Message[] = []

const AI_RESPONSES = [
  "Based on the current dataset, I found 234 companies in the Healthcare sector with EBITDA margins above 15%. The top performers are concentrated in diagnostic services and specialist care. Would you like me to filter further by revenue band or ownership type?",
  "Scanning the database for founder-led businesses in the Technology sector with revenue between £5M–£50M. I'm seeing 847 matches. The median age of these businesses is 14 years, which suggests a significant proportion may be approaching succession events.",
  "Here's a summary of recent Companies House filings for the companies in your watchlist. Three have filed accounts in the last 30 days — Meridian Software, Fortis Compliance, and Apex Industrials. Meridian shows a notable uptick in revenue (+18% YoY).",
  "I've identified 12 companies matching your acquisition mandate: UK-based, manufacturing sector, £10M–£40M revenue, EBITDA margin above 12%, founder-owned. Shall I add these to a new watchlist for your team to review?",
]

function getTime() {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function AIPage() {
  const [activeThread, setActiveThread] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES)
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const counter = useRef(1)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  const handleSend = (text?: string) => {
    const msg = (text ?? input).trim()
    if (!msg) return

    counter.current++
    const userMsg: Message = { id: counter.current, role: 'user', text: msg, timestamp: getTime() }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setIsTyping(true)
    if (!activeThread) setActiveThread('new')

    setTimeout(() => {
      counter.current++
      const aiMsg: Message = {
        id: counter.current,
        role: 'assistant',
        text: AI_RESPONSES[Math.floor(Math.random() * AI_RESPONSES.length)],
        timestamp: getTime(),
      }
      setMessages(prev => [...prev, aiMsg])
      setIsTyping(false)
    }, 1400)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const newThread = () => {
    setActiveThread(null)
    setMessages([])
    setInput('')
    setTimeout(() => inputRef.current?.focus(), 100)
  }

  const filteredThreads = MOCK_THREADS.filter(t =>
    t.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const isEmpty = messages.length === 0

  return (
    <div className="flex h-[calc(100vh-56px)] bg-white">
      {/* Left panel */}
      <aside className="w-64 border-r border-gray-100 flex flex-col shrink-0 bg-white">
        {/* New thread */}
        <div className="p-3 border-b border-gray-100">
          <button
            onClick={newThread}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 rounded-lg hover:bg-gray-50 transition-colors group"
          >
            <Plus size={15} className="text-gray-400 group-hover:text-gray-600" />
            <span className="font-medium">New thread</span>
          </button>
        </div>

        {/* Search threads */}
        <div className="px-3 py-2 border-b border-gray-100">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-300 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search threads"
              className="w-full pl-7 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:border-gray-400 focus:bg-white transition-colors text-gray-600 placeholder:text-gray-300"
            />
          </div>
        </div>

        {/* Thread list */}
        <div className="flex-1 overflow-y-auto py-2">
          <div className="px-3 mb-1">
            <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider px-1">Recent</p>
          </div>
          {filteredThreads.map(thread => (
            <button
              key={thread.id}
              onClick={() => setActiveThread(thread.id)}
              className={`w-full text-left px-4 py-2.5 group transition-colors ${
                activeThread === thread.id ? 'bg-gray-50' : 'hover:bg-gray-50'
              }`}
            >
              <p className="text-sm text-gray-800 truncate leading-snug">{thread.title}</p>
              <p className="text-xs text-gray-400 mt-0.5">{thread.time}</p>
            </button>
          ))}
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {isEmpty ? (
          /* Empty state — centered prompt */
          <div className="flex-1 flex flex-col items-center justify-center px-6 pb-32">
            <div className="w-full max-w-2xl">
              <h1 className="text-2xl font-semibold text-gray-900 mb-1 text-center">
                {getGreeting()}, Andre.
              </h1>
              <p className="text-sm text-gray-400 text-center mb-8">
                Ask anything about UK private markets — companies, financials, sectors, or deal flow.
              </p>

              {/* Input */}
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden focus-within:border-gray-400 focus-within:shadow-md transition-all">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask SourceBuddy..."
                  rows={3}
                  className="w-full px-4 pt-4 pb-2 text-sm text-gray-800 placeholder:text-gray-300 resize-none focus:outline-none bg-transparent"
                />
                <div className="flex items-center justify-between px-3 pb-3">
                  <div className="flex items-center gap-1">
                    <button className="px-2.5 py-1 text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-md transition-colors flex items-center gap-1.5">
                      <FileText size={12} />
                      Select docs
                    </button>
                    <button className="px-2.5 py-1 text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-md transition-colors flex items-center gap-1.5">
                      <Globe size={12} />
                      Web
                    </button>
                  </div>
                  <button
                    onClick={() => handleSend()}
                    disabled={!input.trim()}
                    className="p-1.5 rounded-lg bg-black text-white hover:bg-gray-800 disabled:bg-gray-100 disabled:text-gray-300 transition-colors"
                  >
                    <Send size={13} />
                  </button>
                </div>
              </div>

              {/* Suggestions */}
              <div className="grid grid-cols-2 gap-2 mt-4">
                {SUGGESTIONS.map(({ icon: Icon, label }) => (
                  <button
                    key={label}
                    onClick={() => handleSend(label)}
                    className="flex items-start gap-2.5 px-3.5 py-3 bg-white border border-gray-100 rounded-xl text-left hover:border-gray-300 hover:bg-gray-50 transition-all group"
                  >
                    <Icon size={14} className="text-gray-400 mt-0.5 shrink-0 group-hover:text-gray-600" />
                    <span className="text-xs text-gray-600 leading-snug">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Chat thread */
          <div className="flex-1 overflow-y-auto px-6 py-6">
            <div className="max-w-2xl mx-auto space-y-6">
              {messages.map(msg => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'assistant' && (
                    <div className="w-6 h-6 rounded-full bg-black shrink-0 mr-3 mt-0.5 flex items-center justify-center">
                      <Sparkles size={11} className="text-white" />
                    </div>
                  )}
                  <div className={`max-w-[80%] ${msg.role === 'user' ? 'text-right' : ''}`}>
                    <div
                      className={`inline-block px-4 py-3 rounded-xl text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-gray-900 text-white'
                          : 'bg-gray-50 text-gray-800 border border-gray-100'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <p className="text-[11px] text-gray-300 mt-1 px-1">{msg.timestamp}</p>
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex justify-start">
                  <div className="w-6 h-6 rounded-full bg-black shrink-0 mr-3 mt-0.5 flex items-center justify-center">
                    <Sparkles size={11} className="text-white" />
                  </div>
                  <div className="bg-gray-50 border border-gray-100 px-4 py-3 rounded-xl">
                    <span className="inline-flex gap-1 items-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}

        {/* Input bar (always visible when in a thread) */}
        {!isEmpty && (
          <div className="border-t border-gray-100 px-6 py-4">
            <div className="max-w-2xl mx-auto">
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden focus-within:border-gray-400 focus-within:shadow-md transition-all">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Continue the conversation..."
                  rows={2}
                  className="w-full px-4 pt-3 pb-2 text-sm text-gray-800 placeholder:text-gray-300 resize-none focus:outline-none bg-transparent"
                />
                <div className="flex items-center justify-between px-3 pb-3">
                  <div className="flex items-center gap-1">
                    <button className="px-2.5 py-1 text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-md transition-colors flex items-center gap-1.5">
                      <FileText size={12} />
                      Select docs
                    </button>
                    <button className="px-2.5 py-1 text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-md transition-colors flex items-center gap-1.5">
                      <Globe size={12} />
                      Web
                    </button>
                  </div>
                  <button
                    onClick={() => handleSend()}
                    disabled={!input.trim()}
                    className="p-1.5 rounded-lg bg-black text-white hover:bg-gray-800 disabled:bg-gray-100 disabled:text-gray-300 transition-colors"
                  >
                    <Send size={13} />
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-gray-300 text-center mt-2">
                Press Enter to send &middot; Shift+Enter for new line
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

import { useState, useRef, type ReactElement } from 'react';
import {
  GripVertical, X, Plus, Trash2, Mail, Database, Building2, Sparkles,
  CheckCircle2, Circle, ChevronDown, Send, UserPlus,
} from 'lucide-react';
import { teamMembers as initialTeamMembers, pipelineStageConfigs as initialStageConfigs } from '../data/mockData';
import type { PipelineStageConfig, TeamMember } from '../types/index';
import { useToast, ToastContainer } from '../components/Toast';
import Modal from '../components/Modal';

// ─────────────────────────────────────────────────────────────────────────────
// Colour swatches
// ─────────────────────────────────────────────────────────────────────────────
const STAGE_COLORS = [
  '#6B7280', '#3B82F6', '#8B5CF6', '#F59E0B',
  '#10B981', '#EF4444', '#EC4899', '#0EA5E9',
];

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-6 h-6 rounded-full border-2 border-white shadow ring-1 ring-slate-200 shrink-0 transition-transform hover:scale-110"
        style={{ backgroundColor: value }}
        title="Change colour"
      />
      {open && (
        <div className="absolute top-8 left-0 z-30 bg-white border border-slate-200 rounded-lg shadow-lg p-2 flex gap-1.5">
          {STAGE_COLORS.map(c => (
            <button
              key={c}
              onClick={() => { onChange(c); setOpen(false); }}
              className="w-5 h-5 rounded-full border-2 transition-transform hover:scale-110"
              style={{
                backgroundColor: c,
                borderColor: c === value ? '#1e293b' : 'transparent',
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Pipeline Stages tab
// ─────────────────────────────────────────────────────────────────────────────
function PipelineStagesTab() {
  const { toasts, showToast } = useToast();
  const [stages, setStages] = useState<PipelineStageConfig[]>(
    initialStageConfigs.map(s => ({ ...s }))
  );
  const [deleteModal, setDeleteModal] = useState<{ stage: PipelineStageConfig; dealCount: number } | null>(null);
  const [moveTo, setMoveTo] = useState('');
  const dragIdx = useRef<number | null>(null);

  const updateStage = (id: string, patch: Partial<PipelineStageConfig>) => {
    setStages(prev => prev.map(s => s.id === id ? { ...s, ...patch } : s));
  };

  const addStage = () => {
    const newId = `ps${Date.now()}`;
    setStages(prev => [
      ...prev,
      { id: newId, name: 'New Stage', color: '#6B7280', amberDays: 21, redDays: 42, order: prev.length + 1 },
    ]);
  };

  const requestDelete = (stage: PipelineStageConfig) => {
    if (stages.length <= 2) return;
    // Mock deal count (random seed for demo)
    const dealCount = Math.floor((stage.name.length * 3) % 5);
    setMoveTo(stages.find(s => s.id !== stage.id)?.id || '');
    setDeleteModal({ stage, dealCount });
  };

  const confirmDelete = () => {
    if (!deleteModal) return;
    setStages(prev => {
      const next = prev.filter(s => s.id !== deleteModal.stage.id);
      return next.map((s, i) => ({ ...s, order: i + 1 }));
    });
    showToast(`Stage "${deleteModal.stage.name}" deleted`, 'info');
    setDeleteModal(null);
  };

  const handleDragStart = (idx: number) => { dragIdx.current = idx; };
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx.current === null || dragIdx.current === idx) return;
    setStages(prev => {
      const next = [...prev];
      const [item] = next.splice(dragIdx.current!, 1);
      next.splice(idx, 0, item);
      dragIdx.current = idx;
      return next.map((s, i) => ({ ...s, order: i + 1 }));
    });
  };
  const handleDrop = () => { dragIdx.current = null; };

  return (
    <div>
      <p className="text-sm text-slate-500 mb-5">
        Drag to reorder stages. Set amber and red thresholds (days without activity) to flag stale deals.
      </p>

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {/* Column headers */}
        <div className="grid grid-cols-[32px_32px_1fr_120px_120px_36px] gap-3 px-4 py-2 bg-slate-50 rounded-t-xl">
          <div />
          <div />
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Stage name</div>
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide text-center">Amber (days)</div>
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide text-center">Red (days)</div>
          <div />
        </div>

        {stages.map((stage, idx) => (
          <div
            key={stage.id}
            draggable
            onDragStart={() => handleDragStart(idx)}
            onDragOver={e => handleDragOver(e, idx)}
            onDrop={handleDrop}
            className="grid grid-cols-[32px_32px_1fr_120px_120px_36px] gap-3 items-center px-4 py-3 hover:bg-slate-50/50 transition-colors cursor-grab active:cursor-grabbing group"
          >
            <div className="text-slate-300 group-hover:text-slate-400 transition-colors">
              <GripVertical size={16} />
            </div>
            <ColorPicker
              value={stage.color}
              onChange={color => updateStage(stage.id, { color })}
            />
            <input
              type="text"
              value={stage.name}
              onChange={e => updateStage(stage.id, { name: e.target.value })}
              className="text-sm font-medium text-slate-800 border border-transparent rounded-md px-2 py-1 focus:outline-none focus:border-indigo-400 focus:bg-indigo-50 hover:border-slate-300 hover:bg-white transition-colors bg-transparent"
            />
            <input
              type="number"
              value={stage.amberDays}
              min={0}
              onChange={e => updateStage(stage.id, { amberDays: Number(e.target.value) })}
              className="text-sm text-center border border-slate-200 rounded-md px-2 py-1 text-amber-600 font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 w-full"
            />
            <input
              type="number"
              value={stage.redDays}
              min={0}
              onChange={e => updateStage(stage.id, { redDays: Number(e.target.value) })}
              className="text-sm text-center border border-slate-200 rounded-md px-2 py-1 text-red-600 font-medium focus:outline-none focus:ring-2 focus:ring-red-400 w-full"
            />
            <button
              onClick={() => requestDelete(stage)}
              disabled={stages.length <= 2}
              className="p-1 text-slate-300 hover:text-red-500 transition-colors rounded disabled:opacity-30 disabled:cursor-not-allowed"
              title={stages.length <= 2 ? 'Minimum 2 stages required' : 'Delete stage'}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>

      <button
        onClick={addStage}
        className="mt-3 flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-800 px-3 py-2 rounded-lg hover:bg-indigo-50 transition-colors"
      >
        <Plus size={15} /> Add stage
      </button>

      {/* Delete confirmation modal */}
      <Modal
        isOpen={!!deleteModal}
        onClose={() => setDeleteModal(null)}
        title="Delete stage"
      >
        {deleteModal && (
          <div>
            <p className="text-sm text-slate-700 mb-4">
              Are you sure you want to delete <strong>{deleteModal.stage.name}</strong>?
            </p>
            {deleteModal.dealCount > 0 && (
              <div className="mb-4">
                <p className="text-sm text-slate-600 mb-2">
                  Move {deleteModal.dealCount} deal{deleteModal.dealCount !== 1 ? 's' : ''} to:
                </p>
                <div className="relative">
                  <select
                    value={moveTo}
                    onChange={e => setMoveTo(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm appearance-none pr-8 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {stages
                      .filter(s => s.id !== deleteModal.stage.id)
                      .map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-3 text-slate-400 pointer-events-none" />
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteModal(null)}
                className="px-4 py-2 text-sm text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 text-sm text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ToastContainer toasts={toasts} dismiss={() => {}} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Team tab
// ─────────────────────────────────────────────────────────────────────────────
const ROLE_LABELS: Record<TeamMember['role'], string> = {
  admin: 'Admin',
  member: 'Member',
  viewer: 'Viewer',
};

const ROLE_COLORS: Record<TeamMember['role'], string> = {
  admin: 'text-indigo-700 bg-indigo-50',
  member: 'text-emerald-700 bg-emerald-50',
  viewer: 'text-slate-600 bg-slate-100',
};

function Avatar({ member }: { member: TeamMember }) {
  return (
    <div
      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold shrink-0"
      style={{ backgroundColor: member.avatarColor }}
    >
      {member.avatarInitials}
    </div>
  );
}

function TeamTab() {
  const { toasts, showToast } = useToast();
  const [members, setMembers] = useState<TeamMember[]>(initialTeamMembers.map(m => ({ ...m })));
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMember['role']>('member');

  const updateRole = (id: string, role: TeamMember['role']) => {
    setMembers(prev => prev.map(m => m.id === id ? { ...m, role } : m));
  };

  const removeMember = (id: string) => {
    setMembers(prev => prev.filter(m => m.id !== id));
    showToast('Member removed', 'info');
  };

  const sendInvite = () => {
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      showToast('Please enter a valid email address', 'error');
      return;
    }
    showToast(`Invite sent to ${inviteEmail}`, 'success');
    setInviteEmail('');
    setInviteRole('member');
  };

  return (
    <div>
      {/* Invite form */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 mb-6">
        <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
          <UserPlus size={15} className="text-indigo-500" /> Invite team member
        </h3>
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Email address</label>
            <input
              type="email"
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') sendInvite(); }}
              placeholder="colleague@firm.com"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 placeholder-slate-400"
            />
          </div>
          <div className="w-36">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Role</label>
            <div className="relative">
              <select
                value={inviteRole}
                onChange={e => setInviteRole(e.target.value as TeamMember['role'])}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm appearance-none pr-7 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="admin">Admin</option>
                <option value="member">Member</option>
                <option value="viewer">Viewer</option>
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-2.5 text-slate-400 pointer-events-none" />
            </div>
          </div>
          <button
            onClick={sendInvite}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shrink-0"
          >
            <Send size={13} /> Send invite
          </button>
        </div>
      </div>

      {/* Members table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Member</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Email</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Role</th>
              <th className="px-5 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Actions</th>
            </tr>
          </thead>
          <tbody>
            {members.map(m => (
              <tr key={m.id} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/50 transition-colors">
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Avatar member={m} />
                    <span className="font-medium text-slate-900">{m.name}</span>
                  </div>
                </td>
                <td className="px-5 py-4 text-slate-500">{m.email}</td>
                <td className="px-5 py-4">
                  <div className="relative w-32">
                    <select
                      value={m.role}
                      onChange={e => updateRole(m.id, e.target.value as TeamMember['role'])}
                      className={`w-full text-xs font-medium rounded-full px-3 py-1 appearance-none pr-6 focus:outline-none cursor-pointer ${ROLE_COLORS[m.role]} border-0`}
                    >
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <ChevronDown size={11} className="absolute right-2 top-1.5 pointer-events-none opacity-60" />
                  </div>
                </td>
                <td className="px-5 py-4 text-center">
                  <button
                    onClick={() => removeMember(m.id)}
                    className="p-1.5 text-slate-300 hover:text-red-500 transition-colors rounded-md hover:bg-red-50"
                    title="Remove member"
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ToastContainer toasts={toasts} dismiss={() => {}} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Integrations tab
// ─────────────────────────────────────────────────────────────────────────────
interface IntegrationCard {
  id: string;
  icon: ReactElement;
  title: string;
  subtitle: string;
  description: string;
  status: 'connected' | 'not_connected' | 'coming_soon';
}

const integrationCards: IntegrationCard[] = [
  {
    id: 'email',
    icon: <Mail size={22} className="text-blue-500" />,
    title: 'Email',
    subtitle: 'Outlook / Gmail',
    description: 'Sync email threads with deals and contacts automatically.',
    status: 'not_connected',
  },
  {
    id: 'crm',
    icon: <Database size={22} className="text-violet-500" />,
    title: 'CRM',
    subtitle: 'Salesforce / HubSpot',
    description: 'Bi-directional sync with your existing CRM platform.',
    status: 'not_connected',
  },
  {
    id: 'companies_house',
    icon: <Building2 size={22} className="text-emerald-500" />,
    title: 'Companies House API',
    subtitle: 'UK company data',
    description: 'Fetch filings, officers and financials directly from Companies House.',
    status: 'connected',
  },
  {
    id: 'enrichment',
    icon: <Sparkles size={22} className="text-slate-400" />,
    title: 'Data Enrichment',
    subtitle: 'Automated enrichment',
    description: 'Enrich company profiles with firmographic and financial data.',
    status: 'coming_soon',
  },
];

const STATUS_BADGE: Record<IntegrationCard['status'], ReactElement> = {
  connected: (
    <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Connected
    </span>
  ),
  not_connected: (
    <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded-full">
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" /> Not connected
    </span>
  ),
  coming_soon: (
    <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400 bg-slate-50 px-2 py-1 rounded-full border border-dashed border-slate-200">
      Coming soon
    </span>
  ),
};

function IntegrationsTab() {
  const { toasts, showToast } = useToast();

  return (
    <div>
      <p className="text-sm text-slate-500 mb-6">Connect SourceBuddy with your existing tools and data providers.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {integrationCards.map(card => (
          <div
            key={card.id}
            className={`bg-white rounded-xl border p-5 flex flex-col gap-4 ${card.status === 'coming_soon' ? 'opacity-60 border-slate-100' : 'border-slate-200'}`}
          >
            <div className="flex items-start justify-between">
              <div className="p-2.5 bg-slate-50 rounded-xl">{card.icon}</div>
              {STATUS_BADGE[card.status]}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">{card.title}</p>
              <p className="text-xs text-slate-500 mb-1">{card.subtitle}</p>
              <p className="text-xs text-slate-500 leading-relaxed">{card.description}</p>
            </div>
            <div className="mt-auto">
              {card.status === 'connected' ? (
                <button
                  onClick={() => showToast(`Managing ${card.title} integration…`, 'info')}
                  className="w-full text-sm font-medium text-slate-700 border border-slate-300 rounded-lg py-1.5 hover:bg-slate-50 transition-colors"
                >
                  Manage
                </button>
              ) : card.status === 'not_connected' ? (
                <button
                  onClick={() => showToast(`${card.title} connection not yet implemented`, 'info')}
                  className="w-full text-sm font-medium text-white bg-indigo-600 rounded-lg py-1.5 hover:bg-indigo-700 transition-colors"
                >
                  Connect
                </button>
              ) : (
                <button
                  disabled
                  className="w-full text-sm font-medium text-slate-400 border border-dashed border-slate-200 rounded-lg py-1.5 cursor-not-allowed"
                >
                  Coming soon
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      <ToastContainer toasts={toasts} dismiss={() => {}} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main page
// ─────────────────────────────────────────────────────────────────────────────
type Tab = 'pipeline' | 'team' | 'integrations';

const TABS: { id: Tab; label: string }[] = [
  { id: 'pipeline', label: 'Pipeline Stages' },
  { id: 'team', label: 'Team' },
  { id: 'integrations', label: 'Integrations' },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('pipeline');

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Settings</h1>
      <p className="text-slate-500 text-sm mb-6">Manage pipeline stages, team members, and integrations.</p>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-slate-200 mb-7">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeTab === tab.id
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'pipeline' && <PipelineStagesTab />}
      {activeTab === 'team' && <TeamTab />}
      {activeTab === 'integrations' && <IntegrationsTab />}
    </div>
  );
}

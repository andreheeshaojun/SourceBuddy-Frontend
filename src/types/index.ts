export type Sector =
  // Technology
  | 'Technology - Software'
  | 'Technology - Hardware & Semiconductors'
  | 'Technology - Telecommunications'
  | 'Technology - Media & Digital Content'
  // Financials
  | 'Financials - Banking & Lending'
  | 'Financials - Asset Management'
  | 'Financials - Insurance & Pensions'
  | 'Financials - Capital Markets & Brokerages'
  // Healthcare
  | 'Healthcare - Pharma & Biotech'
  | 'Healthcare - Healthcare Services'
  | 'Healthcare - Medical Devices & Equipment'
  | 'Healthcare - Care & Social Services'
  // Consumer
  | 'Consumer - Food & Beverage'
  | 'Consumer - Retail & E-commerce'
  | 'Consumer - Leisure & Hospitality'
  | 'Consumer - Consumer Products'
  | 'Consumer - Personal Services'
  | 'Consumer - Education'
  // Business Services
  | 'Business Services - Professional Services'
  | 'Business Services - Staffing & HR'
  | 'Business Services - Marketing & Communications'
  | 'Business Services - Facilities & Support Services'
  // Industrial
  | 'Industrial - Engineering & Manufacturing'
  | 'Industrial - Chemicals & Materials'
  | 'Industrial - Aerospace & Defence'
  | 'Industrial - Automotive & Transport Equipment'
  | 'Industrial - Construction'
  // Real Assets
  | 'Real Assets - Real Estate'
  | 'Real Assets - Energy'
  | 'Real Assets - Infrastructure & Utilities'
  | 'Real Assets - Agriculture & Natural Resources'
  // Public Services
  | 'Public Services - Public Administration & Defence';

export type OwnershipType = 'Founder-led' | 'Family-owned' | 'PE-backed' | 'Corporate' | 'Other';

export type UKRegion =
  | 'London'
  | 'South East'
  | 'South West'
  | 'East of England'
  | 'East Midlands'
  | 'West Midlands'
  | 'Yorkshire'
  | 'North West'
  | 'North East'
  | 'Scotland'
  | 'Wales'
  | 'Northern Ireland';

export type PipelineStage =
  | 'Initial Review'
  | 'In Dialogue'
  | 'Management Meeting'
  | 'Due Diligence'
  | 'Heads of Terms'
  | 'Completion'
  | 'Closed Lost';

export interface FinancialYear {
  year: number;
  revenue: number; // £000s
  revenueGrowth?: number; // %
  cogs: number;
  grossProfit: number;
  grossMargin: number; // %
  grossProfitGrowth?: number; // %
  ebitda: number;
  ebitdaMargin: number; // %
  ebitdaGrowth?: number; // %
  netProfit: number;
  fcf: number;
  cashConversion: number; // % FCF/EBITDA
  totalAssets: number;
  totalLiabilities: number;
  netAssets: number;
}

export interface SectorKPIs {
  // SaaS/Software
  arr?: number;
  arrGrowth?: number;
  ndr?: number;
  gdr?: number;
  ruleOf40?: number;
  churn?: number;
  cac?: number;
  ltv?: number;
  ltvCac?: number;
  magicNumber?: number;
  paybackMonths?: number;
  recurringRevenuePct?: number;
  // IT Services
  revenuePerEmployee?: number;
  contractRenewalPct?: number;
  // Healthcare Services
  revenuePerSite?: number;
  occupancy?: number;
  nhsMix?: number;
  staffCostRatio?: number;
  // Pharma/Medtech
  rdPct?: number;
  pipelineStage?: string;
  patentExpiry?: number;
  // Banking
  nim?: number;
  cet1?: number;
  costToIncome?: number;
  nplRatio?: number;
  roe?: number;
  // Insurance
  combinedRatio?: number;
  lossRatio?: number;
  gwp?: number;
  solvencyRatio?: number;
  // Wealth/AM
  aum?: number;
  aumGrowth?: number;
  revenuePerAumBps?: number;
  netFlows?: number;
  // Business Services
  clientRetention?: number;
  // Industrials
  capexRevenue?: number;
  assetTurnover?: number;
  orderBook?: number;
  // Retail
  lflGrowth?: number;
  onlineMix?: number;
  storeCount?: number;
  // F&B/Brands
  brandCount?: number;
  distributionPoints?: number;
  // Energy
  capacityMw?: number;
  utilisation?: number;
  revenuePerMw?: number;
  contractBacklog?: number;
  // Real Estate
  noi?: number;
  noiMargin?: number;
  wault?: number;
  // Education
  revenuePerStudent?: number;
  enrolmentGrowth?: number;
  completionRate?: number;
  regulatedPct?: number;
  // Shared
  grossMargin?: number;
}

export interface KeyContact {
  id: string;
  name: string;
  title: string;
  linkedin?: string;
  email?: string;
  inNetwork?: boolean;
  relationshipStrength?: RelationshipStrength;
  personId?: string;
}

export interface Company {
  id: string;
  name: string;
  sector: Sector;
  region: UKRegion;
  location: string; // city
  ownership: OwnershipType;
  yearFounded: number;
  companiesHouseNumber: string;
  lastFilingDate: string;
  website?: string;
  description: string;
  employees: number;
  financials: FinancialYear[]; // newest first
  sectorKPIs: SectorKPIs;
  sectorKPIHistory?: Array<{ year: number } & SectorKPIs>;
  keyContacts: KeyContact[];
  pipelineStatus?: PipelineStage;
  dealId?: string;
  watchlisted?: boolean;
}

export type RelationshipStrength = 'Cold' | 'Warm' | 'Active' | 'Close';

export type PersonType = 'Operator' | 'Investor' | 'Advisor' | 'Intermediary' | 'Founder-Owner' | 'Board member' | 'Industry expert';

export type InteractionType = 'Email' | 'Call' | 'Meeting' | 'LinkedIn' | 'Event' | 'Intro';

export interface Interaction {
  id: string;
  date: string;
  type: InteractionType;
  direction: 'in' | 'out';
  summary: string;
  linkedDealId?: string;
  linkedCompanyId?: string;
}

export interface LinkedCompany {
  companyId: string;
  role: string;
  status: 'active' | 'former';
}

export interface LinkedDeal {
  dealId: string;
  role: string;
}

export interface Person {
  id: string;
  name: string;
  title: string;
  organisation: string;
  email?: string;
  phone?: string;
  linkedin?: string;
  types: PersonType[];
  relationshipStrength: RelationshipStrength;
  linkedCompanies: LinkedCompany[];
  linkedDeals: LinkedDeal[];
  tags: string[];
  introducedById?: string;
  interactions: Interaction[];
  notes?: string;
  sectorExpertise?: string[];
  region?: UKRegion;
}

export interface Organisation {
  id: string;
  name: string;
  type: string;
  memberIds: string[];
}

export interface DealActivity {
  id: string;
  date: string;
  type: 'note' | 'email' | 'meeting' | 'call' | 'stage_change' | 'document';
  description: string;
  userId?: string;
  linkedPersonId?: string;
}

export interface DealTask {
  id: string;
  title: string;
  assigneeId?: string;
  dueDate?: string;
  completed: boolean;
}

export interface DealDocument {
  id: string;
  name: string;
  uploadDate: string;
  size: string;
}

export interface DealLinkedPerson {
  personId: string;
  role: string;
}

export interface Deal {
  id: string;
  companyId: string;
  stage: PipelineStage;
  assignedTo: string[];
  priority: 'Low' | 'Medium' | 'High';
  estimatedEV?: number; // £M
  createdAt: string;
  updatedAt: string;
  stageChangedAt: string;
  firstContactDate?: string;
  activities: DealActivity[];
  tasks: DealTask[];
  documents: DealDocument[];
  linkedPeople: DealLinkedPerson[];
}

export interface SavedSearch {
  id: string;
  name: string;
  filters: Record<string, unknown>;
  matchCount: number;
  createdAt: string;
  alertEnabled: boolean;
}

export interface Watchlist {
  id: string;
  name: string;
  companyIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'member' | 'viewer';
  avatarInitials: string;
  avatarColor: string;
}

export interface PipelineStageConfig {
  id: string;
  name: string;
  color: string;
  amberDays: number;
  redDays: number;
  order: number;
}

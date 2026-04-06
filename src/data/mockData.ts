import type {
  Company,
  Person,
  Organisation,
  Deal,
  TeamMember,
  Watchlist,
  SavedSearch,
  PipelineStageConfig,
  FinancialYear,
  SectorKPIs,
  KeyContact,
  Sector,
  UKRegion,
  OwnershipType,
  PipelineStage,
  DealActivity,
  DealTask,
  DealDocument,
} from '../types/index';

// ---------------------------------------------------------------------------
// Deterministic pseudo-random helpers (seeded by index)
// ---------------------------------------------------------------------------
function seededRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function pick<T>(arr: T[], r: () => number): T {
  return arr[Math.floor(r() * arr.length)];
}

function randInt(min: number, max: number, r: () => number): number {
  return Math.floor(r() * (max - min + 1)) + min;
}

function randFloat(min: number, max: number, r: () => number, dp = 1): number {
  return parseFloat((r() * (max - min) + min).toFixed(dp));
}

// ---------------------------------------------------------------------------
// Team Members
// ---------------------------------------------------------------------------
export const teamMembers: TeamMember[] = [
  { id: 'tm1', name: 'James Whitfield',   email: 'j.whitfield@apexpe.com',   role: 'admin',  avatarInitials: 'JW', avatarColor: '#4F46E5' },
  { id: 'tm2', name: 'Sophie Chen',       email: 's.chen@apexpe.com',        role: 'admin',  avatarInitials: 'SC', avatarColor: '#7C3AED' },
  { id: 'tm3', name: 'Marcus Reid',       email: 'm.reid@apexpe.com',        role: 'member', avatarInitials: 'MR', avatarColor: '#059669' },
  { id: 'tm4', name: 'Priya Sharma',      email: 'p.sharma@apexpe.com',      role: 'member', avatarInitials: 'PS', avatarColor: '#DC2626' },
  { id: 'tm5', name: 'Tom Hargreaves',    email: 't.hargreaves@apexpe.com',  role: 'member', avatarInitials: 'TH', avatarColor: '#D97706' },
  { id: 'tm6', name: 'Laura Fitzpatrick', email: 'l.fitzpatrick@apexpe.com', role: 'member', avatarInitials: 'LF', avatarColor: '#0891B2' },
  { id: 'tm7', name: 'Ben Okafor',        email: 'b.okafor@apexpe.com',      role: 'viewer', avatarInitials: 'BO', avatarColor: '#65A30D' },
  { id: 'tm8', name: 'Natasha Ivanova',   email: 'n.ivanova@apexpe.com',     role: 'viewer', avatarInitials: 'NI', avatarColor: '#9333EA' },
];

// ---------------------------------------------------------------------------
// Pipeline Stage Configs
// ---------------------------------------------------------------------------
export const pipelineStageConfigs: PipelineStageConfig[] = [
  { id: 'ps1', name: 'Initial Review',      color: '#6B7280', amberDays: 14, redDays: 30, order: 1 },
  { id: 'ps2', name: 'In Dialogue',         color: '#3B82F6', amberDays: 21, redDays: 45, order: 2 },
  { id: 'ps3', name: 'Management Meeting',  color: '#8B5CF6', amberDays: 21, redDays: 42, order: 3 },
  { id: 'ps4', name: 'Due Diligence',       color: '#F59E0B', amberDays: 30, redDays: 60, order: 4 },
  { id: 'ps5', name: 'Heads of Terms',      color: '#10B981', amberDays: 14, redDays: 28, order: 5 },
  { id: 'ps6', name: 'Completion',          color: '#059669', amberDays: 21, redDays: 42, order: 6 },
  { id: 'ps7', name: 'Closed Lost',         color: '#EF4444', amberDays:  0, redDays:  0, order: 7 },
];

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------
const regions: UKRegion[] = [
  'London', 'London', 'London', 'London',
  'South East', 'South East', 'South East',
  'South West',
  'East of England',
  'East Midlands',
  'West Midlands', 'West Midlands',
  'Yorkshire',
  'North West', 'North West',
  'North East',
  'Scotland', 'Scotland',
  'Wales',
  'Northern Ireland',
];

const regionCities: Record<UKRegion, string[]> = {
  'London':           ['London'],
  'South East':       ['Reading', 'Oxford', 'Brighton', 'Guildford', 'Milton Keynes', 'Southampton'],
  'South West':       ['Bristol', 'Bath', 'Exeter', 'Plymouth', 'Cheltenham'],
  'East of England':  ['Cambridge', 'Norwich', 'Ipswich', 'Peterborough', 'Luton'],
  'East Midlands':    ['Nottingham', 'Leicester', 'Derby', 'Lincoln', 'Northampton'],
  'West Midlands':    ['Birmingham', 'Coventry', 'Wolverhampton', 'Stoke-on-Trent'],
  'Yorkshire':        ['Leeds', 'Sheffield', 'Bradford', 'Hull', 'York', 'Harrogate'],
  'North West':       ['Manchester', 'Liverpool', 'Preston', 'Blackburn', 'Chester'],
  'North East':       ['Newcastle', 'Sunderland', 'Middlesbrough', 'Durham'],
  'Scotland':         ['Edinburgh', 'Glasgow', 'Aberdeen', 'Dundee', 'Inverness'],
  'Wales':            ['Cardiff', 'Swansea', 'Newport', 'Wrexham'],
  'Northern Ireland': ['Belfast', 'Derry', 'Lisburn'],
};

const ownerships: OwnershipType[] = ['Founder-led', 'Founder-led', 'Founder-led', 'Family-owned', 'PE-backed', 'Corporate', 'Other'];

const founderSurnames = [
  'Harrison','Clarke','Patel','Thompson','Williams','Davies','Evans','Wilson',
  'Taylor','Brown','Hughes','Roberts','Walker','Wright','Green','Hall','Wood',
  'Jackson','Baker','Mitchell','Stewart','Morgan','Scott','Murray','Ahmed',
  'Khan','Singh','Sharma','Gupta','Nair','MacDonald','Campbell','Fraser',
  'Kaur','Rahman','Ali','Hassan','Chen','Zhang','Liu',
];

const firstNames = [
  'James','Sarah','Michael','Emma','David','Laura','Robert','Helen','Andrew','Rachel',
  'Thomas','Nicola','Christopher','Amanda','Matthew','Clare','Richard','Joanne','William','Victoria',
  'Rajesh','Priya','Arjun','Neha','Mohammed','Fatima','Ali','Zara','Kevin','Tracey',
  'Jonathan','Susan','Peter','Karen','Stephen','Jane','Mark','Michelle','Paul','Lisa',
  'Patrick','Siobhan','Callum','Fiona','Hamish','Morag','Gareth','Sioned','Liam','Aoife',
];

// ---------------------------------------------------------------------------
// Sector distributions (200 slots)
// ---------------------------------------------------------------------------
const sectorSlots: Sector[] = [
  ...Array(12).fill('Technology - Software'                        as Sector),
  ...Array(6).fill('Technology - Hardware & Semiconductors'         as Sector),
  ...Array(6).fill('Technology - Telecommunications'                as Sector),
  ...Array(6).fill('Technology - Media & Digital Content'           as Sector),
  ...Array(6).fill('Financials - Banking & Lending'                 as Sector),
  ...Array(6).fill('Financials - Asset Management'                  as Sector),
  ...Array(6).fill('Financials - Insurance & Pensions'              as Sector),
  ...Array(4).fill('Financials - Capital Markets & Brokerages'      as Sector),
  ...Array(8).fill('Healthcare - Pharma & Biotech'                  as Sector),
  ...Array(10).fill('Healthcare - Healthcare Services'              as Sector),
  ...Array(4).fill('Healthcare - Medical Devices & Equipment'       as Sector),
  ...Array(6).fill('Healthcare - Care & Social Services'            as Sector),
  ...Array(6).fill('Consumer - Food & Beverage'                     as Sector),
  ...Array(8).fill('Consumer - Retail & E-commerce'                 as Sector),
  ...Array(6).fill('Consumer - Leisure & Hospitality'               as Sector),
  ...Array(4).fill('Consumer - Consumer Products'                   as Sector),
  ...Array(3).fill('Consumer - Personal Services'                   as Sector),
  ...Array(4).fill('Consumer - Education'                           as Sector),
  ...Array(10).fill('Business Services - Professional Services'     as Sector),
  ...Array(6).fill('Business Services - Staffing & HR'              as Sector),
  ...Array(4).fill('Business Services - Marketing & Communications' as Sector),
  ...Array(6).fill('Business Services - Facilities & Support Services' as Sector),
  ...Array(10).fill('Industrial - Engineering & Manufacturing'      as Sector),
  ...Array(4).fill('Industrial - Chemicals & Materials'             as Sector),
  ...Array(4).fill('Industrial - Aerospace & Defence'               as Sector),
  ...Array(3).fill('Industrial - Automotive & Transport Equipment'  as Sector),
  ...Array(4).fill('Industrial - Construction'                      as Sector),
  ...Array(4).fill('Real Assets - Real Estate'                      as Sector),
  ...Array(6).fill('Real Assets - Energy'                           as Sector),
  ...Array(4).fill('Real Assets - Infrastructure & Utilities'       as Sector),
  ...Array(3).fill('Real Assets - Agriculture & Natural Resources'  as Sector),
  ...Array(2).fill('Public Services - Public Administration & Defence' as Sector),
];

// ---------------------------------------------------------------------------
// Margin / growth profiles by sector
// ---------------------------------------------------------------------------
const sectorMarginProfiles: Record<string, { ebitda: [number,number]; gross: [number,number]; growthRate: [number,number] }> = {
  'Technology - Software':                          { ebitda:[5,28],   gross:[68,88], growthRate:[20,60] },
  'Technology - Hardware & Semiconductors':          { ebitda:[8,20],   gross:[35,55], growthRate:[5,20]  },
  'Technology - Telecommunications':                 { ebitda:[15,30],  gross:[45,65], growthRate:[3,15]  },
  'Technology - Media & Digital Content':             { ebitda:[10,25],  gross:[50,75], growthRate:[10,35] },
  'Financials - Banking & Lending':                  { ebitda:[18,35],  gross:[60,80], growthRate:[5,18]  },
  'Financials - Asset Management':                   { ebitda:[20,38],  gross:[55,75], growthRate:[8,22]  },
  'Financials - Insurance & Pensions':               { ebitda:[10,22],  gross:[22,40], growthRate:[5,15]  },
  'Financials - Capital Markets & Brokerages':       { ebitda:[15,30],  gross:[50,70], growthRate:[5,20]  },
  'Healthcare - Pharma & Biotech':                   { ebitda:[5,20],   gross:[55,82], growthRate:[10,35] },
  'Healthcare - Healthcare Services':                { ebitda:[10,22],  gross:[35,55], growthRate:[5,18]  },
  'Healthcare - Medical Devices & Equipment':        { ebitda:[12,25],  gross:[50,70], growthRate:[8,25]  },
  'Healthcare - Care & Social Services':             { ebitda:[8,18],   gross:[30,50], growthRate:[3,12]  },
  'Consumer - Food & Beverage':                      { ebitda:[8,20],   gross:[42,65], growthRate:[5,25]  },
  'Consumer - Retail & E-commerce':                  { ebitda:[5,15],   gross:[38,58], growthRate:[2,15]  },
  'Consumer - Leisure & Hospitality':                { ebitda:[8,20],   gross:[40,60], growthRate:[5,18]  },
  'Consumer - Consumer Products':                    { ebitda:[10,22],  gross:[45,65], growthRate:[5,20]  },
  'Consumer - Personal Services':                    { ebitda:[10,20],  gross:[40,60], growthRate:[5,15]  },
  'Consumer - Education':                            { ebitda:[8,20],   gross:[35,58], growthRate:[5,18]  },
  'Business Services - Professional Services':       { ebitda:[12,24],  gross:[38,62], growthRate:[8,22]  },
  'Business Services - Staffing & HR':               { ebitda:[5,15],   gross:[20,35], growthRate:[5,20]  },
  'Business Services - Marketing & Communications':  { ebitda:[10,22],  gross:[40,65], growthRate:[8,25]  },
  'Business Services - Facilities & Support Services':{ ebitda:[8,18],  gross:[25,45], growthRate:[3,12]  },
  'Industrial - Engineering & Manufacturing':        { ebitda:[8,18],   gross:[20,40], growthRate:[3,15]  },
  'Industrial - Chemicals & Materials':              { ebitda:[10,22],  gross:[30,50], growthRate:[3,12]  },
  'Industrial - Aerospace & Defence':                { ebitda:[10,20],  gross:[25,45], growthRate:[3,12]  },
  'Industrial - Automotive & Transport Equipment':   { ebitda:[6,15],   gross:[20,38], growthRate:[2,10]  },
  'Industrial - Construction':                       { ebitda:[5,14],   gross:[15,30], growthRate:[2,12]  },
  'Real Assets - Real Estate':                       { ebitda:[40,65],  gross:[60,80], growthRate:[3,12]  },
  'Real Assets - Energy':                            { ebitda:[30,55],  gross:[55,80], growthRate:[10,30] },
  'Real Assets - Infrastructure & Utilities':        { ebitda:[20,40],  gross:[40,65], growthRate:[3,10]  },
  'Real Assets - Agriculture & Natural Resources':   { ebitda:[8,20],   gross:[30,50], growthRate:[2,10]  },
  'Public Services - Public Administration & Defence':{ ebitda:[5,12],  gross:[20,35], growthRate:[1,5]   },
};

// ---------------------------------------------------------------------------
// Company name generation
// ---------------------------------------------------------------------------
const sectorNameWords: Record<string, [string[], string[]]> = {
  'Technology - Software':                          [['CloudCore','Apex','Vertex','Nexus','Prism','Beacon','Catalyst','Orbit','Pulse','Helix','Cipher','Flux','Lattice','Stratum','Zephyr'],['Systems','Solutions','Technologies','Labs','Digital','Software','Platforms','Analytics','AI','Dynamics']],
  'Technology - Hardware & Semiconductors':          [['ChipWorks','Silicon','Quantum','Photon','Circuit','Nanotech','Vertex'],['Electronics','Semiconductor','Components','Hardware','Devices','Tech']],
  'Technology - Telecommunications':                 [['NetCore','Synapse','Horizon','FibreLink','WavePoint','Relay'],['Telecom','Communications','Networks','Broadband','Connect','Mobile']],
  'Technology - Media & Digital Content':             [['Pixel','Narrative','Canvas','Spotlight','Signal','Anthem'],['Media','Digital','Studios','Content','Productions','Creative']],
  'Financials - Banking & Lending':                  [['Sterling','Meridian','Arch','Anchor','Compass','Granite','Keystone','Beacon','Crest'],['Bank','Finance','Capital','Lending','Financial']],
  'Financials - Asset Management':                   [['Stratton','Whitmore','Carrington','Belgravia','Hamilton','Fenchurch','Hartley','Montrose','Grosvenor'],['Wealth','Capital','Investments','Asset Management','Partners','Advisory']],
  'Financials - Insurance & Pensions':               [['Shield','Sentinel','Landmark','Citadel','Bastion','Apex','Vanguard','Fortis'],['Insurance','Underwriting','Brokers','Risk','Pensions']],
  'Financials - Capital Markets & Brokerages':       [['Sterling','Pinnacle','Apex','Mayfair','Threadneedle'],['Securities','Markets','Broking','Capital','Partners']],
  'Healthcare - Pharma & Biotech':                   [['PrecisionMed','BioNovus','Clinova','Helix','Vesta','Aethon','Novagen','Celara','Synaptix','Genova'],['Pharma','Medical','Biotech','Sciences','Diagnostics','Therapeutics','Life Sciences']],
  'Healthcare - Healthcare Services':                [['Meridian','Vantage','Harmony','Cornerstone','Serenity','Alliance','Fortis','Summit','Crest','Beacon'],['Health','Healthcare','Medical','Care','Clinic','Wellbeing','Therapeutics']],
  'Healthcare - Medical Devices & Equipment':        [['MedCore','Precision','Vanguard','Elara','Nexus'],['Devices','Medical','Equipment','Instruments','Surgical']],
  'Healthcare - Care & Social Services':             [['Haven','Wellspring','Kingsway','Maple','Sunrise'],['Care','Social','Services','Support','Living']],
  'Consumer - Food & Beverage':                      [['Verdant','Harvest','Roots','Amber','Bloom','Crafted','Grove','Artisan','Forage','Ember'],['Foods','Brands','Drinks','Provisions','Kitchen','Co.']],
  'Consumer - Retail & E-commerce':                  [['Urban','Highstreet','Crescent','Brunswick','Monarch','Portland','Aldgate','Marlowe','Eastgate'],['Retail','Stores','Group','Living','Commerce','Direct']],
  'Consumer - Leisure & Hospitality':                [['Harbour','Crest','Vista','Skyline','Summit'],['Leisure','Hotels','Hospitality','Resorts','Entertainment']],
  'Consumer - Consumer Products':                    [['Bloom','Heritage','Mason','Archer','Crown'],['Products','Brands','Consumer','Lifestyle','Group']],
  'Consumer - Personal Services':                    [['Aspire','Radiance','Elevated','Premier'],['Services','Personal','Wellness','Care','Beauty']],
  'Consumer - Education':                            [['Aspire','Enlighten','Vanguard','Pinnacle','Evergreen','Athena','Forum','Lumina'],['Education','Learning','Academy','Training','Skills','Group']],
  'Business Services - Professional Services':       [['Elevate','Kestrel','Conduit','Streamline','Acumen','Pinnacle','Redwood','Oakfield','Ember','Clearway'],['Consulting','Services','Solutions','Partners','Advisory','Group']],
  'Business Services - Staffing & HR':               [['Talent','Workforce','Nexus','Bridge','Catalyst'],['Staffing','Recruitment','People','HR','Personnel']],
  'Business Services - Marketing & Communications':  [['Spark','Signal','Prism','Amplify','Resonance'],['Marketing','Communications','Agency','Media','Creative']],
  'Business Services - Facilities & Support Services':[['Guardian','Premier','Sterling','Keystone'],['Facilities','Support','Services','Management','Solutions']],
  'Industrial - Engineering & Manufacturing':        [['Precision','Northern','Ironbridge','Midland','Steelcraft','Apex','Titan','Atlas','Vulcan','Forgemaster'],['Engineering','Manufacturing','Industries','Fabrications','Components','Systems']],
  'Industrial - Chemicals & Materials':              [['Chromium','Alcrest','Meridian','Solvent','Polymer'],['Chemicals','Materials','Sciences','Composites','Solutions']],
  'Industrial - Aerospace & Defence':                [['Falcon','Sentinel','Vanguard','Aegis','Horizon'],['Aerospace','Defence','Aviation','Systems','Technologies']],
  'Industrial - Automotive & Transport Equipment':   [['Apex','Precision','Motion','Drive','Transit'],['Automotive','Motors','Transport','Vehicles','Engineering']],
  'Industrial - Construction':                       [['Keystone','Foundation','Cornerstone','Summit','Apex'],['Construction','Builders','Developments','Civils','Infrastructure']],
  'Real Assets - Real Estate':                       [['Landmark','Keystone','Bridgepoint','Elevation','Foundation','Capital','Meridian'],['Property','Real Estate','Developments','Estates','Assets','Group']],
  'Real Assets - Energy':                            [['Solaris','Windmere','Greenfield','Cascade','Luminary','Terra','Volta','Skyfield','Borealis'],['Energy','Power','Renewables','Green','Solutions','Clean Energy']],
  'Real Assets - Infrastructure & Utilities':        [['GridPoint','AquaCore','Meridian','Foundation'],['Infrastructure','Utilities','Water','Networks','Services']],
  'Real Assets - Agriculture & Natural Resources':   [['Harvest','Greenfield','Broadacre','Farmland'],['Agriculture','Natural Resources','Land','Farming','Estates']],
  'Public Services - Public Administration & Defence':[['Civic','National','Sovereign','Alliance'],['Services','Defence','Public','Solutions','Consulting']],
};

const locationPrefixes = ['Thames Valley','Northern','Yorkshire','Midland','Scottish','Welsh','East Anglian','South Coast','Cotswold','Pennine','Lakeland','Severn','Tyne','Mersey'];

function generateCompanyName(sector: Sector, r: () => number): string {
  const nameType = Math.floor(r() * 4);
  const [words0, words1] = sectorNameWords[sector] || sectorNameWords['Business Services - Professional Services'];
  const w1 = pick(words0, r);
  const w2 = pick(words1, r);

  if (nameType === 0) {
    return `${pick(locationPrefixes, r)} ${w2}`;
  } else if (nameType === 1) {
    const s1 = pick(founderSurnames, r);
    const s2 = pick(founderSurnames, r);
    return r() > 0.5 ? `${s1} & ${s2}` : `${s1} ${w2}`;
  } else if (nameType === 2) {
    return `${w1} ${w2}`;
  } else {
    return r() > 0.5 ? `${w1} ${w2} Ltd` : `${w1} Group`;
  }
}

// ---------------------------------------------------------------------------
// Financial generation
// ---------------------------------------------------------------------------
function generateFinancials(
  baseRevenue: number,
  baseEbitdaMargin: number,
  baseGrossMargin: number,
  revenueGrowthRate: number,
  r: () => number,
): FinancialYear[] {
  const years = [2024, 2023, 2022, 2021, 2020];
  const result: FinancialYear[] = [];
  let rev = baseRevenue;

  for (let i = 0; i < years.length; i++) {
    const year = years[i];
    const actualRev   = Math.round(rev * (1 + randFloat(-0.03, 0.03, r, 3)));
    const grossMargin = Math.max(5, Math.min(95, baseGrossMargin + randFloat(-3, 3, r)));
    const grossProfit = Math.round(actualRev * grossMargin / 100);
    const cogs        = actualRev - grossProfit;
    const ebitdaM     = Math.max(1, Math.min(70, baseEbitdaMargin + randFloat(-3, 3, r)));
    const ebitda      = Math.round(actualRev * ebitdaM / 100);
    const netProfit   = Math.round(ebitda * randFloat(0.55, 0.80, r));
    const cashConv    = randFloat(65, 95, r);
    const fcf         = Math.round(ebitda * cashConv / 100);
    const totalAssets = Math.round(actualRev * randFloat(0.8, 2.0, r));
    const totalLiab   = Math.round(totalAssets * randFloat(0.25, 0.55, r));

    const fy: FinancialYear = {
      year,
      revenue: actualRev,
      cogs,
      grossProfit,
      grossMargin:   parseFloat(grossMargin.toFixed(1)),
      ebitda,
      ebitdaMargin:  parseFloat(ebitdaM.toFixed(1)),
      netProfit,
      fcf,
      cashConversion: parseFloat(cashConv.toFixed(1)),
      totalAssets,
      totalLiabilities: totalLiab,
      netAssets: totalAssets - totalLiab,
    };

    if (i > 0) {
      const prev = result[i - 1];
      fy.revenueGrowth     = parseFloat(((actualRev    / prev.revenue    - 1) * 100).toFixed(1));
      fy.grossProfitGrowth = parseFloat(((grossProfit  / prev.grossProfit - 1) * 100).toFixed(1));
      fy.ebitdaGrowth      = parseFloat(((ebitda       / prev.ebitda     - 1) * 100).toFixed(1));
    }

    result.push(fy);
    // Step back one year
    rev = Math.round(actualRev / (1 + revenueGrowthRate / 100 + randFloat(-0.02, 0.02, r, 3)));
  }

  return result;
}

// ---------------------------------------------------------------------------
// Sector KPI generation
// ---------------------------------------------------------------------------
function generateSectorKPIs(sector: Sector, financials: FinancialYear[], r: () => number): SectorKPIs {
  const rev2024    = financials[0].revenue;
  const ebitdaM    = financials[0].ebitdaMargin;

  switch (sector) {
    case 'Technology - Software': {
      const arr       = Math.round(rev2024 * randFloat(0.75, 0.95, r));
      const arrGrowth = randFloat(15, 80, r);
      const churn     = randFloat(2, 12, r);
      return {
        arr, arrGrowth,
        ndr:                 randFloat(100, 135, r),
        gdr:                 randFloat(85,  98,  r),
        ruleOf40:            parseFloat((arrGrowth + ebitdaM).toFixed(1)),
        churn,
        recurringRevenuePct: randFloat(80, 98, r),
        cac:                 Math.round(randFloat(2000,  25000,  r)),
        ltv:                 Math.round(randFloat(15000, 200000, r)),
        ltvCac:              randFloat(3, 12, r),
        paybackMonths:       randInt(8, 30, r),
        grossMargin:         randFloat(68, 88, r),
      };
    }
    case 'Technology - Hardware & Semiconductors':
      return {
        grossMargin:        randFloat(35, 55, r),
        capexRevenue:       randFloat(5, 18, r),
        revenuePerEmployee: randInt(100, 250, r),
      };
    case 'Technology - Telecommunications':
      return {
        recurringRevenuePct: randFloat(60, 90, r),
        revenuePerEmployee:  randInt(80, 200, r),
        grossMargin:         randFloat(45, 65, r),
      };
    case 'Technology - Media & Digital Content':
      return {
        recurringRevenuePct: randFloat(30, 70, r),
        grossMargin:         randFloat(50, 75, r),
      };
    case 'Healthcare - Healthcare Services': {
      const sites = randInt(3, 50, r);
      return {
        revenuePerSite: Math.round(rev2024 / sites),
        occupancy:      randFloat(72, 95, r),
        nhsMix:         randFloat(30, 90, r),
        staffCostRatio: randFloat(55, 72, r),
        grossMargin:    randFloat(28, 48, r),
      };
    }
    case 'Healthcare - Pharma & Biotech':
      return {
        rdPct:        randFloat(8,  22, r),
        pipelineStage: pick(['Preclinical','Phase I','Phase II','Phase III','Approved'], r),
        patentExpiry: randInt(2026, 2038, r),
        grossMargin:  randFloat(55, 82, r),
      };
    case 'Healthcare - Medical Devices & Equipment':
      return {
        rdPct:       randFloat(5, 15, r),
        grossMargin: randFloat(50, 70, r),
      };
    case 'Healthcare - Care & Social Services':
      return {
        staffCostRatio: randFloat(60, 78, r),
        occupancy:      randFloat(75, 95, r),
        grossMargin:    randFloat(25, 45, r),
      };
    case 'Financials - Banking & Lending':
      return {
        nim:          randFloat(2.5, 5.5, r),
        cet1:         randFloat(12,  20,  r),
        costToIncome: randFloat(42,  68,  r),
        nplRatio:     randFloat(0.8, 4.5, r),
        roe:          randFloat(8,   18,  r),
      };
    case 'Financials - Insurance & Pensions':
      return {
        combinedRatio: randFloat(88,  105, r),
        lossRatio:     randFloat(55,  75,  r),
        gwp:           Math.round(rev2024 * randFloat(0.85, 1.15, r)),
        solvencyRatio: randFloat(140, 220, r),
        grossMargin:   randFloat(22,  40,  r),
      };
    case 'Financials - Asset Management': {
      const aum = Math.round(rev2024 * randFloat(30, 100, r));
      return {
        aum,
        aumGrowth:         randFloat(5,  25, r),
        revenuePerAumBps:  randFloat(40, 90, r),
        netFlows:          Math.round(aum * randFloat(0.03, 0.12, r)),
        grossMargin:       randFloat(55, 75, r),
      };
    }
    case 'Financials - Capital Markets & Brokerages':
      return {
        roe:         randFloat(10, 25, r),
        grossMargin: randFloat(50, 70, r),
      };
    case 'Business Services - Professional Services':
      return {
        clientRetention:     randFloat(78, 96, r),
        recurringRevenuePct: randFloat(45, 80, r),
        revenuePerEmployee:  randInt(60, 160, r),
        grossMargin:         randFloat(35, 60, r),
      };
    case 'Business Services - Staffing & HR':
      return {
        revenuePerEmployee:  randInt(100, 250, r),
        grossMargin:         randFloat(20, 35, r),
      };
    case 'Business Services - Marketing & Communications':
      return {
        clientRetention:     randFloat(70, 92, r),
        grossMargin:         randFloat(40, 65, r),
      };
    case 'Business Services - Facilities & Support Services':
      return {
        clientRetention:     randFloat(80, 95, r),
        grossMargin:         randFloat(25, 45, r),
      };
    case 'Industrial - Engineering & Manufacturing':
      return {
        capexRevenue:  randFloat(3,  12, r),
        assetTurnover: randFloat(0.8, 2.2, r),
        orderBook:     Math.round(rev2024 * randFloat(0.5, 1.8, r)),
        grossMargin:   randFloat(18, 38, r),
      };
    case 'Industrial - Chemicals & Materials':
      return {
        grossMargin:  randFloat(30, 50, r),
        capexRevenue: randFloat(5, 15, r),
      };
    case 'Industrial - Aerospace & Defence':
      return {
        orderBook:   Math.round(rev2024 * randFloat(1, 3, r)),
        grossMargin: randFloat(25, 45, r),
      };
    case 'Industrial - Automotive & Transport Equipment':
      return {
        capexRevenue: randFloat(4, 12, r),
        grossMargin:  randFloat(20, 38, r),
      };
    case 'Industrial - Construction':
      return {
        orderBook:   Math.round(rev2024 * randFloat(0.5, 2, r)),
        grossMargin: randFloat(15, 30, r),
      };
    case 'Consumer - Retail & E-commerce':
      return {
        lflGrowth:  randFloat(-3, 12, r),
        onlineMix:  randFloat(15, 55, r),
        storeCount: randInt(5, 80, r),
        grossMargin: randFloat(38, 58, r),
      };
    case 'Consumer - Food & Beverage':
      return {
        brandCount:         randInt(1, 6, r),
        distributionPoints: randInt(500, 25000, r),
        grossMargin:        randFloat(42, 65, r),
      };
    case 'Consumer - Leisure & Hospitality':
      return {
        occupancy:   randFloat(60, 90, r),
        grossMargin: randFloat(40, 60, r),
      };
    case 'Consumer - Consumer Products':
      return {
        brandCount:  randInt(1, 8, r),
        grossMargin: randFloat(45, 65, r),
      };
    case 'Consumer - Personal Services':
      return {
        clientRetention: randFloat(70, 90, r),
        grossMargin:     randFloat(40, 60, r),
      };
    case 'Consumer - Education':
      return {
        revenuePerStudent: randInt(3000, 18000, r),
        enrolmentGrowth:   randFloat(2,  18, r),
        completionRate:    randFloat(72, 94, r),
        regulatedPct:      randFloat(20, 80, r),
        grossMargin:       randFloat(35, 58, r),
      };
    case 'Real Assets - Energy': {
      const capacityMw = randFloat(10, 200, r);
      return {
        capacityMw,
        utilisation:     randFloat(22,  45, r),
        revenuePerMw:    Math.round(rev2024 / capacityMw),
        contractBacklog: Math.round(rev2024 * randFloat(2, 8, r)),
        grossMargin:     randFloat(55, 80, r),
      };
    }
    case 'Real Assets - Real Estate':
      return {
        noi:       Math.round(rev2024 * randFloat(0.55, 0.75, r)),
        noiMargin: randFloat(55, 75, r),
        wault:     randFloat(3, 12, r),
        grossMargin: randFloat(60, 80, r),
      };
    case 'Real Assets - Infrastructure & Utilities':
      return {
        grossMargin: randFloat(40, 65, r),
        capexRevenue: randFloat(10, 25, r),
      };
    case 'Real Assets - Agriculture & Natural Resources':
      return {
        grossMargin: randFloat(30, 50, r),
      };
    case 'Public Services - Public Administration & Defence':
      return {
        clientRetention: randFloat(85, 98, r),
        grossMargin:     randFloat(20, 35, r),
      };
    default:
      return { grossMargin: randFloat(30, 60, r) };
  }
}

// ---------------------------------------------------------------------------
// Key contacts
// ---------------------------------------------------------------------------
const contactTitlesBySector: Record<string, string[]> = {
  'Technology - Software':    ['CEO','CTO','CFO','VP Sales','Chief Product Officer','Co-founder'],
  'Technology - Hardware & Semiconductors':      ['CEO','MD','CFO','Head of Delivery','Commercial Director'],
  'Healthcare - Healthcare Services':         ['CEO','COO','CFO','Medical Director','Operations Director'],
  'Healthcare - Pharma & Biotech':   ['CEO','CTO','CFO','CSO','Head of Clinical'],
  'Financials - Banking & Lending':  ['CEO','CFO','CRO','CCO','MD'],
  'Financials - Insurance & Pensions':['CEO','CFO','CUO','COO','MD'],
  'Financials - Asset Management':['CEO','CIO','CFO','Head of Distribution','MD'],
  'Business Services - Professional Services':             ['CEO','MD','CFO','COO','Commercial Director'],
  'Industrial - Engineering & Manufacturing':                   ['CEO','MD','CFO','Operations Director','Sales Director'],
  'Consumer - Retail & E-commerce':             ['CEO','CFO','COO','Head of E-commerce','Buying Director'],
  'Consumer - Food & Beverage':         ['CEO','CFO','Head of Sales','Marketing Director','Founder'],
  'Real Assets - Energy':                        ['CEO','CFO','CTO','Head of Development','COO'],
  'Real Assets - Real Estate':                   ['CEO','CFO','MD','Head of Asset Management','Development Director'],
  'Consumer - Education':                     ['CEO','Principal','CFO','Head of Curriculum','MD'],
};

function generateKeyContacts(companyId: string, sector: Sector, companyName: string, r: () => number): KeyContact[] {
  const titles   = contactTitlesBySector[sector] || ['CEO','CFO','COO'];
  const count    = randInt(2, 4, r);
  const contacts: KeyContact[] = [];
  const used     = new Set<string>();

  for (let i = 0; i < count; i++) {
    const fn    = pick(firstNames, r);
    const ln    = pick(founderSurnames, r);
    const title = titles.find(t => !used.has(t)) || titles[0];
    used.add(title);
    const inNet = r() < 0.35;
    const domain = companyName.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);
    const strengths: Array<'Warm' | 'Active' | 'Close'> = ['Warm','Active','Close'];

    contacts.push({
      id:                   `kc-${companyId}-${i}`,
      name:                 `${fn} ${ln}`,
      title,
      email:                inNet ? `${fn.toLowerCase()}.${ln.toLowerCase()}@${domain}.co.uk` : undefined,
      linkedin:             `https://linkedin.com/in/${fn.toLowerCase()}-${ln.toLowerCase()}-${randInt(100, 999, r)}`,
      inNetwork:            inNet,
      relationshipStrength: inNet ? pick(strengths, r) : 'Cold',
    });
  }
  return contacts;
}

// ---------------------------------------------------------------------------
// Descriptions per sector
// ---------------------------------------------------------------------------
const sectorDescriptions: Record<string, string[]> = {
  'Technology - Software': [
    'Cloud-based workflow automation platform serving mid-market enterprises across the UK and Europe.',
    'B2B SaaS provider delivering compliance and regulatory management software to financial services firms.',
    'AI-powered analytics platform helping retailers optimise pricing, inventory and customer experience.',
    'HR and payroll SaaS solution used by over 2,000 SMEs across the UK.',
    'Field service management software enabling engineers and technicians to manage jobs end-to-end.',
    'Subscription billing and revenue management platform for SaaS and subscription businesses.',
    'Cybersecurity SaaS protecting SME and mid-market companies from phishing and ransomware threats.',
    'Project management and resource planning software tailored for professional services firms.',
    'E-learning platform with content authoring tools used by corporate training teams.',
    'Supply chain visibility platform integrating ERP, WMS and logistics data for manufacturers.',
    'Construction project management software with BIM integration used by tier-1 contractors.',
    'Environmental and health & safety compliance software serving regulated industries.',
  ],
  'Technology - Hardware & Semiconductors': [
    'Managed IT services provider delivering infrastructure, cloud migration and helpdesk to UK SMEs.',
    'Digital transformation consultancy specialising in legacy modernisation for public sector clients.',
    'Cybersecurity consultancy providing penetration testing, SOC and incident response services.',
    'Microsoft and AWS implementation partner supporting ERP deployments for mid-market businesses.',
    'Data engineering and analytics consultancy helping enterprises unlock value from their data.',
    'Network infrastructure and connectivity provider serving multi-site retail and hospitality clients.',
    'DevOps and cloud-native engineering consultancy focused on financial services organisations.',
  ],
  'Healthcare - Healthcare Services': [
    'Independent provider of specialist mental health inpatient and community services across England.',
    'Dental group operating 18 mixed NHS/private practices across the Midlands and North West.',
    'Physiotherapy and occupational health services provider with 30+ clinic locations nationwide.',
    'GP partnership management group supporting primary care networks in urban areas.',
    'Community pharmacy group with 45 branches, majority NHS dispensing with growing private offering.',
    'Specialist autism and learning disability residential care provider operating 12 residential homes.',
    'Elderly care home operator with 6 homes providing nursing and dementia care in the South East.',
  ],
  'Healthcare - Pharma & Biotech': [
    'Specialty pharmaceuticals company focused on dermatology and rare skin conditions.',
    'Medical device manufacturer producing minimally invasive surgical instruments for orthopaedic procedures.',
    'Contract research organisation offering phase I-III clinical trial management for biotech clients.',
    'Diagnostics company developing rapid point-of-care tests for infectious disease screening.',
    'Digital therapeutic company delivering CBT-based mental health programmes via mobile application.',
  ],
  'Financials - Banking & Lending': [
    'Challenger bank offering SME lending, invoice finance and working capital products.',
    'Specialist lender providing bridging loans, development finance and buy-to-let mortgages.',
    'Community development finance institution focused on underserved small businesses in deprived areas.',
    'Asset-based lender providing revolving credit facilities and term loans to UK mid-market companies.',
  ],
  'Financials - Insurance & Pensions': [
    'Managing general agent underwriting professional indemnity and D&O for SME clients.',
    "Specialist broker placing complex liability and marine risks in the Lloyd's market.",
    'Insurtech platform using telematics and AI to price motor insurance for fleet operators.',
    'Home and contents insurance distributor focused on non-standard risks and high-net-worth clients.',
  ],
  'Financials - Asset Management': [
    'Independent wealth management firm serving HNW individuals and families with bespoke portfolio management.',
    'Discretionary fund manager offering multi-asset and thematic investment strategies to retail investors.',
    'IFA network providing holistic financial planning and investment advice through self-employed advisers.',
    'Multi-family office providing tax planning, estate management and investment services to ultra-HNW clients.',
  ],
  'Business Services - Professional Services': [
    'Outsourced accountancy and CFO advisory firm serving founder-led businesses with revenues up to £50M.',
    'Recruitment process outsourcing provider specialising in technology and engineering talent.',
    'Facilities management company delivering cleaning, security and maintenance to commercial property owners.',
    'Market research and consumer insights agency conducting qualitative and quantitative studies.',
    'Legal process outsourcing firm handling high-volume contract review and due diligence for law firms.',
    'Employee benefits consultancy advising corporates on pension, health and wellbeing programmes.',
    'ESG data and ratings provider helping investors and corporates measure and report sustainability metrics.',
    'Translation and localisation services business serving multinational corporations and legal firms.',
    'Health and safety compliance consultancy providing risk assessments and training to construction clients.',
    'Debt collection and credit management outsourcing firm serving banks, utilities and telecoms companies.',
  ],
  'Industrial - Engineering & Manufacturing': [
    'Precision engineering subcontractor serving aerospace, defence and energy OEM customers.',
    'Specialist packaging manufacturer producing sustainable corrugated and flexible packaging solutions.',
    'Industrial automation integrator designing and installing robotic systems for automotive manufacturers.',
    'Fire protection and safety systems installer and maintainer for commercial and industrial buildings.',
    'Environmental services company providing waste management, soil remediation and water treatment.',
    'Specialist coatings and surface treatment business serving oil & gas and power generation sectors.',
    'Electronic manufacturing services provider producing PCBs and assemblies for defence and medical OEMs.',
    'Scaffolding and access solutions provider serving construction and industrial maintenance customers.',
  ],
  'Consumer - Retail & E-commerce': [
    'Omnichannel sports and outdoor retailer with 12 stores and a fast-growing digital channel.',
    'Home furnishings retailer with a curated own-brand product range sold online and in showrooms.',
    'Pharmacy and beauty retailer operating 60 high-street stores and a growing e-commerce business.',
    'Specialist pet supplies retailer with subscription food delivery and in-store grooming services.',
    'Discount homeware retailer operating 25 stores across Northern England with strong own-label range.',
  ],
  'Consumer - Food & Beverage': [
    'Premium gin distillery with a portfolio of three craft gin brands sold through on-trade and direct-to-consumer.',
    'Better-for-you snack brand sold through major UK grocers with strong repeat purchase rates.',
    'Coffee roastery and subscription service supplying independent cafes and direct-to-consumer customers.',
    'Plant-based meat alternatives brand listed in all major UK supermarkets with EU export ambitions.',
    'Artisan biscuit and confectionery brand with strong gifting proposition and growing export sales.',
  ],
  'Real Assets - Energy': [
    'Independent renewable energy developer and operator with a portfolio of wind and solar assets.',
    'EV charging network operator managing 600+ charge points across motorway services and retail parks.',
    'Energy efficiency consultancy delivering retrofit programmes for social housing and commercial landlords.',
    'Battery storage developer with 200MW of permitted capacity and long-term grid balancing contracts.',
  ],
  'Real Assets - Real Estate': [
    'PropTech platform digitising commercial property lease management and tenant engagement.',
    'Student accommodation developer and operator with 1,200 beds across five university cities.',
    'Mixed-use regeneration developer with a pipeline of 800+ residential units in Northern cities.',
  ],
  'Consumer - Education': [
    'Independent specialist further education college delivering vocational and apprenticeship programmes.',
    'EdTech company providing adaptive learning platforms to secondary schools across the UK.',
    'Private tutoring marketplace connecting students with vetted tutors online and in person.',
    'Corporate training provider delivering leadership, management and technical skills programmes.',
  ],
};

function getSectorDescription(sector: Sector, index: number): string {
  const pool = sectorDescriptions[sector] || ['A leading UK business delivering specialist products and services to its target market.'];
  return pool[index % pool.length];
}

// ---------------------------------------------------------------------------
// Pipeline assignments (35 companies)
// ---------------------------------------------------------------------------
const pipelineStages: PipelineStage[] = [
  'Initial Review','Initial Review','Initial Review','Initial Review','Initial Review','Initial Review','Initial Review','Initial Review',
  'In Dialogue','In Dialogue','In Dialogue','In Dialogue','In Dialogue','In Dialogue',
  'Management Meeting','Management Meeting','Management Meeting','Management Meeting',
  'Due Diligence','Due Diligence','Due Diligence',
  'Heads of Terms','Heads of Terms',
  'Completion',
  'Closed Lost','Closed Lost','Closed Lost',
  'Initial Review','In Dialogue','Management Meeting',
  'Due Diligence','Heads of Terms',
  'Initial Review','In Dialogue','Closed Lost',
];

// Spread pipeline indices across sectors
const pipelineIndices = [2,5,8,11,14,17,20,23,26,29,32,35,38,41,44,47,50,53,56,59,62,65,68,71,74,77,80,83,86,89,92,95,98,101,104];

// ---------------------------------------------------------------------------
// Build companies array
// ---------------------------------------------------------------------------
export const companies: Company[] = Array.from({ length: 200 }, (_, i) => {
  const r       = seededRand(i * 41 + 7);
  const sector  = sectorSlots[i] || ('Business Services - Professional Services' as Sector);
  const profile = sectorMarginProfiles[sector];

  // Revenue: skewed low
  let baseRev: number;
  const revTier = r();
  if      (revTier < 0.60) baseRev = Math.round(randFloat(1000,  15000,  r));
  else if (revTier < 0.90) baseRev = Math.round(randFloat(15000, 50000,  r));
  else                     baseRev = Math.round(randFloat(50000, 200000, r));

  const ebitdaMargin = randFloat(profile.ebitda[0],    profile.ebitda[1],    r);
  const grossMargin  = randFloat(profile.gross[0],     profile.gross[1],     r);
  const growthRate   = randFloat(profile.growthRate[0], profile.growthRate[1], r);

  const region     = pick(regions, r);
  const city       = pick(regionCities[region], r);
  const ownership  = pick(ownerships, r);
  const founded    = randInt(1985, 2020, r);

  const financials = generateFinancials(baseRev, ebitdaMargin, grossMargin, growthRate, seededRand(i * 29 + 3));
  const sectorKPIs = generateSectorKPIs(sector, financials, seededRand(i * 61 + 11));
  const name       = generateCompanyName(sector, seededRand(i * 53 + 13));

  const employees  = Math.max(5, Math.round(baseRev / randFloat(60, 180, r)));

  const chNo       = String(randInt(10000000, 14999999, seededRand(i * 71 + 5)));
  const filingYear = randInt(2023, 2024, r);
  const filingMo   = String(randInt(1, 12, r)).padStart(2, '0');
  const filingDay  = String(randInt(1, 28, r)).padStart(2, '0');

  const pipelineIdx    = pipelineIndices.indexOf(i);
  const pipelineStatus = pipelineIdx >= 0 ? pipelineStages[pipelineIdx] : undefined;
  const dealId         = pipelineIdx >= 0 ? `deal-${i}` : undefined;

  const keyContacts    = generateKeyContacts(`c${i}`, sector, name, seededRand(i * 43 + 19));
  const domain         = name.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);

  return {
    id:                  `c${i}`,
    name,
    sector,
    region,
    location:            city,
    ownership,
    yearFounded:         founded,
    companiesHouseNumber: chNo,
    lastFilingDate:      `${filingYear}-${filingMo}-${filingDay}`,
    website:             `https://www.${domain}.co.uk`,
    description:         getSectorDescription(sector, i),
    employees,
    financials,
    sectorKPIs,
    keyContacts,
    pipelineStatus,
    dealId,
    watchlisted:         r() < 0.15,
  };
});

// ---------------------------------------------------------------------------
// People (150 network contacts)
// ---------------------------------------------------------------------------
const orgNames = [
  { name: 'Deloitte',                   type: 'Advisor'          },
  { name: 'KPMG',                       type: 'Advisor'          },
  { name: 'PwC',                        type: 'Advisor'          },
  { name: 'EY',                         type: 'Advisor'          },
  { name: 'Rothschild & Co',            type: 'Investment Bank'  },
  { name: 'Houlihan Lokey',             type: 'Investment Bank'  },
  { name: 'Lazard',                     type: 'Investment Bank'  },
  { name: 'DC Advisory',                type: 'Investment Bank'  },
  { name: 'Grant Thornton',             type: 'Advisor'          },
  { name: 'Clearwater International',   type: 'Investment Bank'  },
  { name: 'Inflexion Private Equity',   type: 'PE Fund'          },
  { name: 'Livingbridge',               type: 'PE Fund'          },
  { name: 'LDC',                        type: 'PE Fund'          },
  { name: 'BGF',                        type: 'Growth Equity'    },
  { name: 'Piper Private Equity',       type: 'PE Fund'          },
  { name: 'Palatine Private Equity',    type: 'PE Fund'          },
  { name: 'Bridgepoint',               type: 'PE Fund'          },
  { name: 'Sovereign Capital',          type: 'PE Fund'          },
  { name: 'YFM Equity Partners',        type: 'PE Fund'          },
  { name: 'NVM Private Equity',         type: 'PE Fund'          },
  { name: 'Foresight Group',            type: 'PE Fund'          },
  { name: 'CBPE Capital',               type: 'PE Fund'          },
  { name: 'Mobeus Equity Partners',     type: 'PE Fund'          },
  { name: 'Equistone Partners',         type: 'PE Fund'          },
  { name: 'Lloyds Development Capital', type: 'Growth Equity'    },
  { name: 'Independent',               type: 'Independent'      },
  { name: 'Independent',               type: 'Independent'      },
  { name: 'Techvestor Advisors',        type: 'Advisor'          },
  { name: 'MedAdvisory Ltd',            type: 'Advisor'          },
  { name: 'Industrial Partners LLP',    type: 'Advisor'          },
];

const interactionTemplates = [
  { type: 'Email' as const, summaries: [
    'Introductory email exchanged following conference introduction.',
    'Sent over company overview and introductory deck.',
    'Follow-up on initial meeting; agreed to schedule call.',
    'Shared deal update and requested management accounts.',
    'Checked in on company progress; received positive response.',
    'Forwarded relevant industry research note.',
    'Sent NDA for signature ahead of information sharing.',
  ]},
  { type: 'Call' as const, summaries: [
    'Introductory call; discussed company background and growth plans.',
    'Catch-up call to discuss pipeline and upcoming opportunities.',
    'Call to explore potential deal introduction.',
    'Quarterly update call; strong trading performance noted.',
    'Reference call on portfolio company; positive feedback.',
    'Introductory call with management team.',
    'Deal update call; confirmed exclusivity timeline.',
  ]},
  { type: 'Meeting' as const, summaries: [
    'Face-to-face meeting at company HQ; toured facilities.',
    'Management presentation at our offices.',
    'Lunch meeting to discuss strategic rationale.',
    'Follow-up meeting post due diligence findings.',
    'Introductory meeting at industry conference.',
    'Board observer meeting; growth strategy reviewed.',
  ]},
  { type: 'LinkedIn' as const, summaries: [
    'Connected on LinkedIn following industry event.',
    'Sent LinkedIn message introducing ourselves.',
    'Responded to LinkedIn post on recent fundraise.',
    'Engaged with post about sector consolidation trends.',
  ]},
  { type: 'Event' as const, summaries: [
    'Met at BVCA Midmarket Forum annual dinner.',
    'Introduced at Palatine PE annual conference.',
    'Met at Tech Nation Growth Programme event.',
    'Introduced at EY Growth Navigator dinner.',
    'Met at ICAEW Corporate Finance conference.',
  ]},
  { type: 'Intro' as const, summaries: [
    'Warm introduction via James Whitfield.',
    'Introduced through Sophie Chen.',
    'Introduced via our network at Rothschild.',
    'Referred by existing portfolio company CEO.',
    'Introduction via mutual contact at KPMG.',
  ]},
];

function generateInteractions(personId: string, r: () => number) {
  const count = randInt(1, 8, r);
  const interactions = [];
  let dayOffset = randInt(10, 730, r);

  for (let i = 0; i < count; i++) {
    const template = pick(interactionTemplates, r);
    const summary  = pick(template.summaries, r);
    const date     = new Date(2024, 11, 31);
    date.setDate(date.getDate() - dayOffset);
    dayOffset += randInt(5, 90, r);

    interactions.push({
      id:               `int-${personId}-${i}`,
      date:             date.toISOString().split('T')[0],
      type:             template.type,
      direction:        (r() > 0.4 ? 'out' : 'in') as 'in' | 'out',
      summary,
      linkedCompanyId:  r() < 0.3 ? `c${randInt(0, 199, r)}` : undefined,
    });
  }

  return interactions.sort((a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date));
}

const personTitleMap: Record<string, string[]> = {
  'Operator':       ['Chief Executive Officer','Managing Director','Chief Operating Officer','VP Operations'],
  'Investor':       ['Partner','Managing Partner','Investment Director','Associate Director'],
  'Advisor':        ['Director','Partner','Senior Adviser','Managing Director','Head of M&A'],
  'Intermediary':   ['Managing Director','Director','Partner','Vice President'],
  'Founder-Owner':  ['Founder & CEO','Co-founder','Executive Chairman','Founder'],
  'Board member':   ['Non-Executive Director','Chairman','Independent NED','Board Member'],
  'Industry expert':['Senior Adviser','Industry Consultant','Executive Adviser'],
};

const tagPools = [
  ['SaaS','B2B software','exit experience'],
  ['healthcare services','NHS','private equity'],
  ['M&A','cross-border','mid-market'],
  ['operational improvement','buy-and-build','integration'],
  ['digital transformation','technology','growth'],
  ['financial services','regulation','risk management'],
  ['consumer brands','retail','FMCG'],
  ['industrials','manufacturing','supply chain'],
  ['growth equity','founder-led','minority investment'],
  ['deal origination','intermediary','adviser network'],
];

const sectorExpertisePools = [
  ['SaaS','Cloud Infrastructure','Cybersecurity','AI/ML','Fintech','EdTech','HealthTech'],
  ['Primary Care','Mental Health','Pharmaceuticals','Medical Devices','Digital Health'],
  ['Asset Management','Insurance','Banking','Fintech','Wealth Management'],
  ['BPO','Consulting','Recruitment','Facilities Management','Marketing Services'],
  ['Aerospace','Automotive','Packaging','Robotics','Environmental Services'],
  ['FMCG','Retail','Hospitality','E-commerce','Brands'],
];

type PersonTypeValue = 'Operator' | 'Investor' | 'Advisor' | 'Intermediary' | 'Founder-Owner' | 'Board member' | 'Industry expert';
type RelStrengthValue = 'Cold' | 'Warm' | 'Active' | 'Close';

const personTypesList: PersonTypeValue[] = ['Operator','Investor','Advisor','Intermediary','Founder-Owner','Board member','Industry expert'];
const relStrengthsList: RelStrengthValue[] = ['Cold','Warm','Active','Close'];

export const people: Person[] = Array.from({ length: 150 }, (_, i) => {
  const r      = seededRand(i * 67 + 23);
  const fn     = pick(firstNames, r);
  const ln     = pick(founderSurnames, r);
  const org    = pick(orgNames, r);
  const pType: PersonTypeValue  = pick(personTypesList, r);
  const types: PersonTypeValue[] = [pType];
  if (r() < 0.3) {
    const t2 = pick(personTypesList, r);
    if (t2 !== pType) types.push(t2);
  }
  const rel: RelStrengthValue = pick(relStrengthsList, r);
  const tags   = pick(tagPools, r);
  const expertise = (() => {
    const pool = pick(sectorExpertisePools, r);
    return [pick(pool, r), pick(pool, r)].filter((v, idx, arr) => arr.indexOf(v) === idx);
  })();

  const linkedCompanies = Array.from({ length: randInt(0, 2, r) }, (_, j) => ({
    companyId: `c${randInt(0, 199, seededRand(i * 79 + j))}`,
    role:      pick(['CEO','CFO','Founder','Director','Board Observer','Adviser'], r),
    status:    (r() > 0.3 ? 'active' : 'former') as 'active' | 'former',
  }));

  const email = r() < 0.7 ? `${fn.toLowerCase()}.${ln.toLowerCase()}@${org.name.toLowerCase().replace(/[^a-z]/g, '')}.com` : undefined;
  const titleOptions: string[] = personTitleMap[pType] || ['Director'];
  const title: string = pick(titleOptions, r);
  const region = pick(regions, r);

  return {
    id:                   `p${i}`,
    name:                 `${fn} ${ln}`,
    title,
    organisation:         org.name,
    email,
    phone:                r() < 0.5 ? `+44 ${randInt(7000, 7999, r)} ${randInt(100000, 999999, r)}` : undefined,
    linkedin:             `https://linkedin.com/in/${fn.toLowerCase()}-${ln.toLowerCase()}-${randInt(1000, 9999, r)}`,
    types,
    relationshipStrength: rel,
    linkedCompanies,
    linkedDeals:          [],
    tags,
    interactions:         generateInteractions(`p${i}`, seededRand(i * 83 + 31)) as Person['interactions'],
    notes:                r() < 0.4 ? `Met through ${pick(['BVCA conference','industry event','mutual contact','LinkedIn','EY network'], r)}. ${pick(['Strong deal flow','Good sector knowledge','Useful intermediary','Worth keeping warm','Key decision-maker'], r)}.` : undefined,
    sectorExpertise:      expertise,
    region,
    introducedById:       r() < 0.3 ? `p${randInt(0, 149, r)}` : undefined,
  };
});

// ---------------------------------------------------------------------------
// Organisations
// ---------------------------------------------------------------------------
export const organisations: Organisation[] = orgNames.slice(0, 20).map((org, i) => ({
  id:        `org${i}`,
  name:      org.name,
  type:      org.type,
  memberIds: people.filter(p => p.organisation === org.name).map(p => p.id),
}));

// ---------------------------------------------------------------------------
// Deal generation helpers
// ---------------------------------------------------------------------------
const dealNoteTemplates = [
  'Strong recurring revenue base; management team impressive.',
  'Revenue growth decelerating but margin expansion ongoing.',
  'NHS contract renewal risk flagged; monitoring closely.',
  'Competitive process; two other bidders identified.',
  'Management indicated preference for operational partner.',
  'Legal DD flagged minor IP ownership issue; now resolved.',
  'EBITDA addbacks under review with FDD provider.',
  'Customer concentration risk: top 3 clients represent ~42% of revenue.',
  'Management buyout structure preferred; rollover equity agreed in principle.',
  'Strong SaaS metrics: NRR >120%, churn <5%; premium valuation justified.',
];

const dealEmailTemplates = [
  'Sent NDA for review and signature.',
  'Forwarded information memorandum to deal team.',
  'Requested management accounts for FY2023 and H1 2024.',
  'Confirmed management meeting date and agenda.',
  'Sent indicative offer letter.',
  'Followed up on outstanding DD questions.',
  'Shared revised financial model for review.',
];

const dealMeetingTemplates = [
  'Site visit to company HQ completed.',
  'Management presentation attended; strong team dynamics.',
  'CFO meeting to discuss financial model assumptions.',
  'Commercial DD call with top three customers.',
  'Legal adviser meeting to discuss deal structure.',
  'Board observer meeting; growth strategy reviewed.',
];

const dealCallTemplates = [
  'Introductory call with CEO; positive initial conversation.',
  'Follow-up call with CFO on financial performance.',
  'Reference call with former employee.',
  'Market sizing call with industry expert.',
  'Bank call to discuss debt financing terms.',
  'IC update call with Partners.',
];

const dealDocNames = [
  { name: 'Information Memorandum.pdf',        size: '4.2 MB' },
  { name: 'Management Accounts FY2023.xlsx',   size: '1.1 MB' },
  { name: 'Management Accounts H1 2024.xlsx',  size: '0.9 MB' },
  { name: 'NDA (Executed).pdf',                size: '0.3 MB' },
  { name: 'Financial Model v1.xlsx',           size: '2.8 MB' },
  { name: 'Legal DD Report.pdf',               size: '8.4 MB' },
  { name: 'Commercial DD Report.pdf',          size: '5.6 MB' },
  { name: 'HOT Draft.docx',                    size: '0.4 MB' },
  { name: 'SPA Draft.pdf',                     size: '3.2 MB' },
  { name: 'IC Paper.pptx',                     size: '6.1 MB' },
  { name: 'Teaser.pdf',                        size: '1.5 MB' },
  { name: 'Company Overview.pdf',              size: '2.1 MB' },
];

const stageOrder: PipelineStage[] = ['Initial Review','In Dialogue','Management Meeting','Due Diligence','Heads of Terms','Completion','Closed Lost'];

const dealTasksByStage: Record<string, string[]> = {
  'Initial Review':    ['Review CIM','Run financial screens','Internal sector thesis check','Background research on management'],
  'In Dialogue':       ['Send NDA','Request management accounts','Schedule intro call','Draft internal IC memo'],
  'Management Meeting':['Prepare management meeting agenda','Book site visit','Distribute Q&A list','Update IC presentation'],
  'Due Diligence':     ['Appoint FDD adviser','Appoint legal adviser','Appoint commercial DD provider','Review customer contracts','Build financial model'],
  'Heads of Terms':    ['Draft HOT','Agree exclusivity period','Finalise valuation','Agree deal structure'],
  'Completion':        ['Final SPA review','Funds flow approval','Management incentive plan sign-off','Completion accounts mechanism'],
  'Closed Lost':       ['Post-mortem note','Update pipeline CRM'],
};

function buildDealActivities(dealId: string, stage: PipelineStage, r: () => number): DealActivity[] {
  const idx     = stageOrder.indexOf(stage);
  const count   = Math.max(2, idx * 2 + randInt(1, 3, r));
  const result: DealActivity[] = [];
  let daysAgo   = randInt(10, 300, r);

  // First: stage change
  const d0 = new Date(2024, 11, 31);
  d0.setDate(d0.getDate() - daysAgo);
  result.push({
    id:          `act-${dealId}-0`,
    date:        d0.toISOString().split('T')[0],
    type:        'stage_change',
    description: `Deal moved to ${stage}.`,
    userId:      pick(['tm1','tm2','tm3','tm4','tm5'], r),
  });
  daysAgo -= randInt(2, 25, r);

  const typedTemplates: Array<{ type: DealActivity['type']; pool: string[] }> = [
    { type: 'note',    pool: dealNoteTemplates    },
    { type: 'email',   pool: dealEmailTemplates   },
    { type: 'meeting', pool: dealMeetingTemplates },
    { type: 'call',    pool: dealCallTemplates    },
  ];

  for (let i = 1; i < count; i++) {
    const tmpl = pick(typedTemplates, r);
    const desc = pick(tmpl.pool, r);
    const d    = new Date(2024, 11, 31);
    d.setDate(d.getDate() - Math.max(1, daysAgo));
    daysAgo -= randInt(2, 20, r);

    result.push({
      id:              `act-${dealId}-${i}`,
      date:            d.toISOString().split('T')[0],
      type:            tmpl.type,
      description:     desc,
      userId:          pick(['tm1','tm2','tm3','tm4','tm5'], r),
      linkedPersonId:  r() < 0.35 ? `p${randInt(0, 149, r)}` : undefined,
    });
  }

  return result.sort((a, b) => b.date.localeCompare(a.date));
}

function buildDealTasks(dealId: string, stage: PipelineStage, r: () => number): DealTask[] {
  const templates = dealTasksByStage[stage] || dealTasksByStage['Initial Review'];
  return templates.map((title, i) => ({
    id:         `task-${dealId}-${i}`,
    title,
    assigneeId: pick(['tm1','tm2','tm3','tm4','tm5'], r),
    dueDate:    (() => { const d = new Date(2025, 0, randInt(5, 180, r)); return d.toISOString().split('T')[0]; })(),
    completed:  r() < 0.45,
  }));
}

function buildDealDocuments(dealId: string, stage: PipelineStage, r: () => number): DealDocument[] {
  const idx   = stageOrder.indexOf(stage);
  const count = Math.min(Math.max(1, idx + randInt(0, 2, r)), dealDocNames.length);
  return Array.from({ length: count }, (_, i) => {
    const tmpl = dealDocNames[i];
    const d    = new Date(2024, randInt(0, 11, r), randInt(1, 28, r));
    return {
      id:         `doc-${dealId}-${i}`,
      name:       tmpl.name,
      uploadDate: d.toISOString().split('T')[0],
      size:       tmpl.size,
    };
  });
}

// ---------------------------------------------------------------------------
// Build deals
// ---------------------------------------------------------------------------
export const deals: Deal[] = pipelineIndices.map((companyIdx, i) => {
  const r        = seededRand(i * 89 + 37);
  const company  = companies[companyIdx];
  const stage    = pipelineStages[i];
  const dealId   = `deal-${companyIdx}`;
  const stageIdx = stageOrder.indexOf(stage);

  const createdDaysAgo = randInt(stageIdx * 15 + 10, stageIdx * 30 + 120, r);
  const createdAt      = new Date(2024, 11, 31);
  createdAt.setDate(createdAt.getDate() - createdDaysAgo);

  const updatedAt = new Date(2024, 11, 31);
  updatedAt.setDate(updatedAt.getDate() - randInt(1, 20, r));

  const stageChangedAt = new Date(2024, 11, 31);
  stageChangedAt.setDate(stageChangedAt.getDate() - randInt(1, stageIdx * 15 + 15, r));

  const firstContact = new Date(2024, 11, 31);
  firstContact.setDate(firstContact.getDate() - createdDaysAgo - randInt(0, 30, r));

  const ebitda2024  = company.financials[0].ebitda;
  const evMultiple  = randFloat(4, 14, r);
  const estimatedEV = parseFloat((ebitda2024 * evMultiple / 1000).toFixed(1));

  const linkedPeople = Array.from({ length: randInt(1, 4, r) }, (_, j) => ({
    personId: `p${randInt(0, 149, seededRand(i * 73 + j))}`,
    role:     pick(['Lead Adviser','Management Contact','Sector Expert','Introducer','NED','Lawyer'], r),
  }));

  return {
    id:               dealId,
    companyId:        `c${companyIdx}`,
    stage,
    assignedTo:       (() => {
      const a = pick(['tm1','tm2','tm3'], r);
      const b = pick(['tm3','tm4','tm5'], r);
      return a === b ? [a] : [a, b];
    })(),
    priority:         pick(['Low','Medium','High'] as const, r),
    estimatedEV,
    createdAt:        createdAt.toISOString().split('T')[0],
    updatedAt:        updatedAt.toISOString().split('T')[0],
    stageChangedAt:   stageChangedAt.toISOString().split('T')[0],
    firstContactDate: firstContact.toISOString().split('T')[0],
    activities:       buildDealActivities(dealId, stage, seededRand(i * 97  + 41)),
    tasks:            buildDealTasks(     dealId, stage, seededRand(i * 103 + 43)),
    documents:        buildDealDocuments( dealId, stage, seededRand(i * 107 + 47)),
    linkedPeople,
  };
});

// ---------------------------------------------------------------------------
// Watchlists
// ---------------------------------------------------------------------------
export const watchlists: Watchlist[] = [
  {
    id:         'wl1',
    name:       'High-Priority Tech Targets',
    companyIds: companies
      .filter(c => (c.sector === 'Technology - Software' || c.sector === 'Technology - Hardware & Semiconductors') && !c.pipelineStatus)
      .slice(0, 12)
      .map(c => c.id),
    createdAt:  '2024-06-15',
    updatedAt:  '2024-11-20',
  },
  {
    id:         'wl2',
    name:       'Healthcare Watchlist',
    companyIds: companies
      .filter(c => (c.sector === 'Healthcare - Healthcare Services' || c.sector === 'Healthcare - Pharma & Biotech') && !c.pipelineStatus)
      .slice(0, 10)
      .map(c => c.id),
    createdAt:  '2024-03-10',
    updatedAt:  '2024-10-05',
  },
  {
    id:         'wl3',
    name:       'Business Services - Revisit 2025',
    companyIds: companies
      .filter(c => c.sector === 'Business Services - Professional Services' && !c.pipelineStatus)
      .slice(0, 15)
      .map(c => c.id),
    createdAt:  '2024-09-01',
    updatedAt:  '2024-12-18',
  },
];

// ---------------------------------------------------------------------------
// Saved Searches
// ---------------------------------------------------------------------------
export const savedSearches: SavedSearch[] = [
  {
    id:        'ss1',
    name:      'UK SaaS £5M-£50M Revenue, Founder-led',
    filters: {
      sector:     ['Technology - Software'],
      ownership:  ['Founder-led'],
      revenueMin: 5000,
      revenueMax: 50000,
      region:     [],
    },
    matchCount: companies.filter(
      c => c.sector === 'Technology - Software'
        && c.ownership === 'Founder-led'
        && c.financials[0].revenue >= 5000
        && c.financials[0].revenue <= 50000,
    ).length,
    createdAt:    '2024-07-22',
    alertEnabled: true,
  },
  {
    id:        'ss2',
    name:      'Northern England Industrials, EBITDA >£2M',
    filters: {
      sector:   ['Industrial - Engineering & Manufacturing'],
      region:   ['Yorkshire','North West','North East'],
      ebitdaMin: 2000,
    },
    matchCount: companies.filter(
      c => c.sector === 'Industrial - Engineering & Manufacturing'
        && (['Yorkshire','North West','North East'] as UKRegion[]).includes(c.region)
        && c.financials[0].ebitda >= 2000,
    ).length,
    createdAt:    '2024-10-14',
    alertEnabled: false,
  },
];

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------
export function getCompanyById(id: string): Company | undefined {
  return companies.find(c => c.id === id);
}

export function getPersonById(id: string): Person | undefined {
  return people.find(p => p.id === id);
}

export function getDealById(id: string): Deal | undefined {
  return deals.find(d => d.id === id);
}

export function getDealByCompanyId(companyId: string): Deal | undefined {
  return deals.find(d => d.companyId === companyId);
}

export function getCompaniesInPipeline(): Company[] {
  return companies.filter(c => c.pipelineStatus !== undefined);
}

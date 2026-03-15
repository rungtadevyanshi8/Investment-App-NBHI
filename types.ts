
export enum AppTab {
  CHAT = 'chat',
  MARKET = 'market',
  DEEP_DIVE = 'deep-dive',
}

export interface NCDItem {
  issuerName: string;
  rating: string;
  coupon: string;
  issuanceDate: string; // New field
  maturityDate: string; // Specific date or year
  tenure?: string; // Kept for backward compatibility/fallback
  type: string; // Public vs Private
  suitability: 'High' | 'Medium' | 'Low';
  verdict: 'Buy' | 'Hold' | 'Sell';
  reasoning: string;
  isin: string; // Made mandatory
  status: 'Live' | 'Upcoming' | 'Secondary Market';
  issueSize?: string;
  faceValue?: string;
}

export interface FinancialMetric {
  year: string;
  revenue: number;
  profit: number;
}

export interface SWOT {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
}

export interface KeyRatio {
  name: string;
  value: string;
  comment: string;
}

export interface BoardMember {
  name: string;
  designation: string;
}

export interface PnLItem {
  metric: string;
  fy20: string;
  fy21: string;
  fy22: string;
  fy23: string;
  fy24: string;
  fy25: string; // Added FY25
  ttm: string; // Trailing Twelve Months or latest Qtr annualized
}

export interface SourceReference {
  section: string;
  sourceName: string;
}

export interface InstrumentDetails {
  issuerName: string;
  isin: string;
  coupon: string;
  rating: string;
  issueDate: string;
  maturityDate: string;
  marketType: string;
  overview: string; // "Instrument Overview" section
}

export interface YieldAnalysis {
  ncdYield: string;
  gSecYield: string;
  bankFdYield: string;
  spreadAnalysis: string; // Description of spread over G-Sec
  yieldPickup: string; // Description of pickup over FD
}

export interface DeepDiveReport {
  // New Strict Header Data
  instrumentDetails: InstrumentDetails;
  
  generatedDate: string;
  verdict: 'Buy' | 'Hold' | 'Sell';
  reportingCurrency: string; // e.g. "INR Crores" or "INR Millions"
  executiveSummary: {
    thesis: string; // Bullet points
    almSuitability: string; // Short/Medium/Long bucket suitability
  };
  corporateOverview: {
    businessModel: string; // Bullet points
    leadership: BoardMember[]; // Structured List
  };
  financials: {
    analysis: string; // Bullet points
    metrics: FinancialMetric[]; // Must include FY20 onwards
    cagrRevenue: string;
    cagrPat: string;
    ratios: KeyRatio[];
  };
  
  // New Yield Section
  yieldAnalysis: YieldAnalysis;

  swot: SWOT;
  creditProfile: {
    analysis: string; // Bullet points
    gnpa?: string;
    nnpa?: string;
  };
  annexure: {
    pnlStatement: PnLItem[];
  };
  conclusion: string;
  sources: SourceReference[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  isTable?: boolean; // If the chat response is a compact markdown table
}
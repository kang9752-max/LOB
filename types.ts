
export interface ProcessStep {
  id: string;
  name: string;
  workerCount: number;
  cycleTime: number; // in seconds
  description?: string;
  videoUrl?: string;
  analysis?: string;
}

export interface LineMetrics {
  lob: number;       // Line of Balance Efficiency (%)
  uph: number;       // Units Per Hour
  upd: number;       // Units Per Day (8h)
  upmh: number;      // Units Per Man-Hour
  taktTime: number;  // Required Takt Time (target)
  bottleneck: number; // Max cycle time
}

export interface ProposedStep {
  name: string;
  cycleTime: number;
  workerCount: number;
  reasoning: string;
}

export interface ReorgIdea {
  title: string;
  bottleneck: string;
  uph: number;
  workers: number;
  lob: number;
  description: string;
  proposedSteps: ProposedStep[];
}

export interface ReorgResponse {
  summary: string;
  ideas: ReorgIdea[];
}

export interface AnalysisCase {
  id: string;
  name: string;
  timestamp: number;
  steps: ProcessStep[];
  layoutImage: string | null;
  reorgData: ReorgResponse | null;
  targetDailyOutput: number;
}

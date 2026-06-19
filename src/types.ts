export type Evidence = {
  quote: string;
  reason: string;
};

export type Opportunity = {
  name: string;
  type: "Audit" | "Service" | "Workshop" | "Course" | "Toolkit" | "Membership";
  buyer: string;
  pain: string;
  outcome: string;
  price: string;
  confidence: number;
  rationale: string;
  evidence: Evidence[];
};

export type Analysis = {
  sourceLabel: string;
  expertise: string;
  audience: string;
  audienceWants: string[];
  opportunity: Opportunity;
  alternatives: Opportunity[];
  nextAction: string;
  questions: string[];
  evidenceSufficient: boolean;
};

export type LaunchKit = {
  positioning: string;
  deliverables: string[];
  landingPage: { headline: string; subhead: string; bullets: string[]; cta: string };
  outreach: string[];
  discoveryQuestions: string[];
};

export type OfferRevision = {
  opportunity: Opportunity;
  changes: string[];
  nextTest: string;
};

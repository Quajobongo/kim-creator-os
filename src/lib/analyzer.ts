import type { Analysis, Evidence, LaunchKit, OfferRevision, Opportunity } from "../types.js";

type DomainProfile = {
  test: RegExp;
  expertise: string;
  audience: string;
  pains: string[];
  outcomes: string[];
  offer: string;
};

const profiles: DomainProfile[] = [
  {
    test: /automation|AI workflow|chatbot|artificial intelligence|\bai\b|zapier|make\.com/i,
    expertise: "AI workflow and business automation",
    audience: "small business owners and operators",
    pains: ["manual repetitive work", "unclear automation priorities", "disconnected tools"],
    outcomes: ["faster operations", "lower administrative workload", "a practical automation roadmap"],
    offer: "AI Workflow Opportunity Audit",
  },
  {
    test: /consultant|consulting|positioning|productized|discovery call|client service/i,
    expertise: "productizing and positioning professional expertise",
    audience: "independent consultants and service businesses",
    pains: ["unclear service positioning", "too much unpaid discovery", "underpriced custom work"],
    outcomes: ["a simpler offer", "confident premium pricing", "a repeatable path to implementation work"],
    offer: "Productized Offer Diagnostic",
  },
  {
    test: /podcast|microphone|recording|audio editing|show notes/i,
    expertise: "podcast launch and production systems",
    audience: "new and growing podcasters",
    pains: ["confusing equipment choices", "inconsistent production", "slow publishing workflows"],
    outcomes: ["a professional podcast launch", "a repeatable production system", "better audio quality"],
    offer: "Podcast Launch Readiness Audit",
  },
  {
    test: /coach|coaching|transformation|accountability|client breakthrough/i,
    expertise: "coaching transformation and client delivery",
    audience: "coaches building a focused practice",
    pains: ["an unclear coaching promise", "inconsistent client acquisition", "difficulty packaging transformation"],
    outcomes: ["a clear signature offer", "stronger client outcomes", "more confident sales conversations"],
    offer: "Signature Coaching Offer Sprint",
  },
  {
    test: /health|blood pressure|nutrition|fitness|medical|patient|wellness/i,
    expertise: "practical health education",
    audience: "people seeking trustworthy health guidance",
    pains: ["conflicting information", "unclear next steps", "difficulty turning advice into habits"],
    outcomes: ["clearer health decisions", "a practical action plan", "more productive expert conversations"],
    offer: "Health Education Action Workshop",
  },
];

function sentences(text: string) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 35);
}

function evidenceFor(text: string, patterns: RegExp[], fallback: string): Evidence[] {
  const all = sentences(text);
  const matches = patterns
    .flatMap((pattern) => all.filter((sentence) => pattern.test(sentence)))
    .filter((sentence, index, list) => list.indexOf(sentence) === index)
    .slice(0, 3);
  return (matches.length ? matches : all.slice(0, 2)).map((quote) => ({ quote, reason: fallback }));
}

function hasTeachingSignal(text: string) {
  return /I teach|I show|how to|framework|method|process|step|first|second|because|the key|you should/i.test(text);
}

function hasProofSignal(text: string) {
  return /client|customer|result|increased|reduced|saved|grew|booked|sold|revenue|case study|used this/i.test(text);
}

function hasRepeatableSignal(text: string) {
  return /framework|method|process|checklist|template|three-step|system|curriculum/i.test(text);
}

function buildOpportunity(profile: DomainProfile, text: string, index = 0): Opportunity {
  const teaching = hasTeachingSignal(text);
  const proof = hasProofSignal(text);
  const repeatable = hasRepeatableSignal(text);
  const confidence = Math.min(96, 58 + (teaching ? 14 : 0) + (proof ? 13 : 0) + (repeatable ? 9 : 0) - index * 6);
  const type: Opportunity["type"] = proof ? "Audit" : repeatable ? "Workshop" : "Service";
  return {
    name: index === 0 ? profile.offer : `${profile.expertise.replace(/\b\w/g, (letter) => letter.toUpperCase())} Workshop`,
    type,
    buyer: profile.audience,
    pain: profile.pains[index % profile.pains.length],
    outcome: profile.outcomes[index % profile.outcomes.length],
    price: type === "Audit" ? "$750 – $2,500" : type === "Workshop" ? "$99 – $499" : "$500 – $2,000",
    confidence,
    rationale: `The source repeatedly teaches ${profile.expertise} and connects it to ${profile.pains[0]}. ${proof ? "It also contains an outcome or client proof signal." : "Validation interviews should confirm willingness to pay."}`,
    evidence: evidenceFor(text, [profile.test, /framework|method|process|client|result|problem|struggle/i], "This passage supports the detected expertise or buyer problem."),
  };
}

export function analyzeContent(text: string, sourceLabel = "Pasted content", answers: string[] = []): Analysis {
  const combined = `${text}\n${answers.join("\n")}`.trim();
  const profile = profiles.find((candidate) => candidate.test.test(combined)) || {
    test: /./,
    expertise: "turning specialist knowledge into practical outcomes",
    audience: "people seeking help with this problem",
    pains: ["unclear next steps", "too much conflicting advice", "difficulty applying expert knowledge"],
    outcomes: ["a clear action plan", "faster progress", "confidence in the next decision"],
    offer: "Expertise-to-Action Diagnostic",
  };
  const wordCount = combined.split(/\s+/).filter(Boolean).length;
  const evidenceSufficient = wordCount >= 70 && hasTeachingSignal(combined);
  const opportunity = buildOpportunity(profile, combined);
  const rawAlternatives = [
    { ...buildOpportunity(profile, combined, 1), type: "Workshop" as const, price: "$199 – $750" },
    { ...buildOpportunity(profile, combined, 2), name: `${profile.expertise.replace(/\b\w/g, (letter) => letter.toUpperCase())} Toolkit`, type: "Toolkit" as const, price: "$29 – $149" },
  ];
  const alternatives = evidenceSufficient ? rawAlternatives : rawAlternatives.map((item) => ({ ...item, confidence: Math.min(69, item.confidence) }));
  const questions = evidenceSufficient
    ? []
    : [
        "What result have you achieved for yourself or someone else?",
        "Who asks you for help with this most often?",
        "What part of your process could be repeated for every buyer?",
      ];

  return {
    sourceLabel,
    expertise: profile.expertise,
    audience: profile.audience,
    audienceWants: profile.outcomes,
    opportunity: evidenceSufficient ? opportunity : { ...opportunity, confidence: Math.min(69, opportunity.confidence) },
    alternatives,
    nextAction: evidenceSufficient
      ? `Invite 10 people in ${profile.audience} to a 20-minute validation call and test the promise: “${profile.outcomes[0]} without ${profile.pains[0]}.”`
      : "Answer KIM’s three evidence questions before committing time or money to this offer.",
    questions,
    evidenceSufficient,
  };
}

export function buildLaunchKit(analysis: Analysis): LaunchKit {
  const offer = analysis.opportunity;
  const offerType = offer.type.toLowerCase();
  return {
    positioning: `${offer.name} helps ${offer.buyer} achieve ${offer.outcome} without ${offer.pain}.`,
    deliverables: ["60-minute diagnostic interview", "Prioritized opportunity map", "90-day implementation plan", "30-minute review call"],
    landingPage: {
      headline: `Replace ${offer.pain} with ${offer.outcome}.`,
      subhead: `${offer.name} gives ${offer.buyer} a focused diagnosis, a prioritized plan, and a clear path to ${offer.outcome}.`,
      bullets: [`Identify the highest-value cause of ${offer.pain}`, `Leave with a prioritized path to ${offer.outcome}`, "Know exactly what to do in the next 90 days"],
      cta: `Book the ${offerType}`,
    },
    outreach: [
      `I’m testing a new ${offer.name} for ${offer.buyer}. It is designed to help with ${offer.pain} and leave you with ${offer.outcome}. Would a 20-minute conversation be useful?`,
      `Quick question: is ${offer.pain} currently slowing you down? I’m interviewing a small group before I finalize a new diagnostic offer.`,
    ],
    discoveryQuestions: ["What have you already tried?", "What is this problem costing you?", "What would a valuable outcome look like in 90 days?", "What would stop you from acting now?"],
  };
}

export function refineOffer(analysis: Analysis, feedback: string): OfferRevision {
  const lower = feedback.toLowerCase();
  const original = analysis.opportunity;
  const changes: string[] = [];
  let opportunity = { ...original };

  if (/expensive|price|cost|budget|afford/.test(lower)) {
    opportunity = { ...opportunity, name: `${original.name} Pilot`, price: "$500 – $1,250" };
    changes.push("Reduced the first commitment with a paid pilot instead of discounting the full outcome.");
  }
  if (/time|busy|long|overwhelm/.test(lower)) {
    opportunity = { ...opportunity, outcome: `a prioritized 30-day path to ${original.outcome}` };
    changes.push("Made the promise faster and more tightly scoped.");
  }
  if (/trust|proof|case study|not sure|credible/.test(lower)) {
    opportunity = { ...opportunity, rationale: `${original.rationale} Lead with a proof-backed pilot and a concrete before-and-after deliverable.` };
    changes.push("Moved proof and a tangible deliverable ahead of the sales claim.");
  }
  if (/do it myself|template|guide|self/.test(lower)) {
    opportunity = { ...opportunity, type: "Workshop", name: `${original.name} Guided Sprint`, price: "$199 – $599" };
    changes.push("Changed delivery to a guided implementation sprint for buyers who want to do the work themselves.");
  }
  if (!changes.length) {
    opportunity = { ...opportunity, rationale: `${original.rationale} The next version should mirror the buyer’s exact language: “${feedback.trim().slice(0, 160)}”.` };
    changes.push("Added the buyer’s language to the positioning instead of guessing at the objection.");
  }

  return {
    opportunity,
    changes,
    nextTest: `Send the revised ${opportunity.name} promise to five buyers who raised this objection and ask what would make the next step feel obvious.`,
  };
}

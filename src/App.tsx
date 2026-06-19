import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clipboard,
  FileAudio,
  FileText,
  Lightbulb,
  Menu,
  Play,
  Quote,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  Youtube,
} from "lucide-react";
import { analyzeContent, buildLaunchKit, refineOffer } from "./lib/analyzer";
import type { Analysis, LaunchKit, OfferRevision, Opportunity } from "./types";

type InputMode = "paste" | "youtube" | "audio";
type Phase = "input" | "questions" | "decision" | "launch";

const demoTranscript = `I teach independent consultants how to package their expertise into a clear paid diagnostic service. My clients struggle because they offer too many services, cannot explain the outcome, and undercharge for custom work. I use a three-step method: interview past clients, identify the most expensive repeated problem, and package a fixed-scope audit that gives the buyer a prioritized action plan. One consultant replaced free discovery calls with a paid positioning audit and converted audit buyers into larger implementation projects. The audience wants a simpler offer, confidence in pricing, and a reliable path to better clients.`;

const sprintDays = [
  ["Define the offer", "Confirm the buyer, painful problem, promise, and price."],
  ["Build the proof page", "Publish the landing page and evidence behind the recommendation."],
  ["Invite 20 buyers", "Send personal validation messages to warm prospects."],
  ["Capture objections", "Record exact buyer language and reasons for hesitation."],
  ["Improve the promise", "Update the offer using patterns from real conversations."],
  ["Book three calls", "Use the discovery script and test willingness to pay."],
  ["Make the decision", "Launch, revise, or reject the offer using evidence."],
];

function Brand() {
  return (
    <a className="brand" href="#top" aria-label="KIM home">
      K<span>I</span>M
      <small>Find the offer hidden in what you know</small>
    </a>
  );
}

function Header({ onStart }: { onStart: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <Brand />
      <button className="menu-button" onClick={() => setOpen(!open)} aria-label="Toggle navigation"><Menu /></button>
      <nav className={open ? "open" : ""}>
        <a href="#how">How it works</a>
        <a href="#mandate">Why KIM</a>
        <button className="button primary" onClick={onStart}>Find my opportunity <ArrowRight /></button>
      </nav>
    </header>
  );
}

function SourceInput({ onAnalyze }: { onAnalyze: (text: string, label: string) => Promise<void> | void }) {
  const [mode, setMode] = useState<InputMode>("paste");
  const [text, setText] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("Reading your expertise");

  async function submit() {
    setError("");
    setBusy(true);
    try {
      if (mode === "youtube") {
        setStage("Retrieving the transcript");
        const response = await fetch("/api/youtube", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: youtubeUrl }),
        });
        const payload = await response.json() as { transcript?: string; title?: string; channel?: string; error?: string };
        if (!response.ok || !payload.transcript) throw new Error(payload.error || "Could not retrieve the transcript.");
        setStage("Finding the best opportunity");
        await onAnalyze(payload.transcript, `${payload.title} · ${payload.channel}`);
      } else {
        const clean = text.trim();
        if (clean.length < 80) return;
        setStage("Finding the best opportunity");
        await onAnalyze(clean, mode === "audio" ? "Uploaded recording" : "Pasted content");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "KIM could not read this source.");
    } finally {
      setBusy(false);
      setStage("Reading your expertise");
    }
  }

  return (
    <section className="source-panel" id="upload">
      <div className="section-kicker"><Sparkles /> Feed KIM</div>
      <h2>Show KIM what you <em>already know.</em></h2>
      <p className="section-copy">Use a transcript, newsletter, course outline, podcast, or video. KIM looks for expertise, buyer pain, proof, and a sellable outcome.</p>

      <div className="input-shell">
        <div className="segmented" role="tablist" aria-label="Source type">
          <button role="tab" aria-selected={mode === "youtube"} className={mode === "youtube" ? "active" : ""} onClick={() => setMode("youtube")}><Youtube /> YouTube</button>
          <button role="tab" aria-selected={mode === "paste"} className={mode === "paste" ? "active" : ""} onClick={() => setMode("paste")}><FileText /> Paste</button>
          <button role="tab" aria-selected={mode === "audio"} className={mode === "audio" ? "active" : ""} onClick={() => setMode("audio")}><FileAudio /> Audio</button>
        </div>

        {mode === "youtube" && <div className="youtube-input"><Youtube /><input value={youtubeUrl} onChange={(event) => setYoutubeUrl(event.target.value)} placeholder="https://youtube.com/watch?v=..." aria-label="YouTube URL" /></div>}
        {mode === "audio" && <p className="input-note">Audio transcription is prepared for the server adapter. For now, paste the transcript below.</p>}
        {mode !== "youtube" && <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Paste content that shows what you teach, the problems you solve, your method, and any results you have achieved..."
          aria-label="Content to analyze"
        />}
        {error && <div className="source-error" role="alert"><span>{error}</span>{mode === "youtube" && <button onClick={() => { setMode("paste"); setError(""); }}>Paste transcript instead <ArrowRight /></button>}</div>}
        <div className="input-actions">
          <span>{mode === "youtube" ? "Transcript-first analysis" : `${text.length.toLocaleString()} characters`}</span>
          {mode !== "youtube" && <button className="text-button" onClick={() => setText(demoTranscript)}>Use an example</button>}
          <button className="button primary large" disabled={(mode === "youtube" ? youtubeUrl.trim().length < 12 : text.trim().length < 80) || busy} onClick={submit}>
            {busy ? <><span className="spinner" /> {stage}</> : <>Find my opportunity <ArrowRight /></>}
          </button>
        </div>
      </div>
    </section>
  );
}

function Interview({ analysis, onComplete }: { analysis: Analysis; onComplete: (answers: string[]) => void }) {
  const [answers, setAnswers] = useState<string[]>(analysis.questions.map(() => ""));
  return (
    <section className="decision-wrap" id="interview">
      <div className="interview-card">
        <div className="section-kicker"><Lightbulb /> KIM needs sharper evidence</div>
        <h2>Three answers will make this recommendation worth acting on.</h2>
        <p>KIM will not dress weak evidence up as certainty. Add what the source did not prove.</p>
        <div className="interview-grid">
          {analysis.questions.map((question, index) => (
            <label key={question}>
              <span>0{index + 1}</span>{question}
              <textarea value={answers[index]} onChange={(event) => setAnswers((current) => current.map((answer, answerIndex) => answerIndex === index ? event.target.value : answer))} />
            </label>
          ))}
        </div>
        <button className="button primary large" disabled={answers.some((answer) => answer.trim().length < 10)} onClick={() => onComplete(answers)}>
          Strengthen my recommendation <ArrowRight />
        </button>
      </div>
    </section>
  );
}

function Decision({ analysis, onAccept, onReset, onSelect }: { analysis: Analysis; onAccept: () => void; onReset: () => void; onSelect: (opportunity: Opportunity) => void }) {
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const opportunity = analysis.opportunity;
  return (
    <section className="decision-wrap" id="decision">
      <div className="decision-header">
        <div>
          <div className="section-kicker"><Target /> Your decision</div>
          <h2>Here’s what to sell.</h2>
        </div>
        <div className="confidence"><strong>{opportunity.confidence}%</strong><span>Evidence confidence</span></div>
      </div>

      <div className="decision-grid">
        <article className="primary-opportunity">
          <span className="label">Recommended offer</span>
          <h3>{opportunity.name}</h3>
          <p>{opportunity.rationale}</p>
          <div className="offer-meta">
            <span><small>Format</small>{opportunity.type}</span>
            <span><small>Suggested price</small>{opportunity.price}</span>
          </div>
          <button className="button primary large" onClick={onAccept}>Build this offer <Rocket /></button>
        </article>

        <div className="answer-stack">
          <article><small>What you teach</small><strong>{analysis.expertise}</strong></article>
          <article><small>Who wants it</small><strong>{opportunity.buyer}</strong></article>
          <article><small>What they want</small><strong>{analysis.audienceWants.join(", ")}</strong></article>
          <article className="next-action"><small>Do this today</small><strong>{analysis.nextAction}</strong></article>
        </div>
      </div>

      <button className="evidence-toggle" onClick={() => setEvidenceOpen(!evidenceOpen)}>
        <ShieldCheck /> Why KIM recommends this <ChevronDown className={evidenceOpen ? "rotated" : ""} />
      </button>
      {evidenceOpen && (
        <div className="evidence-grid">
          {opportunity.evidence.map((item) => <blockquote key={item.quote}><Quote /><p>“{item.quote}”</p><small>{item.reason}</small></blockquote>)}
        </div>
      )}
      <div className="alternatives">
        <div><span className="label">Other credible paths</span><p>KIM recommends one path, but you can choose a different delivery model.</p></div>
        {analysis.alternatives.slice(0, 2).map((item) => (
          <button key={item.name} onClick={() => onSelect(item)}>
            <span>{item.type}</span><strong>{item.name}</strong><small>{item.price} · {item.confidence}% evidence</small><ArrowRight />
          </button>
        ))}
      </div>
      <button className="text-button reset" onClick={onReset}>Analyze different content</button>
    </section>
  );
}

function landingPageText(analysis: Analysis, kit: LaunchKit) {
  return [
    analysis.opportunity.name,
    kit.landingPage.headline,
    kit.landingPage.subhead,
    ...kit.landingPage.bullets.map((bullet) => `- ${bullet}`),
    `Investment: ${analysis.opportunity.price}`,
    kit.landingPage.cta,
  ].join("\n\n");
}

function ctaDestination(value: string) {
  if (!value.trim()) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}

function LandingPagePreview({ analysis, kit, copy }: { analysis: Analysis; kit: LaunchKit; copy: (text: string) => Promise<boolean> }) {
  const [destination, setDestination] = useState("");
  const [copied, setCopied] = useState(false);
  const ctaUrl = ctaDestination(destination);

  async function copyPage() {
    if (!await copy(landingPageText(analysis, kit))) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="artifact-panel landing-preview">
      <div className="artifact-head">
        <span>Landing page</span>
        <button onClick={copyPage}><Clipboard /> {copied ? "Page copied" : "Copy full page"}</button>
      </div>
      <div className="landing-tools">
        <label>
          <span>CTA destination</span>
          <input value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="calendly.com/your-name or checkout link" inputMode="url" />
        </label>
        <p>Add your booking, application, or checkout link to make the preview button live.</p>
      </div>
      <div className="mini-page">
        <span>{analysis.opportunity.name}</span>
        <h3>{kit.landingPage.headline}</h3>
        <p>{kit.landingPage.subhead}</p>
        <div className="landing-proof">
          <span><small>Designed for</small>{analysis.opportunity.buyer}</span>
          <span><small>Investment</small>{analysis.opportunity.price}</span>
        </div>
        <ul>{kit.landingPage.bullets.map((bullet) => <li key={bullet}><Check />{bullet}</li>)}</ul>
        {ctaUrl
          ? <a className="button primary landing-cta" href={ctaUrl} target="_blank" rel="noreferrer">{kit.landingPage.cta} <ArrowRight /></a>
          : <button className="button primary landing-cta" disabled>{kit.landingPage.cta} <ArrowRight /></button>}
        {!ctaUrl && <small className="cta-note">Add a destination above to activate this button.</small>}
      </div>
    </div>
  );
}

function LaunchWorkspace({ analysis, kit, onBack, onApplyRevision }: { analysis: Analysis; kit: LaunchKit; onBack: () => void; onApplyRevision: (revision: OfferRevision) => void }) {
  const [active, setActive] = useState<"offer" | "page" | "outreach" | "feedback" | "sprint">("offer");
  const [feedback, setFeedback] = useState("");
  const [revision, setRevision] = useState<OfferRevision | null>(null);
  const [completed, setCompleted] = useState<boolean[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("kim-sprint") || "[]");
      return Array.isArray(stored) && stored.length === sprintDays.length ? stored.map(Boolean) : sprintDays.map(() => false);
    } catch {
      return sprintDays.map(() => false);
    }
  });
  useEffect(() => localStorage.setItem("kim-sprint", JSON.stringify(completed)), [completed]);
  const progress = Math.round((completed.filter(Boolean).length / sprintDays.length) * 100);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  return (
    <section className="launch-workspace">
      <header>
        <button className="text-button" onClick={onBack}>← Back to decision</button>
        <div><div className="section-kicker"><Rocket /> Launch workspace</div><h2>{analysis.opportunity.name}</h2></div>
        <div className="progress-ring" style={{ "--progress": `${progress * 3.6}deg` } as React.CSSProperties}><span>{progress}%</span></div>
      </header>

      <div className="workspace-tabs">
        {([['offer','Offer'],['page','Landing page'],['outreach','Outreach'],['feedback','Buyer feedback'],['sprint','7-day sprint']] as const).map(([key, label]) => <button className={active === key ? "active" : ""} onClick={() => setActive(key)} key={key}>{label}</button>)}
      </div>

      {active === "offer" && <div className="artifact-panel"><div className="artifact-head"><span>Offer blueprint</span><button onClick={() => copy(kit.positioning)}><Clipboard /> Copy</button></div><h3>{analysis.opportunity.name}</h3><p className="lead">{kit.positioning}</p><div className="artifact-grid"><div><small>Buyer</small><strong>{analysis.opportunity.buyer}</strong></div><div><small>Problem</small><strong>{analysis.opportunity.pain}</strong></div><div><small>Outcome</small><strong>{analysis.opportunity.outcome}</strong></div><div><small>Price</small><strong>{analysis.opportunity.price}</strong></div></div><h4>What the buyer receives</h4><ul>{kit.deliverables.map((item) => <li key={item}><Check />{item}</li>)}</ul></div>}

      {active === "page" && <LandingPagePreview analysis={analysis} kit={kit} copy={copy} />}

      {active === "outreach" && <div className="artifact-panel"><div className="artifact-head"><span>Validation outreach</span></div>{kit.outreach.map((message, index) => <article className="message" key={message}><small>Message {index + 1}</small><p>{message}</p><button onClick={() => copy(message)}><Clipboard /> Copy</button></article>)}<h4>Discovery questions</h4><ol>{kit.discoveryQuestions.map((question) => <li key={question}>{question}</li>)}</ol></div>}

      {active === "feedback" && <div className="artifact-panel feedback-panel"><div className="artifact-head"><span>Buyer feedback loop</span><strong>Use their words, not guesses</strong></div><h3>What did buyers say?</h3><p className="lead">Paste objections or call notes. KIM will revise the offer without abandoning the evidence behind it.</p><textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Example: I understand the value, but it feels expensive and I do not have time for a long engagement..." /><button className="button primary large" disabled={feedback.trim().length < 20} onClick={() => setRevision(refineOffer(analysis, feedback))}>Refine this offer <Sparkles /></button>{revision && <div className="revision-card"><span className="label">Revised offer</span><h4>{revision.opportunity.name}</h4><p>{revision.opportunity.outcome}</p><strong>{revision.opportunity.price}</strong><ul>{revision.changes.map((change) => <li key={change}><Check />{change}</li>)}</ul><div className="next-test"><small>Next market test</small>{revision.nextTest}</div><button className="button secondary" onClick={() => onApplyRevision(revision)}>Apply this revision</button></div>}</div>}

      {active === "sprint" && <div className="artifact-panel"><div className="artifact-head"><span>Seven-day validation sprint</span><strong>{completed.filter(Boolean).length}/{sprintDays.length} complete</strong></div><div className="sprint-list">{sprintDays.map(([title, detail], index) => <label className={completed[index] ? "done" : ""} key={title}><input type="checkbox" checked={completed[index]} onChange={() => setCompleted((current) => current.map((value, itemIndex) => itemIndex === index ? !value : value))} /><span className="day">Day {index + 1}</span><span><strong>{title}</strong><small>{detail}</small></span><Check /></label>)}</div></div>}
    </section>
  );
}

function MarketingSections() {
  return <>
    <section className="mandate" id="mandate"><div><span>THE MANDATE</span><h2>Not another AI opinion.<br /><em>A business decision.</em></h2></div><p>KIM reads what you actually teach, finds the expensive problem your knowledge can solve, and turns it into an offer you can validate before you spend weeks building it.</p></section>
    <section className="how" id="how"><div className="section-kicker"><Play /> One focused workflow</div><h2>From knowledge to market evidence.</h2><div className="how-grid">{[["01","Feed KIM","Bring a transcript, article, talk, or recording."],["02","Make the decision","Get one offer, buyer, price, evidence, and next action."],["03","Validate before building","Run a seven-day sprint and let buyer feedback improve the offer."]].map(([number,title,copy]) => <article key={number}><span>{number}</span><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
  </>;
}

export default function App() {
  const [phase, setPhase] = useState<Phase>("input");
  const [source, setSource] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const launchKit = useMemo(() => analysis ? buildLaunchKit(analysis) : null, [analysis]);

  async function analyze(text: string, label: string) {
    let result: Analysis;
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, sourceLabel: label }),
      });
      if (!response.ok) throw new Error("Server analysis unavailable");
      result = await response.json() as Analysis;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 700));
      result = analyzeContent(text, label);
    }
    setSource(text);
    setAnalysis(result);
    setPhase(result.evidenceSufficient ? "decision" : "questions");
    setTimeout(() => document.getElementById(result.evidenceSufficient ? "decision" : "interview")?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  function completeInterview(answers: string[]) {
    const result = analyzeContent(source, analysis?.sourceLabel, answers);
    setAnalysis(result);
    setPhase(result.evidenceSufficient ? "decision" : "questions");
  }

  function reset() {
    setAnalysis(null);
    setPhase("input");
    document.getElementById("upload")?.scrollIntoView({ behavior: "smooth" });
  }

  function selectOpportunity(opportunity: Opportunity) {
    setAnalysis((current) => current ? {
      ...current,
      opportunity,
      alternatives: [current.opportunity, ...current.alternatives.filter((item) => item.name !== opportunity.name)].slice(0, 2),
    } : current);
  }

  function applyRevision(revision: OfferRevision) {
    setAnalysis((current) => current ? { ...current, opportunity: revision.opportunity, nextAction: revision.nextTest } : current);
  }

  return (
    <div id="top">
      <Header onStart={() => document.getElementById("upload")?.scrollIntoView({ behavior: "smooth" })} />
      {phase !== "launch" && <main>
        <section className="hero">
          <div className="hero-badge"><Sparkles /> The AI Opportunity Partner</div>
          <h1>Turn what you know into<br /><em>an offer people want.</em></h1>
          <p>KIM finds the strongest business opportunity inside your expertise, proves why it fits, and helps you validate it in seven days.</p>
          <button className="button primary hero-cta" onClick={() => document.getElementById("upload")?.scrollIntoView({ behavior: "smooth" })}>Find my opportunity <ArrowRight /></button>
          <div className="hero-proof"><span><ShieldCheck /> Evidence-backed</span><span><Target /> One clear decision</span><span><Rocket /> Ready to validate</span></div>
        </section>
        {phase === "input" && <SourceInput onAnalyze={analyze} />}
        {phase === "questions" && analysis && <Interview analysis={analysis} onComplete={completeInterview} />}
        {phase === "decision" && analysis && <Decision analysis={analysis} onAccept={() => setPhase("launch")} onReset={reset} onSelect={selectOpportunity} />}
        {phase === "input" && <MarketingSections />}
      </main>}
      {phase === "launch" && analysis && launchKit && <LaunchWorkspace analysis={analysis} kit={launchKit} onBack={() => setPhase("decision")} onApplyRevision={applyRevision} />}
      <footer><Brand /><p>Find the offer. Prove the demand. Make the first sale.</p><span>© 2026 KIM</span></footer>
    </div>
  );
}

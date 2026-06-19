import { describe, expect, it } from "vitest";
import { analyzeContent, buildLaunchKit, refineOffer } from "./analyzer";

const consulting = `I teach independent consultants how to package expertise into a fixed-scope diagnostic service. My clients struggle with unpaid discovery calls and underpriced custom projects. My three-step method interviews former clients, identifies the most expensive repeated problem, and packages an audit with a prioritized action plan. One consultant used the process to sell paid audits and convert buyers into implementation projects.`;

const podcasting = `I teach new podcasters how to choose microphones, design a recording workflow, edit clean audio, and distribute each episode. My five-step launch framework has helped clients avoid expensive equipment mistakes and publish consistently. A recent client used the checklist to launch a professional interview show in three weeks.`;

describe("KIM opportunity engine", () => {
  it("creates different opportunities from different expertise", () => {
    const consultingResult = analyzeContent(consulting);
    const podcastResult = analyzeContent(podcasting);
    expect(consultingResult.opportunity.name).toContain("Productized");
    expect(podcastResult.opportunity.name).toContain("Podcast");
    expect(consultingResult.opportunity.name).not.toBe(podcastResult.opportunity.name);
  });

  it("asks for missing evidence instead of overstating confidence", () => {
    const result = analyzeContent("I sometimes help people with business ideas and enjoy teaching useful things.");
    expect(result.evidenceSufficient).toBe(false);
    expect(result.questions).toHaveLength(3);
    expect(result.opportunity.confidence).toBeLessThan(70);
    expect(result.alternatives.every((item) => item.confidence < 70)).toBe(true);
  });

  it("generates launch assets aligned to the selected opportunity", () => {
    const result = analyzeContent(consulting);
    const kit = buildLaunchKit(result);
    expect(kit.positioning).toContain(result.opportunity.name);
    expect(kit.landingPage.subhead).toContain(result.opportunity.name);
    expect(kit.landingPage.headline).toContain(result.opportunity.outcome);
    expect(kit.landingPage.headline).not.toContain("Turn ");
    expect(kit.landingPage.cta).toBe("Book the audit");
    expect(kit.outreach).toHaveLength(2);
    expect(kit.discoveryQuestions.length).toBeGreaterThanOrEqual(4);
  });

  it("revises an offer using buyer objections", () => {
    const result = analyzeContent(consulting);
    const revision = refineOffer(result, "It sounds useful but the price feels expensive and I am too busy for a long engagement.");
    expect(revision.opportunity.name).toContain("Pilot");
    expect(revision.opportunity.outcome).toContain("30-day");
    expect(revision.changes).toHaveLength(2);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchVerifiedYoutubeTranscript } from "./youtube-server";

describe("YouTube transcript retrieval", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses the current Android client when web caption responses are empty", async () => {
    const words = Array.from({ length: 50 }, (_, index) => `word${index}`).join(" ");
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/watch?")) return new Response("<html></html>");
      if (url.includes("/youtubei/v1/player")) {
        const body = JSON.parse(String(init?.body)) as { context: { client: { clientVersion: string } } };
        expect(body.context.client.clientVersion).toBe("20.10.38");
        return Response.json({
          captions: {
            playerCaptionsTracklistRenderer: {
              captionTracks: [{ baseUrl: "https://www.youtube.com/api/timedtext?fixture=1", languageCode: "en", kind: "asr" }],
            },
          },
        });
      }
      if (url.includes("type=list")) return new Response("");
      if (url.includes("fixture=1")) return new Response(`<timedtext><body><p t="0" d="1000"><s>${words}</s></p></body></timedtext>`);
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchVerifiedYoutubeTranscript("_UAgZsOS16U");

    expect(result.method).toBe("caption-track");
    expect(result.transcript.split(/\s+/)).toHaveLength(50);
  });

  it("uses the public transcript fallback when YouTube blocks server requests", async () => {
    const words = Array.from({ length: 50 }, (_, index) => `word${index}`).join(" ");
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("youtube-transcript.ai")) {
        return new Response(`# Transcript: Fixture\n\n## Transcript\n[0:01] ${words}`);
      }
      if (url.includes("type=list")) return new Response("");
      if (url.includes("/youtubei/v1/player")) return Response.json({});
      if (url.includes("/watch?")) return new Response("<html></html>");
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchVerifiedYoutubeTranscript("_UAgZsOS16U");

    expect(result.method).toBe("public-fallback");
    expect(result.transcript.split(/\s+/)).toHaveLength(50);
  });
});

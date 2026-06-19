import { fetchTranscript, YoutubeTranscriptNotAvailableLanguageError } from "youtube-transcript";

type CaptionTrack = { baseUrl: string; languageCode: string; kind?: string; name?: { simpleText?: string } };

function wordCount(value: string) {
  return value.split(/\s+/).filter(Boolean).length;
}

function decodeEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function jsonBlock(source: string, start: number) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (escaped) { escaped = false; continue; }
    if (char === "\\") { escaped = true; continue; }
    if (char === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (char === "{" || char === "[") depth += 1;
    if (char === "}" || char === "]") depth -= 1;
    if (depth === 0) return source.slice(start, index + 1);
  }
  return "";
}

function playerResponse(html: string) {
  for (const marker of ["ytInitialPlayerResponse =", "ytInitialPlayerResponse=", "var ytInitialPlayerResponse ="]) {
    const markerIndex = html.indexOf(marker);
    if (markerIndex === -1) continue;
    const start = html.indexOf("{", markerIndex + marker.length);
    if (start === -1) continue;
    try { return JSON.parse(jsonBlock(html, start)); } catch { /* Continue. */ }
  }
  return null;
}

function normalizeTracks(tracks: Array<Record<string, unknown>> = []): CaptionTrack[] {
  return tracks.map((track) => ({
    baseUrl: decodeEntities(String(track.baseUrl || track.url || "")).replace(/\\u0026/g, "&"),
    languageCode: String(track.languageCode || track.langCode || track.vssId || ""),
    kind: String(track.kind || ""),
    name: typeof track.name === "object" ? track.name as { simpleText?: string } : { simpleText: String(track.name || "") },
  })).filter((track) => Boolean(track.baseUrl));
}

function tracksFromHtml(html: string) {
  const response = playerResponse(html);
  const tracks = response?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
  if (tracks.length) return normalizeTracks(tracks);
  const marker = '"captionTracks":';
  const markerIndex = html.indexOf(marker);
  const start = markerIndex === -1 ? -1 : html.indexOf("[", markerIndex + marker.length);
  if (start === -1) return [];
  try { return normalizeTracks(JSON.parse(jsonBlock(html, start))); } catch { return []; }
}

async function innertubeTracks(videoId: string) {
  const clients = [
    {
      clientName: "ANDROID",
      clientVersion: "20.10.38",
      clientNumber: "3",
      androidSdkVersion: 34,
      userAgent: "com.google.android.youtube/20.10.38 (Linux; U; Android 14)",
    },
    {
      clientName: "WEB",
      clientVersion: "2.20260617.01.00",
      clientNumber: "1",
      userAgent: "Mozilla/5.0",
    },
  ];
  for (const client of clients) {
    try {
      const response = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": client.userAgent, "X-YouTube-Client-Name": client.clientNumber, "X-YouTube-Client-Version": client.clientVersion },
        body: JSON.stringify({
          videoId,
          context: {
            client: {
              clientName: client.clientName,
              clientVersion: client.clientVersion,
              ...(client.androidSdkVersion ? { androidSdkVersion: client.androidSdkVersion } : {}),
            },
          },
        }),
      });
      if (!response.ok) continue;
      const data = await response.json();
      const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      if (tracks.length) return normalizeTracks(tracks);
    } catch { /* Try the next client. */ }
  }
  return [];
}

async function timedTextTracks(videoId: string) {
  try {
    const response = await fetch(`https://www.youtube.com/api/timedtext?type=list&v=${videoId}&hl=en`);
    if (!response.ok) return [];
    const xml = await response.text();
    return [...xml.matchAll(/<track[^>]+>/g)].map((match) => {
      const attribute = (name: string) => decodeEntities(match[0].match(new RegExp(`${name}="([^"]*)"`))?.[1] || "");
      const languageCode = attribute("lang_code") || "en";
      return { languageCode, name: { simpleText: attribute("lang_original") }, baseUrl: `https://www.youtube.com/api/timedtext?v=${videoId}&lang=${encodeURIComponent(languageCode)}&fmt=json3` };
    });
  } catch { return []; }
}

function trackScore(track: CaptionTrack) {
  const label = `${track.languageCode} ${track.name?.simpleText || ""}`.toLowerCase();
  return (/^en/.test(track.languageCode) ? 60 : 0) + (/english/.test(label) ? 40 : 0) + (track.kind !== "asr" ? 10 : 0);
}

function parseTranscript(payload: string) {
  const clean = payload.trim();
  if (!clean) return "";
  if (clean.startsWith("{")) {
    try {
      const data = JSON.parse(clean);
      return (data.events || []).flatMap((event: { segs?: Array<{ utf8?: string }> }) => event.segs || []).map((segment: { utf8?: string }) => segment.utf8 || "").join(" ").replace(/\s+/g, " ").trim();
    } catch { return ""; }
  }
  return clean.replace(/<text[^>]*>(.*?)<\/text>/g, (_, text) => `${decodeEntities(text)} `).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

async function transcriptFromTracks(tracks: CaptionTrack[]) {
  for (const track of [...tracks].sort((a, b) => trackScore(b) - trackScore(a))) {
    const urls = [track.baseUrl];
    try {
      const jsonUrl = new URL(track.baseUrl);
      jsonUrl.searchParams.set("fmt", "json3");
      urls.unshift(jsonUrl.toString());
    } catch { /* Use the original URL. */ }
    for (const url of urls) {
      try {
        const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
        if (!response.ok) continue;
        const transcript = parseTranscript(await response.text());
        if (transcript.split(/\s+/).length >= 40) return transcript;
      } catch { /* Try the next URL. */ }
    }
  }
  return "";
}

function transcriptParams(html: string) {
  const match = html.match(/"getTranscriptEndpoint":\{"params":"((?:\\.|[^"\\])+)"/);
  if (!match) return "";
  try { return JSON.parse(`"${match[1]}"`); } catch { return decodeEntities(match[1]); }
}

function collectSegments(node: unknown, output: string[] = []): string[] {
  if (!node || typeof node !== "object") return output;
  const record = node as Record<string, unknown>;
  const renderer = record.transcriptSegmentRenderer as { snippet?: { runs?: Array<{ text?: string }> } } | undefined;
  const text = renderer?.snippet?.runs?.map((run) => run.text || "").join("").trim();
  if (text) output.push(text);
  Object.values(record).forEach((value) => Array.isArray(value) ? value.forEach((item) => collectSegments(item, output)) : collectSegments(value, output));
  return output;
}

async function transcriptFromPanel(videoId: string, html: string) {
  const params = transcriptParams(html);
  if (!params) return "";
  try {
    const response = await fetch("https://www.youtube.com/youtubei/v1/get_transcript?prettyPrint=false", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0", "X-YouTube-Client-Name": "1", "X-YouTube-Client-Version": "2.20240601.00.00" },
      body: JSON.stringify({ context: { client: { clientName: "WEB", clientVersion: "2.20240601.00.00" } }, videoId, params }),
    });
    if (!response.ok) return "";
    return collectSegments(await response.json()).join(" ").replace(/\s+/g, " ").trim();
  } catch { return ""; }
}

async function packageTranscript(videoId: string) {
  try { return (await fetchTranscript(videoId, { lang: "en" })).map((row) => row.text).join(" ").replace(/\s+/g, " ").trim(); }
  catch (error) {
    if (!(error instanceof YoutubeTranscriptNotAvailableLanguageError)) return "";
    try { return (await fetchTranscript(videoId)).map((row) => row.text).join(" ").replace(/\s+/g, " ").trim(); }
    catch { return ""; }
  }
}

function collapseRepeatedBlocks(value: string) {
  const words = value.split(/\s+/).filter(Boolean);
  const output: string[] = [];
  for (let index = 0; index < words.length;) {
    let repeatedBlock = 0;
    const maxBlock = Math.min(40, Math.floor((words.length - index) / 2));
    for (let size = maxBlock; size >= 3; size -= 1) {
      const first = words.slice(index, index + size).join(" ").toLowerCase();
      const second = words.slice(index + size, index + size * 2).join(" ").toLowerCase();
      if (first === second) { repeatedBlock = size; break; }
    }
    if (!repeatedBlock) {
      output.push(words[index]);
      index += 1;
      continue;
    }
    output.push(...words.slice(index, index + repeatedBlock));
    index += repeatedBlock;
    while (words.slice(index, index + repeatedBlock).join(" ").toLowerCase() === output.slice(-repeatedBlock).join(" ").toLowerCase()) {
      index += repeatedBlock;
    }
  }
  return output.join(" ");
}

async function publicTranscriptFallback(videoId: string) {
  try {
    const response = await fetch(`https://youtube-transcript.ai/transcript/${videoId}.txt?lang=en`, {
      headers: { Accept: "text/markdown, text/plain" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return "";
    const markdown = await response.text();
    const transcript = (markdown.split(/\n## Transcript\s*\n/i)[1] || "")
      .replace(/^\[\d{1,3}:\d{2}(?::\d{2})?\]\s*/gm, "")
      .replace(/\s+/g, " ")
      .trim();
    return collapseRepeatedBlocks(transcript);
  } catch {
    return "";
  }
}

export async function fetchVerifiedYoutubeTranscript(videoId: string) {
  let html = "";
  try {
    const response = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/125 Safari/537.36" } });
    if (response.ok) html = await response.text();
  } catch { /* Continue with API clients. */ }

  const tracks = [...tracksFromHtml(html), ...(await innertubeTracks(videoId)), ...(await timedTextTracks(videoId))];
  const fromTracks = await transcriptFromTracks(tracks);
  if (fromTracks) return { transcript: fromTracks, method: "caption-track" };
  const fromPanel = await transcriptFromPanel(videoId, html);
  if (wordCount(fromPanel) >= 40) return { transcript: fromPanel, method: "transcript-panel" };
  const fromPackage = await packageTranscript(videoId);
  if (wordCount(fromPackage) >= 40) return { transcript: fromPackage, method: "package" };
  const fromPublicFallback = await publicTranscriptFallback(videoId);
  return { transcript: fromPublicFallback, method: fromPublicFallback ? "public-fallback" : "unavailable" };
}

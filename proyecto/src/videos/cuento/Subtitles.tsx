// Word-by-word captions in the short-video idiom (pages of a few words, the spoken word highlighted and popping),
// the way Remotion's createTikTokStyleCaptions() pages them, but built straight from our timing.json words and
// dressed differently for each art style. Off by default: --subtitulos in hacer_video.py, or props {"subs": true}.
import React, { useMemo } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import timing from "./timing.json";
import type { StyleName } from "./style";

type Word = { w: string; f: number; fe: number };
type Page = { words: Word[]; from: number; to: number };

const MAX_WORDS = 4;      // words per page
const BREAK_GAP = 9;      // a pause longer than this (frames) starts a new page
const HOLD = 8;           // frames a page stays after its last word

/** group words into short pages: by sentence, by pauses, at most MAX_WORDS, never ending on a tiny word */
const shotOf = (w: Word) => timing.shots.findIndex((s) => w.f >= s.a && w.f < s.b);
function paginate(words: Word[]): Page[] {
  const small = /^(y|e|o|u|a|de|del|el|la|los|las|un|una|en|que|por|con|su|sus|se|no|ni|al|lo|le|es)$/i;
  const pages: Page[] = [];
  let cur: Word[] = [];
  const flush = () => { if (cur.length) pages.push({ words: cur, from: cur[0].f - 2, to: cur[cur.length - 1].fe + HOLD }); cur = []; };
  words.forEach((w, i) => {
    const prev = words[i - 1];
    // sentences = shots (TTS word lists often drop punctuation), or a written full stop
    const sentenceEnd = prev && (shotOf(prev) !== shotOf(w) || /[.!?…]$/.test(prev.w));
    if (cur.length && (sentenceEnd || w.f - prev.fe > BREAK_GAP || cur.length >= MAX_WORDS)) {
      // don't leave "de", "la", "y"… dangling at the end of a page: carry it to the next one
      if (!sentenceEnd && cur.length > 1 && small.test(cur[cur.length - 1].w.replace(/[^\wáéíóúñü]/gi, ""))) {
        const carry = cur.pop()!; flush(); cur = [carry];
      } else flush();
    }
    cur.push(w);
  });
  flush();
  for (let i = 0; i < pages.length - 1; i++) pages[i].to = Math.min(pages[i].to, pages[i + 1].from);
  return pages;
}

const LOOKS: Record<StyleName, { font: string; size: number; upper: boolean; color: string; active: string; edge: string; block?: string; tilt: number }> = {
  anime: { font: "'Trebuchet MS', 'Arial Rounded MT Bold', 'Segoe UI', sans-serif", size: 86, upper: false, color: "#fff7e6", active: "#ffd84a", edge: "#2a1838", tilt: 0 },
  vangogh: { font: "Georgia, 'Palatino Linotype', 'Book Antiqua', serif", size: 88, upper: false, color: "#fdf6d8", active: "#f6d24a", edge: "#14205a", tilt: 3 },
  picasso: { font: "'Arial Black', 'Arial Bold', Impact, sans-serif", size: 74, upper: true, color: "#f4ead6", active: "#1c1612", edge: "#1c1612", block: "#c8603e", tilt: 4 },
};

export const Subtitles: React.FC<{ style?: StyleName }> = ({ style = "anime" }) => {
  const f = useCurrentFrame();
  const { height, fps } = useVideoConfig();
  const k = height / 1920;
  const pages = useMemo(() => paginate(timing.words as Word[]), []);
  const page = pages.find((p) => f >= p.from && f < p.to);
  if (!page) return null;
  const S = LOOKS[style];
  const appear = Math.min(1, (f - page.from) / 4);
  return (
    <div style={{ position: "absolute", left: 70 * k, right: 70 * k, top: 1490 * k, display: "flex", flexWrap: "wrap", justifyContent: "center",
      alignItems: "center", gap: `${10 * k}px ${18 * k}px`, opacity: appear, transform: `translateY(${(1 - appear) * 16 * k}px)` }}>
      {page.words.map((w, i) => {
        const on = f >= w.f && f < (page.words[i + 1]?.f ?? page.to);
        const t = (f - w.f) / fps;
        const pop = on ? 1 + 0.14 * Math.exp(-t * 9) * Math.cos(t * 26) + 0.04 : 1; // springy pop when the word is said
        const said = f >= w.f;
        const text = S.upper ? w.w.toUpperCase() : w.w;
        const tilt = S.tilt ? ((i % 2 ? 1 : -1) * S.tilt * (on ? 1.4 : 0.6)) : 0;
        const edge = S.edge;
        const outline = [...Array(8)].map((_, j) => {
          const a = (j / 8) * Math.PI * 2, d = 4.5 * k;
          return `${(Math.cos(a) * d).toFixed(1)}px ${(Math.sin(a) * d).toFixed(1)}px 0 ${edge}`;
        }).join(", ") + `, 0 ${6 * k}px ${10 * k}px rgba(0,0,0,.45)`;
        const block = S.block && on;
        return (
          <span key={i} style={{
            fontFamily: S.font, fontSize: S.size * k, fontWeight: 800, lineHeight: 1.15, letterSpacing: S.upper ? 1 * k : 0,
            color: block ? "#f4ead6" : on ? S.active : said ? S.color : S.color,
            opacity: said || on ? 1 : 0.72,
            textShadow: block ? `0 ${4 * k}px 0 ${edge}` : outline,
            transform: `scale(${pop.toFixed(3)}) rotate(${tilt}deg)`, display: "inline-block",
            padding: block ? `${2 * k}px ${14 * k}px` : 0,
            background: block ? S.block : "transparent",
            border: block ? `${5 * k}px solid ${edge}` : "none",
            clipPath: block ? "polygon(4% 0, 100% 6%, 96% 100%, 0 92%)" : "none",
          }}>{text}</span>
        );
      })}
    </div>
  );
};

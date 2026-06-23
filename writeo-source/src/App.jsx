import { useState, useEffect, useCallback } from "react";
import "./index.css";

// ── Design Tokens ─────────────────────────────────────────────
const C = {
  bg:          "#0a0e2e",
  bgMid:       "#0d1240",
  surface:     "#111845",
  surfaceHi:   "#1a2260",
  border:      "#2a3580",
  borderGlow:  "#5b6fd4",
  white:       "#eef0ff",
  whiteDim:    "#9aa3d4",
  accent:      "#7b8fff",
  accentBright:"#a8b4ff",
  gold:        "#c8b8ff",
  glow:        "rgba(100,120,255,0.18)",
  starWhite:   "#dde6ff",
  pink:        "#c9a0ff",
};

const F = {
  title: "'Great Vibes', cursive",
  sub:   "'Cinzel', serif",
  body:  "'Lucida Sans', 'Lucida Grande', 'Lucida Sans Unicode', sans-serif",
};

// ── Data ──────────────────────────────────────────────────────
const EXERCISES = {
  prose: [
    {
      prompt: "Rewrite this bland sentence with more sensory detail:",
      seed: '"She walked into the room."',
      hint: "What did she smell, hear, feel? Textures, sounds, temperatures?",
    },
    {
      prompt: "Describe a character's grief without using the words 'sad' or 'cry'.",
      seed: null,
      hint: "Use objects, physical sensations, or small actions instead.",
    },
    {
      prompt: "Write a single sentence that makes a familiar place feel completely alien.",
      seed: null,
      hint: "Defamiliarize — describe it as if you've never seen it before.",
    },
  ],
  story: [
    {
      prompt: "In exactly 3 sentences, create tension between two characters who haven't spoken yet.",
      seed: null,
      hint: "Tension lives in what's unsaid — use body language, distance, small gestures.",
    },
    {
      prompt: "Write an opening line that makes the reader desperate to know what happens next.",
      seed: null,
      hint: "Drop the reader in the middle. Raise a question you don't immediately answer.",
    },
    {
      prompt: "Describe the moment just before something goes terribly wrong.",
      seed: null,
      hint: "Slow time down. Let the reader feel the dread building.",
    },
  ],
  character: [
    {
      prompt: "Write one line of dialogue that reveals your character's personality without stating it directly.",
      seed: null,
      hint: "What they say — and how — tells us who they are instantly.",
    },
    {
      prompt: "Show a character's flaw in a single action (no interior monologue).",
      seed: null,
      hint: "Actions over thoughts. What does the flaw look like from the outside?",
    },
    {
      prompt: "Write two characters ordering coffee. Their relationship should be obvious by the end.",
      seed: null,
      hint: "Power dynamics, affection, tension — all live in small mundane exchanges.",
    },
  ],
};

const TREE_META = {
  prose: {
    label: "Prose",
    icon: "✦",
    color: C.accentBright,
    desc: "Master the sentence. Sensory detail, rhythm, and voice.",
    long: "Prose is the foundation of all fiction. These exercises build your eye for vivid detail, musical rhythm, and authentic voice — the qualities that make readers feel present in your world.",
  },
  story: {
    label: "Story",
    icon: "◈",
    color: C.pink,
    desc: "Structure tension, pacing, and the art of what to leave out.",
    long: "Great stories are built on tension and release. These exercises train you to create conflict, control pace, and know exactly when to withhold — the invisible architecture readers feel but can't name.",
  },
  character: {
    label: "Character",
    icon: "◉",
    color: C.gold,
    desc: "Make people feel real through dialogue, flaw, and interiority.",
    long: "Unforgettable characters aren't described — they're revealed. These exercises teach you to show personality through action and dialogue, and to write flaws that make readers care.",
  },
};

const XP_PER_EXERCISE = 15;
const XP_PER_LEVEL    = 100;

// ── State management ──────────────────────────────────────────
const DEFAULT_STATE = {
  screen: "landing",
  onboardingStep: 0,
  selectedTree: "prose",
  xp: 0,
  streak: 0,
  lastCompletedDate: null,
  treeProgress: { prose: 0, story: 0, character: 0 },
  lessonExerciseIndex: 0,
  lessonTree: null,
  lessonAnswers: [],
  lessonFeedbacks: [],
};

function useWriteo() {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem("writeo_v3");
      if (saved) {
        const parsed = JSON.parse(saved);
        // Migrate: ensure all keys exist
        return { ...DEFAULT_STATE, ...parsed };
      }
    } catch {}
    return DEFAULT_STATE;
  });

  useEffect(() => {
    try { localStorage.setItem("writeo_v3", JSON.stringify(state)); } catch {}
  }, [state]);

  const update = useCallback((patch) => setState(s => ({ ...s, ...patch })), []);
  return [state, update];
}

// ── AI Feedback ───────────────────────────────────────────────
async function getAIFeedback(tree, promptText, answer) {
  const system = `You are a warm, encouraging fiction writing coach. The student completed a "${tree}" exercise.
Return ONLY a valid JSON object — no markdown fences, no preamble:
{"score":<integer 1-5>,"emoji":"<single emoji>","headline":"<5 words max, punchy>","note":"<2 sentences: what worked + one specific suggestion. Never harsh.>"}`;

  const userMsg = `Exercise prompt: ${promptText}\n\nStudent's response: "${answer}"`;

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 300,
        system,
        messages: [{ role: "user", content: userMsg }],
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const text = (data.content?.[0]?.text || "").trim();
    return JSON.parse(text);
  } catch {
    return {
      score: 4,
      emoji: "✨",
      headline: "Beautiful work!",
      note: "Your response shows real craft and intention. Keep pushing the imagery — specificity is everything.",
    };
  }
}

// ── Shared UI Components ──────────────────────────────────────

function Btn({ children, onClick, variant = "primary", style = {}, disabled = false, fullWidth = false }) {
  const base = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
    borderRadius: 8, cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.45 : 1, transition: "all 0.18s ease",
    fontWeight: 600, border: "none", outline: "none",
    width: fullWidth ? "100%" : "auto",
  };
  const styles = {
    primary: {
      background: "linear-gradient(135deg, #2a3a9f 0%, #1e2d7d 100%)",
      color: C.accentBright, border: `1px solid ${C.borderGlow}`,
      padding: "11px 28px", fontSize: 13,
      boxShadow: "0 0 18px rgba(100,130,255,0.28)",
      fontFamily: F.sub, letterSpacing: "0.1em", textTransform: "uppercase",
    },
    secondary: {
      background: C.bgMid, color: C.whiteDim,
      border: `1px solid ${C.border}`,
      padding: "10px 22px", fontSize: 13, fontFamily: F.body,
    },
    ghost: {
      background: "transparent", color: C.whiteDim, border: "none",
      padding: "8px 14px", fontSize: 13, fontFamily: F.body,
    },
  };

  return (
    <button
      onClick={disabled ? undefined : onClick}
      style={{ ...base, ...styles[variant], ...style }}
      onMouseEnter={e => {
        if (!disabled) {
          e.currentTarget.style.transform = "translateY(-2px) scale(1.02)";
          e.currentTarget.style.filter = "brightness(1.15)";
        }
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = "none";
        e.currentTarget.style.filter = "none";
      }}
      onMouseDown={e => { if (!disabled) e.currentTarget.style.transform = "scale(0.97)"; }}
      onMouseUp={e => { if (!disabled) e.currentTarget.style.transform = "translateY(-2px) scale(1.02)"; }}
    >
      {children}
    </button>
  );
}

function Card({ children, style = {}, glow = false, className = "" }) {
  return (
    <div
      className={className}
      style={{
        background: C.surface,
        border: `1px solid ${glow ? C.borderGlow : C.border}`,
        borderRadius: 14,
        padding: 24,
        boxShadow: glow
          ? `0 0 28px ${C.glow}, inset 0 1px 0 rgba(255,255,255,0.05)`
          : "inset 0 1px 0 rgba(255,255,255,0.03)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function LaceDivider() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "14px 0", opacity: 0.45 }}>
      <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.borderGlow})` }} />
      <span style={{ color: C.starWhite, fontSize: 10, fontFamily: F.sub, letterSpacing: "0.2em" }}>✦ · ✦</span>
      <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${C.borderGlow}, transparent)` }} />
    </div>
  );
}

function XPBar({ xp }) {
  const level    = Math.floor(xp / XP_PER_LEVEL) + 1;
  const pct      = ((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100;
  const xpToNext = XP_PER_LEVEL - (xp % XP_PER_LEVEL);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{
        background: "linear-gradient(135deg, #2a3a9f, #1e2d7d)",
        border: `1px solid ${C.borderGlow}`, color: C.accentBright,
        borderRadius: 6, padding: "3px 12px", fontSize: 12,
        fontFamily: F.sub, letterSpacing: "0.08em", whiteSpace: "nowrap",
        boxShadow: "0 0 10px rgba(100,130,255,0.3)",
      }}>
        LV {level}
      </div>
      <div style={{ flex: 1, height: 7, background: C.bgMid, borderRadius: 999, overflow: "hidden", border: `1px solid ${C.border}` }}>
        <div style={{
          height: "100%", width: `${pct}%`,
          background: `linear-gradient(90deg, ${C.accent}, ${C.accentBright})`,
          borderRadius: 999, transition: "width 0.8s ease",
          boxShadow: `0 0 10px ${C.accent}`,
        }} />
      </div>
      <span style={{ fontFamily: F.body, fontSize: 12, color: C.whiteDim, whiteSpace: "nowrap" }}>
        {xpToNext} XP to next
      </span>
    </div>
  );
}

function NavBar({ title = "Writeo", streak = 0, rightContent }) {
  return (
    <div style={{
      background: C.bgMid, borderBottom: `1px solid ${C.border}`,
      padding: "16px 28px", display: "flex",
      justifyContent: "space-between", alignItems: "center",
      position: "sticky", top: 0, zIndex: 100,
    }}>
      <span style={{ fontFamily: F.title, fontSize: 32, color: C.accentBright, textShadow: `0 0 18px ${C.accent}` }}>
        {title}
      </span>
      {rightContent || (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 18 }}>🔥</span>
          <span style={{ fontFamily: F.sub, fontSize: 14, color: C.white, letterSpacing: "0.04em" }}>{streak}</span>
          <span style={{ fontFamily: F.body, fontSize: 12, color: C.whiteDim }}>day streak</span>
        </div>
      )}
    </div>
  );
}

function NavTabs({ active, onNav }) {
  const tabs = [
    { id: "home",  label: "✦ home" },
    { id: "trees", label: "◈ skill trees" },
    { id: "lesson", label: "◉ practice" },
  ];
  return (
    <div style={{
      display: "flex", gap: 6, justifyContent: "center",
      padding: "12px 20px", background: C.bgMid,
      borderBottom: `1px solid ${C.border}`,
    }}>
      {tabs.map(t => (
        <button
          key={t.id}
          onClick={() => onNav(t.id)}
          style={{
            background: active === t.id ? C.surfaceHi : "transparent",
            border: `1px solid ${active === t.id ? C.borderGlow : C.border}`,
            borderRadius: 999, padding: "7px 20px", cursor: "pointer",
            fontFamily: F.sub, fontSize: 11, color: active === t.id ? C.accentBright : C.whiteDim,
            letterSpacing: "0.08em", transition: "all 0.2s",
            boxShadow: active === t.id ? `0 0 14px ${C.glow}` : "none",
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ── Stars background ──────────────────────────────────────────
const STARS = Array.from({ length: 50 }, (_, i) => ({
  left:    `${(i * 197 % 100)}%`,
  top:     `${(i * 137 % 100)}%`,
  size:    i % 7 === 0 ? 2.5 : i % 3 === 0 ? 1.5 : 1,
  delay:   `${(i * 0.3) % 4}s`,
  dur:     `${2 + (i % 3)}s`,
}));

function StarField() {
  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0, overflow: "hidden" }}>
      {STARS.map((s, i) => (
        <div key={i} style={{
          position: "absolute", left: s.left, top: s.top,
          width: s.size, height: s.size,
          background: C.starWhite, borderRadius: "50%",
          animation: `twinkle ${s.dur} ${s.delay} ease-in-out infinite`,
        }} />
      ))}
    </div>
  );
}

// ── Landing ───────────────────────────────────────────────────
function Landing({ onStart }) {
  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column", position: "relative" }}>
      <StarField />
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", minHeight: "100vh" }}>

        {/* Nav */}
        <nav style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "18px 40px", background: C.bgMid, borderBottom: `1px solid ${C.border}`,
        }}>
          <span style={{ fontFamily: F.title, fontSize: 34, color: C.accentBright, textShadow: `0 0 22px ${C.accent}` }}>
            Writeo
          </span>
          <Btn onClick={onStart}>Begin Your Journey</Btn>
        </nav>

        {/* Hero */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", padding: "60px 24px 40px" }}>

          <div className="fade-in" style={{
            background: "linear-gradient(160deg, #101840 0%, #0a0e2e 100%)",
            border: `1px solid ${C.borderGlow}`, borderRadius: 18,
            padding: "52px 40px", maxWidth: 700, width: "100%",
            textAlign: "center", boxShadow: "0 0 70px rgba(80,100,255,0.14)",
            position: "relative",
          }}>
            {/* Corner sparkles */}
            {["top:16px;left:20px", "top:16px;right:20px", "bottom:16px;left:20px", "bottom:16px;right:20px"].map((pos, i) => (
              <span key={i} style={{
                position: "absolute",
                ...Object.fromEntries(pos.split(";").map(p => p.split(":"))),
                color: C.starWhite, opacity: 0.45, fontSize: 11,
              }}>✦</span>
            ))}

            <div style={{ fontFamily: F.sub, fontSize: 11, color: C.accent, letterSpacing: "0.22em", textTransform: "uppercase", marginBottom: 22, opacity: 0.9 }}>
              ✦ Daily Writing Practice ✦
            </div>
            <h1 style={{
              fontFamily: F.title, fontSize: "clamp(48px, 7vw, 84px)",
              color: C.white, lineHeight: 1.1, margin: "0 0 10px",
              textShadow: "0 0 35px rgba(120,140,255,0.4)",
            }}>
              Become a Better Writer
            </h1>
            <p style={{ fontFamily: F.sub, fontSize: 14, color: C.accentBright, letterSpacing: "0.08em", margin: "0 0 26px" }}>
              One Lesson at a Time
            </p>
            <LaceDivider />
            <p style={{
              fontFamily: F.body, fontSize: 15, color: C.whiteDim,
              lineHeight: 1.85, margin: "0 0 36px", maxWidth: 500,
              marginLeft: "auto", marginRight: "auto",
            }}>
              Daily 10-minute exercises that build real fiction writing skills — prose, storytelling, and character.
              AI feedback after every response.
            </p>
            <Btn onClick={onStart} style={{ fontSize: 14, padding: "14px 44px" }}>
              ✦ Start Writing Free ✦
            </Btn>
          </div>

          {/* Sample card */}
          <div className="fade-in" style={{ maxWidth: 540, width: "100%", marginTop: 32, animationDelay: "0.15s" }}>
            <Card glow>
              <div style={{ fontFamily: F.sub, fontSize: 10, color: C.accent, letterSpacing: "0.18em", marginBottom: 12 }}>
                ✦ PROSE · Exercise 1 of 3
              </div>
              <p style={{ fontFamily: F.body, fontSize: 15, color: C.white, lineHeight: 1.75, margin: "0 0 10px", fontWeight: 600 }}>
                Rewrite this bland sentence with more sensory detail:
              </p>
              <p style={{ fontFamily: F.body, fontSize: 14, color: C.pink, fontStyle: "italic", margin: "0 0 14px" }}>
                "She walked into the room."
              </p>
              <LaceDivider />
              <div style={{ fontFamily: F.body, fontSize: 14, color: C.whiteDim, fontStyle: "italic", lineHeight: 1.8 }}>
                The floorboards announced her before she reached the threshold, each creak swallowed by the smell of burnt cedar and something older — a house remembering itself…
              </div>
            </Card>
          </div>

          {/* How it works */}
          <div style={{ maxWidth: 700, width: "100%", marginTop: 48 }}>
            <div style={{ textAlign: "center", marginBottom: 30 }}>
              <span style={{ fontFamily: F.title, fontSize: 40, color: C.accentBright, textShadow: `0 0 20px ${C.accent}` }}>
                How it Works
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 16 }}>
              {[
                { n: "I",   title: "Choose a Skill Tree",    desc: "Prose, Story, or Character — each sharpens a different craft." },
                { n: "II",  title: "Write for 10 Minutes",   desc: "3 short exercises. 1–5 sentences each. No pressure, just practice." },
                { n: "III", title: "Receive AI Feedback",    desc: "Instant, specific, encouraging notes on every response." },
              ].map(s => (
                <Card key={s.n} style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: F.title, fontSize: 44, color: C.accent, opacity: 0.35, lineHeight: 1, marginBottom: 6 }}>{s.n}</div>
                  <div style={{ fontFamily: F.sub, fontSize: 12, color: C.accentBright, letterSpacing: "0.06em", marginBottom: 10 }}>{s.title}</div>
                  <p style={{ fontFamily: F.body, fontSize: 13, color: C.whiteDim, lineHeight: 1.75, margin: 0 }}>{s.desc}</p>
                </Card>
              ))}
            </div>
          </div>

          {/* Tree preview */}
          <div style={{ maxWidth: 700, width: "100%", marginTop: 40 }}>
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <span style={{ fontFamily: F.title, fontSize: 40, color: C.accentBright, textShadow: `0 0 20px ${C.accent}` }}>
                Three Skill Trees
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 16 }}>
              {Object.entries(TREE_META).map(([key, t]) => (
                <Card key={key} style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 28, color: t.color, marginBottom: 10 }}>{t.icon}</div>
                  <div style={{ fontFamily: F.sub, fontSize: 14, color: t.color, letterSpacing: "0.06em", marginBottom: 8 }}>{t.label}</div>
                  <p style={{ fontFamily: F.body, fontSize: 13, color: C.whiteDim, lineHeight: 1.7, margin: 0 }}>{t.desc}</p>
                </Card>
              ))}
            </div>
          </div>

          {/* Final CTA */}
          <div style={{ marginTop: 56, textAlign: "center" }}>
            <p style={{ fontFamily: F.body, fontSize: 14, color: C.whiteDim, marginBottom: 20, lineHeight: 1.6 }}>
              Join writers building a daily craft practice.
            </p>
            <Btn onClick={onStart} style={{ fontSize: 15, padding: "15px 48px" }}>
              ✦ Start for Free ✦
            </Btn>
          </div>
        </div>

        <footer style={{
          padding: "22px", textAlign: "center",
          fontFamily: F.sub, fontSize: 10, color: C.whiteDim, opacity: 0.45,
          borderTop: `1px solid ${C.border}`, letterSpacing: "0.14em", position: "relative", zIndex: 1,
        }}>
          ✦ WRITEO · BUILT FOR FICTION LOVERS ✦
        </footer>
      </div>
    </div>
  );
}

// ── Onboarding ────────────────────────────────────────────────
function Onboarding({ state, update }) {
  const steps = [
    {
      q: "What brings you to Writeo?",
      opts: [
        "I want to write better fiction",
        "I love stories and want to craft them",
        "I want to build a daily writing habit",
        "I'm a reader curious about writing",
      ],
    },
    { q: "Choose your first skill tree:", opts: null },
    {
      q: "How much time can you commit each day?",
      opts: [
        "5 minutes — just a taste",
        "10 minutes — the full lesson",
        "15 minutes — I'm dedicated",
      ],
    },
  ];

  const step = state.onboardingStep;

  const choose = (val) => {
    if (step === 1) update({ selectedTree: val });
    if (step < 2) {
      update({ onboardingStep: step + 1 });
    } else {
      update({ screen: "home" });
    }
  };

  return (
    <div style={{
      minHeight: "100vh", background: C.bg, display: "flex",
      flexDirection: "column", alignItems: "center", justifyContent: "center",
      padding: "40px 24px", position: "relative",
    }}>
      <StarField />
      <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 560, display: "flex", flexDirection: "column", alignItems: "center" }}>

        {/* Progress dots */}
        <div style={{ display: "flex", gap: 10, marginBottom: 44 }}>
          {[0, 1, 2].map(i => (
            <div key={i} style={{
              width: i === step ? 32 : 10, height: 10, borderRadius: 999,
              background: i <= step ? C.accent : C.surface,
              border: `1px solid ${i <= step ? C.borderGlow : C.border}`,
              transition: "all 0.3s ease",
              boxShadow: i === step ? `0 0 12px ${C.accent}` : "none",
            }} />
          ))}
        </div>

        <div className="fade-in" style={{ width: "100%", textAlign: "center" }}>
          <h2 style={{
            fontFamily: F.title, fontSize: 44, color: C.accentBright,
            marginBottom: 6, textShadow: `0 0 24px ${C.accent}`,
          }}>
            {steps[step].q}
          </h2>
          <LaceDivider />
        </div>

        {step === 1 ? (
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", marginTop: 20, width: "100%" }}>
            {Object.entries(TREE_META).map(([key, t]) => (
              <div
                key={key}
                onClick={() => choose(key)}
                style={{
                  background: state.selectedTree === key ? C.surfaceHi : C.surface,
                  border: `1.5px solid ${state.selectedTree === key ? t.color : C.border}`,
                  borderRadius: 16, padding: "28px 22px", cursor: "pointer",
                  flex: "1 1 150px", maxWidth: 170, textAlign: "center",
                  transition: "all 0.22s",
                  boxShadow: state.selectedTree === key ? `0 0 24px ${C.glow}` : "none",
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = t.color; e.currentTarget.style.transform = "translateY(-2px)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = state.selectedTree === key ? t.color : C.border; e.currentTarget.style.transform = "none"; }}
              >
                <div style={{ fontSize: 34, color: t.color, marginBottom: 12 }}>{t.icon}</div>
                <div style={{ fontFamily: F.sub, fontSize: 14, color: t.color, letterSpacing: "0.06em", marginBottom: 8 }}>{t.label}</div>
                <div style={{ fontFamily: F.body, fontSize: 12, color: C.whiteDim, lineHeight: 1.65 }}>{t.desc.split(".")[0]}.</div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", marginTop: 20 }}>
            {steps[step].opts.map(opt => (
              <button
                key={opt}
                onClick={() => choose(opt)}
                style={{
                  background: C.surface, border: `1px solid ${C.border}`,
                  borderRadius: 12, padding: "17px 22px", cursor: "pointer",
                  fontFamily: F.body, fontSize: 15, color: C.white,
                  textAlign: "left", transition: "all 0.18s",
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = C.borderGlow; e.currentTarget.style.background = C.surfaceHi; e.currentTarget.style.transform = "translateX(4px)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.surface; e.currentTarget.style.transform = "none"; }}
              >
                {opt}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Home ──────────────────────────────────────────────────────
function Home({ state, update }) {
  const today = new Date().toDateString();
  const doneToday = state.lastCompletedDate === today;
  const tree = state.selectedTree || "prose";
  const t = TREE_META[tree];

  const startLesson = (treeKey = tree) => {
    update({
      screen: "lesson",
      lessonTree: treeKey,
      lessonExerciseIndex: 0,
      lessonAnswers: [],
      lessonFeedbacks: [],
    });
  };

  const handleNav = (id) => {
    if (id === "trees")  update({ screen: "trees" });
    if (id === "lesson") startLesson();
  };

  return (
    <div style={{ minHeight: "100vh", background: C.bg }}>
      <NavBar streak={state.streak} />
      <NavTabs active="home" onNav={handleNav} />

      <div style={{ maxWidth: 640, margin: "0 auto", padding: "32px 20px" }}>
        <div className="fade-in">
          <XPBar xp={state.xp} />
        </div>

        {/* Today's lesson card */}
        <Card glow className="fade-in glow-pulse" style={{ marginTop: 28, textAlign: "center" }}>
          {doneToday ? (
            <>
              <div className="bounce-anim" style={{ fontSize: 56, marginBottom: 14 }}>🌙</div>
              <div style={{ fontFamily: F.title, fontSize: 38, color: C.white, marginBottom: 8 }}>Lesson Complete!</div>
              <p style={{ fontFamily: F.body, fontSize: 14, color: C.whiteDim, lineHeight: 1.85, margin: "0 0 22px" }}>
                The page is yours. Return tomorrow to keep your streak alive.
              </p>
              <LaceDivider />
              <p style={{ fontFamily: F.sub, fontSize: 11, color: C.accent, letterSpacing: "0.12em", margin: "0 0 18px" }}>
                ✦ {state.streak} DAY STREAK · {state.xp} TOTAL XP ✦
              </p>
              <Btn onClick={() => startLesson()} variant="secondary">Practice Again</Btn>
            </>
          ) : (
            <>
              <div style={{ fontFamily: F.sub, fontSize: 10, color: C.accent, letterSpacing: "0.22em", textTransform: "uppercase", marginBottom: 14 }}>
                ✦ Today's Lesson ✦
              </div>
              <div style={{ fontSize: 30, color: t.color, marginBottom: 6 }}>{t.icon}</div>
              <div style={{ fontFamily: F.title, fontSize: 38, color: t.color, marginBottom: 8, textShadow: `0 0 18px ${t.color}44` }}>
                {t.label}
              </div>
              <p style={{ fontFamily: F.body, fontSize: 14, color: C.whiteDim, lineHeight: 1.8, margin: "0 0 8px" }}>
                {t.desc}
              </p>
              <LaceDivider />
              <p style={{ fontFamily: F.body, fontSize: 13, color: C.whiteDim, margin: "0 0 26px" }}>
                3 exercises · ~10 minutes · AI feedback on every response
              </p>
              <Btn onClick={() => startLesson()}>✦ Begin Lesson ✦</Btn>
            </>
          )}
        </Card>

        {/* Stats row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginTop: 20 }}>
          {[
            { label: "Streak",   value: `🔥 ${state.streak}`, sub: "days" },
            { label: "Total XP", value: state.xp,             sub: "points" },
            { label: "Level",    value: `✦ ${Math.floor(state.xp / XP_PER_LEVEL) + 1}`, sub: "writer" },
          ].map(s => (
            <Card key={s.label} style={{ textAlign: "center", padding: "16px 12px" }}>
              <div style={{ fontFamily: F.sub, fontSize: 20, color: C.accentBright, marginBottom: 2 }}>{s.value}</div>
              <div style={{ fontFamily: F.body, fontSize: 11, color: C.whiteDim }}>{s.label}</div>
              <div style={{ fontFamily: F.body, fontSize: 10, color: C.whiteDim, opacity: 0.6 }}>{s.sub}</div>
            </Card>
          ))}
        </div>

        {/* Skill tree list */}
        <div style={{ marginTop: 28 }}>
          <div style={{ fontFamily: F.sub, fontSize: 11, color: C.whiteDim, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 14 }}>
            ✦ Your Skill Trees
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {Object.entries(TREE_META).map(([key, tm]) => {
              const prog   = state.treeProgress[key] || 0;
              const active = state.selectedTree === key;
              return (
                <div
                  key={key}
                  onClick={() => update({ selectedTree: key })}
                  style={{
                    background: active ? C.surfaceHi : C.surface,
                    border: `1.5px solid ${active ? tm.color : C.border}`,
                    borderRadius: 12, padding: "16px 20px", cursor: "pointer",
                    display: "flex", alignItems: "center", gap: 14,
                    transition: "all 0.22s",
                    boxShadow: active ? `0 0 16px ${C.glow}` : "none",
                  }}
                  onMouseEnter={e => { if (!active) e.currentTarget.style.borderColor = tm.color; }}
                  onMouseLeave={e => { if (!active) e.currentTarget.style.borderColor = C.border; }}
                >
                  <span style={{ fontSize: 22, color: tm.color, flexShrink: 0 }}>{tm.icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: F.sub, fontSize: 13, color: tm.color, letterSpacing: "0.05em", marginBottom: 6 }}>{tm.label}</div>
                    <div style={{ height: 4, background: C.bg, borderRadius: 999, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${prog}%`, background: tm.color, borderRadius: 999, transition: "width 0.6s", boxShadow: `0 0 6px ${tm.color}` }} />
                    </div>
                  </div>
                  <span style={{ fontFamily: F.body, fontSize: 11, color: C.whiteDim, flexShrink: 0 }}>{prog}%</span>
                  {active && <span style={{ fontFamily: F.sub, fontSize: 9, color: C.gold, letterSpacing: "0.1em", flexShrink: 0 }}>ACTIVE</span>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Lesson ────────────────────────────────────────────────────
function Lesson({ state, update }) {
  const [answer,   setAnswer]   = useState("");
  const [loading,  setLoading]  = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [error,    setError]    = useState(null);

  const tree      = state.lessonTree || "prose";
  const idx       = state.lessonExerciseIndex;
  const exercises = EXERCISES[tree];
  const ex        = exercises[idx];
  const isLast    = idx === exercises.length - 1;
  const t         = TREE_META[tree];

  const submit = async () => {
    if (!answer.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const fb = await getAIFeedback(tree, ex.prompt + (ex.seed ? " " + ex.seed : ""), answer);
      if (!fb || typeof fb !== "object") throw new Error("Bad response");
      setFeedback(fb);
    } catch {
      setError("Couldn't reach the AI — please try again.");
    }
    setLoading(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && e.metaKey) submit();
  };

  const next = () => {
    const newAnswers   = [...state.lessonAnswers, answer];
    const newFeedbacks = [...state.lessonFeedbacks, feedback];

    if (isLast) {
      const today     = new Date().toDateString();
      const yesterday = new Date(Date.now() - 86400000).toDateString();
      const newStreak = state.lastCompletedDate === yesterday
        ? state.streak + 1
        : (state.lastCompletedDate === today ? state.streak : 1);
      const treeProgress = {
        ...state.treeProgress,
        [tree]: Math.min(100, (state.treeProgress[tree] || 0) + 20),
      };
      update({
        screen: "complete",
        lessonAnswers: newAnswers,
        lessonFeedbacks: newFeedbacks,
        xp: state.xp + XP_PER_EXERCISE * 3,
        streak: newStreak,
        lastCompletedDate: today,
        treeProgress,
      });
    } else {
      update({
        lessonExerciseIndex: idx + 1,
        lessonAnswers: newAnswers,
        lessonFeedbacks: newFeedbacks,
      });
      setAnswer("");
      setFeedback(null);
      setError(null);
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <div style={{
        background: C.bgMid, borderBottom: `1px solid ${C.border}`,
        padding: "14px 24px", display: "flex", alignItems: "center", gap: 16,
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <Btn onClick={() => update({ screen: "home" })} variant="ghost" style={{ padding: "6px 14px", fontSize: 12 }}>
          ← Back
        </Btn>
        <div style={{ flex: 1, display: "flex", gap: 6, alignItems: "center" }}>
          {exercises.map((_, i) => (
            <div key={i} style={{
              flex: 1, height: 6, borderRadius: 999,
              background: i < idx ? t.color : i === idx
                ? `linear-gradient(90deg, ${t.color}, ${C.accentBright})`
                : C.surface,
              transition: "all 0.35s",
              boxShadow: i === idx ? `0 0 10px ${t.color}88` : "none",
            }} />
          ))}
        </div>
        <span style={{ fontFamily: F.body, fontSize: 12, color: C.whiteDim, flexShrink: 0 }}>
          {idx + 1} / {exercises.length}
        </span>
      </div>

      <div style={{ flex: 1, maxWidth: 640, margin: "0 auto", width: "100%", padding: "32px 20px", display: "flex", flexDirection: "column" }}>

        {/* Tree label */}
        <div style={{ marginBottom: 20 }}>
          <span style={{
            background: C.surface, border: `1px solid ${t.color}`,
            color: t.color, borderRadius: 999,
            padding: "5px 16px", fontSize: 11,
            fontFamily: F.sub, letterSpacing: "0.1em", textTransform: "uppercase",
          }}>
            {t.icon} {t.label}
          </span>
        </div>

        {/* Prompt card */}
        <Card glow className="fade-in" style={{ marginBottom: 20 }}>
          <h2 style={{
            fontFamily: F.body, fontSize: 17, color: C.white,
            lineHeight: 1.65, margin: "0 0 10px", fontWeight: 600,
          }}>
            {ex.prompt}
          </h2>
          {ex.seed && (
            <p style={{ fontFamily: F.body, fontSize: 15, color: C.pink, fontStyle: "italic", margin: "0 0 12px" }}>
              {ex.seed}
            </p>
          )}
          <LaceDivider />
          <p style={{ fontFamily: F.body, fontSize: 13, color: C.whiteDim, margin: 0, lineHeight: 1.75 }}>
            ✦ {ex.hint}
          </p>
        </Card>

        {/* Textarea */}
        <textarea
          value={answer}
          onChange={e => setAnswer(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="The page is yours…"
          disabled={!!feedback}
          style={{
            width: "100%", minHeight: 160,
            background: feedback ? C.bgMid : C.surface,
            border: `2px solid ${feedback ? C.border : answer.length > 0 ? C.borderGlow : C.border}`,
            borderRadius: 12, padding: "16px 18px",
            fontFamily: F.body, fontSize: 15, color: C.white,
            resize: "vertical", outline: "none", lineHeight: 1.85,
            transition: "border-color 0.2s, box-shadow 0.2s",
            boxSizing: "border-box",
            boxShadow: answer.length > 0 && !feedback ? `0 0 20px ${C.glow}` : "none",
          }}
          onFocus={e => { if (!feedback) { e.target.style.borderColor = C.borderGlow; e.target.style.boxShadow = `0 0 22px ${C.glow}`; } }}
          onBlur={e => { if (!feedback && !answer) { e.target.style.borderColor = C.border; e.target.style.boxShadow = "none"; } }}
        />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
          <span style={{ fontFamily: F.body, fontSize: 12, color: C.whiteDim }}>
            {answer.length} characters {!feedback && "· ⌘+Enter to submit"}
          </span>
          {!feedback && (
            <Btn onClick={submit} disabled={!answer.trim() || loading} style={{ minWidth: 150 }}>
              {loading ? "✦ Reading…" : "Submit ✦"}
            </Btn>
          )}
        </div>

        {error && (
          <div style={{ marginTop: 14, padding: "12px 16px", background: "#2a1020", border: `1px solid #7f2040`, borderRadius: 10, fontFamily: F.body, fontSize: 13, color: "#ff9eb5" }}>
            ⚠ {error}
            <button onClick={submit} style={{ marginLeft: 12, background: "none", border: "none", color: C.accentBright, cursor: "pointer", fontFamily: F.body, fontSize: 13, textDecoration: "underline" }}>
              Try again
            </button>
          </div>
        )}

        {/* Feedback */}
        {feedback && (
          <Card glow className="slide-up" style={{ marginTop: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
              <span style={{ fontSize: 38 }}>{feedback.emoji}</span>
              <div>
                <div style={{ fontFamily: F.sub, fontSize: 15, color: C.white, letterSpacing: "0.04em" }}>
                  {feedback.headline}
                </div>
                <div style={{ display: "flex", gap: 3, marginTop: 5 }}>
                  {[1, 2, 3, 4, 5].map(i => (
                    <span key={i} style={{ fontSize: 14, color: C.gold, opacity: i <= (feedback.score || 4) ? 1 : 0.2 }}>★</span>
                  ))}
                </div>
              </div>
            </div>
            <p style={{ fontFamily: F.body, fontSize: 14, color: C.whiteDim, lineHeight: 1.85, margin: "0 0 22px" }}>
              {feedback.note}
            </p>
            <Btn onClick={next} fullWidth>
              {isLast ? "Complete Lesson ✦" : "Next Exercise →"}
            </Btn>
          </Card>
        )}
      </div>
    </div>
  );
}

// ── Complete ──────────────────────────────────────────────────
function Complete({ state, update }) {
  const xpEarned = XP_PER_EXERCISE * 3;
  const level    = Math.floor(state.xp / XP_PER_LEVEL) + 1;

  return (
    <div style={{
      minHeight: "100vh", background: C.bg, display: "flex",
      flexDirection: "column", alignItems: "center",
      justifyContent: "center", padding: "40px 24px", textAlign: "center",
      position: "relative",
    }}>
      <StarField />
      <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 520 }}>

        <div className="bounce-anim" style={{ fontSize: 68, marginBottom: 14 }}>🌙</div>

        <div style={{ fontFamily: F.title, fontSize: 54, color: C.accentBright, marginBottom: 6, textShadow: `0 0 32px ${C.accent}` }}>
          Lesson Complete!
        </div>
        <LaceDivider />

        <div style={{ display: "flex", gap: 20, justifyContent: "center", margin: "16px 0 28px" }}>
          <div>
            <span style={{ fontFamily: F.sub, fontSize: 13, color: C.gold, letterSpacing: "0.06em" }}>🔥 {state.streak}</span>
            <div style={{ fontFamily: F.body, fontSize: 11, color: C.whiteDim, marginTop: 2 }}>day streak</div>
          </div>
          <div style={{ width: 1, background: C.border }} />
          <div>
            <span style={{ fontFamily: F.sub, fontSize: 13, color: C.accentBright }}>+{xpEarned} XP</span>
            <div style={{ fontFamily: F.body, fontSize: 11, color: C.whiteDim, marginTop: 2 }}>earned</div>
          </div>
          <div style={{ width: 1, background: C.border }} />
          <div>
            <span style={{ fontFamily: F.sub, fontSize: 13, color: C.accentBright }}>Level {level}</span>
            <div style={{ fontFamily: F.body, fontSize: 11, color: C.whiteDim, marginTop: 2 }}>writer</div>
          </div>
        </div>

        <div style={{ marginBottom: 28 }}>
          <XPBar xp={state.xp} />
        </div>

        {/* Feedback recap */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 32, textAlign: "left" }}>
          {state.lessonFeedbacks.map((fb, i) => fb && (
            <Card key={i}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 22 }}>{fb.emoji}</span>
                <span style={{ fontFamily: F.sub, fontSize: 13, color: C.accentBright, letterSpacing: "0.04em" }}>
                  {fb.headline}
                </span>
                <div style={{ marginLeft: "auto", display: "flex", gap: 2 }}>
                  {[1, 2, 3, 4, 5].map(i => (
                    <span key={i} style={{ fontSize: 11, color: C.gold, opacity: i <= (fb.score || 4) ? 1 : 0.2 }}>★</span>
                  ))}
                </div>
              </div>
              <p style={{ fontFamily: F.body, fontSize: 13, color: C.whiteDim, margin: 0, lineHeight: 1.75 }}>
                {fb.note}
              </p>
            </Card>
          ))}
        </div>

        <p style={{ fontFamily: F.title, fontSize: 30, color: C.whiteDim, fontStyle: "italic", margin: "0 0 28px", opacity: 0.75 }}>
          "See you tomorrow, writer."
        </p>
        <Btn onClick={() => update({ screen: "home" })}>✦ Return Home ✦</Btn>
      </div>
    </div>
  );
}

// ── Skill Trees page ──────────────────────────────────────────
function Trees({ state, update }) {
  const startLesson = (treeKey) => {
    update({
      screen: "lesson",
      selectedTree: treeKey,
      lessonTree: treeKey,
      lessonExerciseIndex: 0,
      lessonAnswers: [],
      lessonFeedbacks: [],
    });
  };

  const handleNav = (id) => {
    if (id === "home")   update({ screen: "home" });
    if (id === "lesson") startLesson(state.selectedTree || "prose");
  };

  return (
    <div style={{ minHeight: "100vh", background: C.bg }}>
      <NavBar streak={state.streak} />
      <NavTabs active="trees" onNav={handleNav} />

      <div style={{ maxWidth: 640, margin: "0 auto", padding: "32px 20px" }}>
        <div style={{ textAlign: "center", marginBottom: 8 }}>
          <span style={{ fontFamily: F.title, fontSize: 44, color: C.accentBright, textShadow: `0 0 22px ${C.accent}` }}>
            Skill Trees
          </span>
        </div>
        <LaceDivider />
        <p style={{ fontFamily: F.body, fontSize: 14, color: C.whiteDim, textAlign: "center", lineHeight: 1.8, marginBottom: 28 }}>
          Each tree trains a different dimension of fiction craft. Select one as your active focus.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {Object.entries(TREE_META).map(([key, t]) => {
            const prog   = state.treeProgress[key] || 0;
            const active = state.selectedTree === key;
            return (
              <Card key={key} glow={active} style={{ border: `1.5px solid ${active ? t.color : C.border}`, transition: "all 0.22s" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 18 }}>
                  <span style={{ fontSize: 38, color: t.color, lineHeight: 1, flexShrink: 0 }}>{t.icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap", gap: 6 }}>
                      <span style={{ fontFamily: F.sub, fontSize: 17, color: t.color, letterSpacing: "0.06em" }}>{t.label}</span>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <span style={{ fontFamily: F.body, fontSize: 12, color: C.whiteDim }}>{prog}% complete</span>
                        {active && <span style={{ fontFamily: F.sub, fontSize: 9, color: C.gold, letterSpacing: "0.1em", background: C.bg, padding: "2px 8px", borderRadius: 999, border: `1px solid ${C.gold}` }}>ACTIVE</span>}
                      </div>
                    </div>
                    <p style={{ fontFamily: F.body, fontSize: 13, color: C.whiteDim, margin: "0 0 6px", lineHeight: 1.7 }}>{t.desc}</p>
                    <p style={{ fontFamily: F.body, fontSize: 13, color: C.whiteDim, margin: "0 0 14px", lineHeight: 1.75, opacity: 0.8 }}>{t.long}</p>
                    <div style={{ height: 5, background: C.bg, borderRadius: 999, overflow: "hidden", marginBottom: 16 }}>
                      <div style={{ height: "100%", width: `${prog}%`, background: t.color, borderRadius: 999, boxShadow: `0 0 8px ${t.color}`, transition: "width 0.6s" }} />
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      {!active && (
                        <Btn onClick={() => update({ selectedTree: key })} variant="secondary" style={{ fontSize: 12 }}>
                          Set as Active
                        </Btn>
                      )}
                      <Btn onClick={() => startLesson(key)} style={{ fontSize: 12 }}>
                        {active ? "✦ Practice Now" : "Practice This Tree"}
                      </Btn>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── App Root ──────────────────────────────────────────────────
export default function App() {
  const [state, update] = useWriteo();

  useEffect(() => {
    // Load Google Fonts
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=Great+Vibes&family=Cinzel:wght@400;600;700&display=swap";
    link.rel  = "stylesheet";
    document.head.appendChild(link);
    document.body.style.margin     = "0";
    document.body.style.background = C.bg;
    document.title = "Writeo — Fiction Writing Practice";
  }, []);

  const { screen } = state;
  if (screen === "landing")    return <Landing  onStart={() => update({ screen: "onboarding", onboardingStep: 0 })} />;
  if (screen === "onboarding") return <Onboarding state={state} update={update} />;
  if (screen === "home")       return <Home      state={state} update={update} />;
  if (screen === "lesson")     return <Lesson    state={state} update={update} />;
  if (screen === "complete")   return <Complete  state={state} update={update} />;
  if (screen === "trees")      return <Trees     state={state} update={update} />;
  return null;
}

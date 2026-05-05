import React, { useState, useRef, useEffect } from "react";

// ───────────────────────────────────────────────────────────
// 卒乳・卒哺乳瓶 (App.jsx) - δ方式 v1.0  子育てNote 200本シリーズ #047
// API呼び出しゼロ。プロンプトを生成→ユーザーが自分のAIで実行
// ───────────────────────────────────────────────────────────

window._tapOn = typeof window._tapOn !== "undefined" ? window._tapOn : true;
window._speaking = false;

function T(type = "tap") {
  if (!window._tapOn) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    if (type === "tap") {
      o.frequency.setValueAtTime(880, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.06);
      g.gain.setValueAtTime(0.10, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      o.start(); o.stop(ctx.currentTime + 0.08);
    } else if (type === "success") {
      [523, 659, 784].forEach((f, i) => {
        const o2 = ctx.createOscillator(), g2 = ctx.createGain();
        o2.connect(g2); g2.connect(ctx.destination);
        o2.frequency.value = f;
        g2.gain.setValueAtTime(0.09, ctx.currentTime + i * 0.1);
        g2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.2);
        o2.start(ctx.currentTime + i * 0.1); o2.stop(ctx.currentTime + i * 0.1 + 0.25);
      });
    } else if (type === "send") {
      o.frequency.setValueAtTime(660, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.06);
      g.gain.setValueAtTime(0.09, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
      o.start(); o.stop(ctx.currentTime + 0.1);
    }
  } catch (e) {}
}
function doSpeak(text) {
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP"; u.rate = 0.95;
    u.onend = () => { window._speaking = false; };
    const v = window.speechSynthesis.getVoices().find(v => v.lang.includes("ja"));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
    window._speaking = true;
  } catch (e) {}
}
function doStopSpeak() { try { window.speechSynthesis.cancel(); window._speaking = false; } catch (e) {} }

const C = {"bg": "#fdf6ef", "surface": "#ffffff", "surface2": "#fbeedd", "surface3": "#f4dfc6", "border": "#e6c89a", "borderActive": "#c87a3a", "accent": "#c87a3a", "accentLight": "#fce4cc", "accentDim": "#8a4a14", "accentBg": "rgba(200,122,58,0.10)", "text": "#3a2814", "textSub": "#5a4030", "textMuted": "#8a7060", "green": "#3a6a4a", "greenLight": "#dceedd", "blue": "#3a5a7a", "blueLight": "#dce6ee"};

const QUESTIONS = [
  {
    "id": "q1",
    "title": "今の状況",
    "q": "今、「卒乳・卒哺乳瓶の設計」について、あなたとお子さん（あるいは家族）はどんな状況ですか？感じている戸惑い・モヤモヤを具体的に教えてください。",
    "placeholder": "例：卒乳・卒哺乳瓶でうまくいかない感じがある…"
  },
  {
    "id": "q2",
    "title": "これまでの経験",
    "q": "「卒乳・卒哺乳瓶の設計」に関して、これまでに試したこと・印象に残っていることは何ですか？うまくいった瞬間と、うまくいかなかった瞬間、両方教えてください。",
    "placeholder": "例：以前〇〇を試したら〇〇になった…"
  },
  {
    "id": "q3",
    "title": "理想の姿",
    "q": "「卒乳・卒哺乳瓶の設計」について、理想の姿はどんなイメージですか？あなた・お子さん・家族が、半年後や1年後どんな関わり方になっていたら嬉しいですか？",
    "placeholder": "例：半年後には親子で〇〇できるようになっていたい…"
  },
  {
    "id": "q4",
    "title": "ひっかかっていること",
    "q": "理想に近づくために、今ひっかかっているもの・止めているものは何ですか？外的なもの（時間・人手・環境）と、内的なもの（不安・思い込み）の両方を挙げてください。",
    "placeholder": "例：時間が足りない、つい怒ってしまう、自分の子ども時代と比べてしまう…"
  },
  {
    "id": "q5",
    "title": "今日できる一歩",
    "q": "「卒乳・卒哺乳瓶の設計」について、今夜・明日・今週中にできそうな「とても小さな一歩」は何ですか？1つだけで大丈夫です。",
    "placeholder": "例：今夜は〇〇と声をかけてみる、明日は〇〇を10分やってみる…"
  }
];

const HISTORY_KEY = "app047_history_v1";
const loadHistory = () => { try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch { return []; } };
const saveHistory = (h) => { try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h.slice(-30))); } catch {} };

// ───────────────────────────────────────────────────────────
// δ方式: プロンプトビルダー (API呼び出しゼロ)
// ───────────────────────────────────────────────────────────

const buildAnalysisPrompt = (userName, answers, mode = "deep") => {
  const userBlock = `${userName ? `【お名前】${userName}\n\n` : ""}${QUESTIONS.map(q => `【${q.title}】\n${answers[q.id] || "（未回答）"}`).join("\n\n")}`;

  const modeInstructions = {
    deep: `1200〜1500字で、優しく丁寧に、深く分析してください。途中で終わらないこと。`,
    simple: `400〜600字で要点だけ簡潔に。読みやすさ最優先。`,
    poetic: `800〜1000字で詩的・物語的に表現してください。やわらかい比喩を使い、心に届く言葉で。`
  };

  return `あなたは「子育ての対話の専門家（卒乳・卒哺乳瓶の設計）」です。下記のユーザー回答を踏まえ、子育てを楽しみながら整える支援的な分析を行ってください。

### 【今の状況の整理】
親と子・家族の今をていねいに言語化してください。否定・断定はせず、見えていないパターンを描き出してください。

### 【根っこにあるかもしれないこと】
表に見える困りごとの奥にありそうな、本当のテーマを2〜3つ仮説として挙げてください。「決めつけ」ではなく「仮説」として。

### 【今日からの小さな関わり方】
今日・今週からできそうな具体的な関わり方を3つ提案してください。完璧主義にならず、ハードルの低いものから。

### 【今夜だけの一歩】
今夜のうちにできる、本当に小さな一歩を1つだけ提示してください。

【大切な前提】
※ 医療的な判断（病気・発達・心身の症状）は、必ずかかりつけの医師や専門家にご相談ください。本アプリは対話の整理を支援するもので、診断や医療助言ではありません。

${modeInstructions[mode]}

──────────────────────────
${userBlock}
──────────────────────────`;
};

const buildPerspectivePrompt = (userName, analysisText) => {
  return `あなたは「他者視点リフレクションの専門家（子育て版）」です。次の人物分析を踏まえ、複数の視点から見たときに何が見えるかを描写してください。

### 👶 子どもの視点
${userName ? userName + "さんの" : "あなたの"}お子さんから見たとき、今の関わりはどんな風に映っているでしょうか。安心・嬉しい瞬間と、ちょっと寂しい瞬間の両方を、子ども目線の言葉で描いてください。2〜3段落。

### 💑 パートナー（または近くで支える人）の視点
パートナーや、近くで子育てを見ている人から見たとき、あなたの頑張りはどう見えていますか。気づきにくい強みと、抱え込んでいる重さを描いてください。2〜3段落。

### 🌱 10年後のあなたの視点
10年後、振り返って今の自分に語りかける視点で書いてください。「あの頃のあなたは…」「今から見れば…」「変わったこと・変わらなかったこと」。2〜3段落。

各視点は語りかける形で。優しく、温かく、ときに鋭く。合計900〜1200字。途中で終わらないこと。

──────────────────────────
【元の分析】
${(analysisText || "").slice(0, 1200)}
──────────────────────────`;
};

const buildDeepDivePrompt = (userName, analysisText, theme) => {
  return `あなたは「卒乳・卒哺乳瓶の設計を深掘りするコーチ」です。以下の人物分析を踏まえ、特定のテーマについて深掘りしてください。

### 深掘りテーマ
${theme}

### 出力フォーマット
1. このテーマと、その人の子育てスタイルとの繋がり（3〜4文）
2. 具体的な関わり方を3パターン（家族構成や状況によって調整できる形で）
3. 注意したい落とし穴を1つ
4. 今日から始められる小さな実験を1つ

合計600〜800字で。※ 医療的な判断（病気・発達・心身の症状）は、必ずかかりつけの医師や専門家にご相談ください。本アプリは対話の整理を支援するもので、診断や医療助言ではありません。

──────────────────────────
${userName ? "【お名前】" + userName + "\n\n" : ""}【元の分析】
${(analysisText || "").slice(0, 1000)}
──────────────────────────`;
};

const buildHistorySummaryPrompt = (history) => {
  const recent = history.slice(0, 5);
  return `あなたは継続的に親子関係を見守るコーチです。同じ人の過去${recent.length}回分のセッション履歴を踏まえ、変化・成長・繰り返されているパターン・今後の課題を200〜300字でサマリしてください。
時系列を意識して書いてください。

──────────────────────────
${recent.map((h, i) => `【${i + 1}回目 ${h.date}】\n${(h.analysis || h.preview || "").slice(0, 400)}`).join("\n\n---\n\n")}
──────────────────────────`;
};

// ───────────────────────────────────────────────────────────
// UI Components
// ───────────────────────────────────────────────────────────

const PromptCard = ({ title, prompt, onCopied }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    T("send");
    try { await navigator.clipboard.writeText(prompt); }
    catch {
      const el = document.createElement("textarea");
      el.value = prompt;
      el.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(el); el.select();
      document.execCommand("copy"); document.body.removeChild(el);
    }
    setCopied(true); T("success");
    if (onCopied) onCopied();
    setTimeout(() => setCopied(false), 2500);
  };
  return (
    <div style={{ background: C.surface, border: `1.5px solid ${C.borderActive}`, borderRadius: 14, padding: 16, marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: C.accent }}>{title}</div>
        <button onClick={copy} style={{ padding: "7px 14px", background: copied ? C.greenLight : C.accent, border: `1px solid ${copied ? C.green : C.accent}`, borderRadius: 8, color: copied ? C.green : "#fff", fontSize: 11, fontWeight: 700 }}>
          {copied ? "✅ コピー済" : "📋 コピー"}
        </button>
      </div>
      <div style={{ background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 10, padding: 12, fontSize: 11.5, lineHeight: 1.85, color: C.text, whiteSpace: "pre-wrap", maxHeight: 280, overflowY: "auto" }}>
        {prompt}
      </div>
      <div style={{ fontSize: 10.5, color: C.textMuted, marginTop: 8, lineHeight: 1.6 }}>
        ☝️ コピーして ChatGPT / Claude / Gemini に貼り付けてください。AIから返ってきた結果は下のボックスに貼り付けると履歴に保存されます。
      </div>
    </div>
  );
};

const ResultPasteBox = ({ value, onChange, onSave, saved }) => (
  <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 14, marginBottom: 14 }}>
    <div style={{ fontSize: 11, fontWeight: 700, color: C.textSub, marginBottom: 8 }}>📥 AIから返ってきた結果を貼り付け</div>
    <textarea
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder="ここにAIの回答をコピー&ペーストしてください..."
      rows={5}
      style={{ width: "100%", background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 12, resize: "vertical", lineHeight: 1.7, fontFamily: "sans-serif", marginBottom: 8 }}
    />
    <button
      onClick={onSave}
      disabled={!value.trim()}
      style={{ width: "100%", padding: "10px 0", background: !value.trim() ? C.surface3 : saved ? C.greenLight : `linear-gradient(135deg,${C.accent},${C.accentDim})`, border: `1px solid ${saved ? C.green : "transparent"}`, borderRadius: 10, color: !value.trim() ? C.textMuted : saved ? C.green : "#fff", fontSize: 12, fontWeight: 700 }}
    >
      {saved ? "✅ 履歴に保存しました" : "💾 履歴に保存"}
    </button>
  </div>
);

// ───────────────────────────────────────────────────────────

export default function App() {
  useEffect(() => {
    document.body.style.background = C.bg;
    document.documentElement.style.background = C.bg;
  }, []);

  const [tapOn, setTapOn] = useState(true);
  const tapOnRef = useRef(true);
  const toggleTap = () => { const next = !tapOnRef.current; tapOnRef.current = next; setTapOn(next); window._tapOn = next; };

  const [isSpeaking, setIsSpeaking] = useState(false);
  const toggleSpeak = (text) => {
    if (window._speaking) { doStopSpeak(); setIsSpeaking(false); }
    else if (text) { doSpeak(text); setIsSpeaking(true); }
  };

  const [screen, setScreen] = useState("home");
  const [userName, setUserName] = useState("");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [currentAnswer, setCurrentAnswer] = useState("");

  const [mode, setMode] = useState("deep");
  const [analysisPrompt, setAnalysisPrompt] = useState("");
  const [analysisText, setAnalysisText] = useState("");
  const [analysisSaved, setAnalysisSaved] = useState(false);

  const [perspPrompt, setPerspPrompt] = useState("");
  const [deepTheme, setDeepTheme] = useState("");
  const [deepPrompt, setDeepPrompt] = useState("");

  const [history, setHistory] = useState(loadHistory());
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [summaryPrompt, setSummaryPrompt] = useState("");

  const currentQ = QUESTIONS[step];

  const submitAnswer = () => {
    T("tap");
    if (!currentAnswer.trim()) return;
    const newAnswers = { ...answers, [currentQ.id]: currentAnswer };
    setAnswers(newAnswers);
    setCurrentAnswer("");
    if (step < QUESTIONS.length - 1) setStep(s => s + 1);
    else { generatePromptAndShow(newAnswers); }
  };

  const generatePromptAndShow = (finalAnswers) => {
    const p = buildAnalysisPrompt(userName, finalAnswers, mode);
    setAnalysisPrompt(p);
    setScreen("result");
    T("success");
  };

  const regeneratePromptWithMode = (newMode) => {
    setMode(newMode);
    setAnalysisPrompt(buildAnalysisPrompt(userName, answers, newMode));
    T("tap");
  };

  const saveAnalysisToHistory = () => {
    if (!analysisText.trim()) return;
    const rec = {
      date: new Date().toLocaleDateString("ja-JP"),
      time: new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" }),
      userName: userName || "匿名",
      preview: analysisText.slice(0, 60),
      analysis: analysisText,
      answers,
      mode,
    };
    const newH = [rec, ...history].slice(0, 30);
    setHistory(newH); saveHistory(newH);
    setAnalysisSaved(true); T("success");
    setTimeout(() => setAnalysisSaved(false), 2500);
  };

  const generatePerspective = () => {
    T("tap");
    if (!analysisText.trim()) {
      alert("先に上のテキストエリアにAIの分析結果を貼り付けてください");
      return;
    }
    setPerspPrompt(buildPerspectivePrompt(userName, analysisText));
  };

  const generateDeepDive = () => {
    T("tap");
    if (!analysisText.trim()) {
      alert("先に上のテキストエリアにAIの分析結果を貼り付けてください");
      return;
    }
    if (!deepTheme.trim()) {
      alert("深掘りしたいテーマを入力してください");
      return;
    }
    setDeepPrompt(buildDeepDivePrompt(userName, analysisText, deepTheme));
  };

  const generateHistorySummary = () => {
    T("tap");
    setSummaryPrompt(buildHistorySummaryPrompt(history));
  };

  const resetAll = () => {
    setScreen("home"); setStep(0); setAnswers({}); setCurrentAnswer("");
    setAnalysisPrompt(""); setAnalysisText(""); setAnalysisSaved(false);
    setPerspPrompt(""); setDeepTheme(""); setDeepPrompt("");
    setSummaryPrompt(""); setSelectedHistory(null);
  };

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "sans-serif", maxWidth: 520, margin: "0 auto", display: "flex", flexDirection: "column" }}>
      <style>{`*{box-sizing:border-box;margin:0;padding:0}body,html{background:${C.bg}!important}@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:${C.border}}textarea:focus,input:focus{outline:none}button{font-family:inherit;cursor:pointer}`}</style>

      {/* ヘッダー */}
      <div style={{ padding: "14px 18px 0", borderBottom: `1px solid ${C.border}`, background: C.surface, flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: "50%", background: `linear-gradient(135deg,${C.accent},${C.accentDim})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19 }}>🌀</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.accent }}>卒乳・卒哺乳瓶</div>
            <div style={{ fontSize: 10, color: C.textMuted }}>終わりのデザイン</div>
          </div>
          <button onClick={toggleTap} style={{ padding: "4px 8px", background: tapOn ? C.accentBg : C.surface2, border: `1px solid ${tapOn ? C.borderActive : C.border}`, borderRadius: 7, fontSize: 10, color: tapOn ? C.accent : C.textMuted, fontWeight: 600 }}>{tapOn ? "🔔音ON" : "🔕音OFF"}</button>
          <button onClick={() => toggleSpeak(analysisText)} style={{ padding: "4px 7px", background: isSpeaking ? C.accentBg : C.surface2, border: `1px solid ${isSpeaking ? C.borderActive : C.border}`, borderRadius: 7, fontSize: 10, color: isSpeaking ? C.accent : C.textSub, fontWeight: 600 }}>{isSpeaking ? "⏹停止" : "🔈読上"}</button>
          <button onClick={() => { setSelectedHistory(null); setScreen(screen === "history" ? "home" : "history"); }} style={{ padding: "5px 10px", background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 10, color: C.textSub }}>📊 履歴</button>
        </div>
        {screen === "questions" && <div style={{ display: "flex", gap: 4, paddingBottom: 12 }}>{QUESTIONS.map((_, i) => <div key={i} style={{ flex: 1, height: 2, borderRadius: 1, background: step > i ? C.accent : step === i ? C.accentDim : C.border }} />)}</div>}
        {screen !== "questions" && <div style={{ height: 12 }} />}
      </div>

      {/* ホーム */}
      {screen === "home" && (
        <div style={{ flex: 1, overflowY: "auto", padding: "28px 18px 40px" }}>
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <div style={{ fontSize: 48, marginBottom: 14 }}>🌀</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: C.accent, marginBottom: 12, lineHeight: 1.5 }}>卒乳・卒哺乳瓶</div>
            <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.9 }}>終わりのデザイン</div>
          </div>
          <div style={{ background: C.accentBg, border: `1px solid ${C.borderActive}`, borderRadius: 12, padding: 14, marginBottom: 20, fontSize: 11.5, color: C.accent, lineHeight: 1.7 }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>🎁 完全無料・コストゼロ・永久動作</div>
            このアプリは「対話の整理プロンプト」を生成します。それを ChatGPT / Claude / Gemini にコピーして使えば、料金もAPI契約も不要。あなたが普段使うAIが、あなたと一緒に整理してくれます。
          </div>
          <div style={{ background: C.surface, border: `1px dashed ${C.border}`, borderRadius: 12, padding: 12, marginBottom: 16, fontSize: 10.5, color: C.textMuted, lineHeight: 1.7 }}>
            ⚠️ ※ 医療的な判断（病気・発達・心身の症状）は、必ずかかりつけの医師や専門家にご相談ください。本アプリは対話の整理を支援するもので、診断や医療助言ではありません。
          </div>
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18, marginBottom: 20 }}>
            {QUESTIONS.map((q, i) => (
              <div key={i} style={{ display: "flex", gap: 12, marginBottom: i < QUESTIONS.length - 1 ? 12 : 0 }}>
                <div style={{ fontSize: 10, color: C.accentDim, fontWeight: 700, width: 18, flexShrink: 0, marginTop: 2 }}>{String(i + 1).padStart(2, "0")}</div>
                <div style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>{q.title}</div>
              </div>
            ))}
            <div style={{ fontSize: 11, color: C.textMuted, paddingTop: 10, borderTop: `1px solid ${C.border}`, marginTop: 10 }}>所要時間：約10〜15分 ／ 正解はありません</div>
          </div>
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 12, color: C.textSub, marginBottom: 6 }}>お名前（任意）</div>
            <input value={userName} onChange={e => setUserName(e.target.value)} placeholder="例：あおい" style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border}`, borderRadius: 10, color: C.text, padding: "10px 14px", fontSize: 14 }} />
          </div>
          <button onClick={() => { T("tap"); setScreen("questions"); }} style={{ width: "100%", padding: "14px 0", background: `linear-gradient(135deg,${C.accent},${C.accentDim})`, border: "none", borderRadius: 14, color: "#fff", fontSize: 14, fontWeight: 700 }}>始める →</button>
          {history.length > 0 && <button onClick={() => setScreen("history")} style={{ width: "100%", padding: "10px 0", marginTop: 10, background: "transparent", border: `1px solid ${C.border}`, borderRadius: 12, color: C.textSub, fontSize: 12 }}>📊 過去の記録を見る({history.length}件)</button>}
        </div>
      )}

      {/* 質問画面 */}
      {screen === "questions" && (
        <div style={{ flex: 1, overflowY: "auto", padding: "20px 18px 40px" }}>
          <div style={{ fontSize: 11, color: C.accent, fontWeight: 600, marginBottom: 6 }}>問い {step + 1} / {QUESTIONS.length}</div>
          <div style={{ height: 4, background: C.border, borderRadius: 2, marginBottom: 20 }}>
            <div style={{ height: "100%", width: `${(step / QUESTIONS.length) * 100}%`, background: `linear-gradient(90deg,${C.accent},${C.accentDim})`, borderRadius: 2, transition: "width 0.5s" }} />
          </div>
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: 20, marginBottom: 18 }}>
            <div style={{ fontSize: 11, color: C.accent, fontWeight: 700, marginBottom: 10 }}>{currentQ.title}</div>
            <div style={{ fontSize: 15, color: C.text, lineHeight: 1.85, whiteSpace: "pre-wrap", marginBottom: 14 }}>{currentQ.q}</div>
          </div>
          <textarea value={currentAnswer} onChange={e => setCurrentAnswer(e.target.value)} placeholder={currentQ.placeholder} rows={5} style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border}`, borderRadius: 12, color: C.text, padding: "12px 14px", fontSize: 13, resize: "none", lineHeight: 1.7, fontFamily: "sans-serif", marginBottom: 12 }} />
          <button onClick={submitAnswer} disabled={!currentAnswer.trim()} style={{ width: "100%", padding: "14px 0", background: currentAnswer.trim() ? `linear-gradient(135deg,${C.accent},${C.accentDim})` : C.surface3, border: "none", borderRadius: 14, color: currentAnswer.trim() ? "#fff" : C.textMuted, fontSize: 14, fontWeight: 700 }}>{step < QUESTIONS.length - 1 ? "次の問いへ →" : "プロンプトを生成 →"}</button>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            {step > 0 && <button onClick={() => { setStep(s => s - 1); setCurrentAnswer(""); }} style={{ flex: 1, padding: "10px 0", background: "transparent", border: "none", color: C.textMuted, fontSize: 12 }}>← 前へ</button>}
            <button onClick={resetAll} style={{ flex: 1, padding: "10px 0", background: "transparent", border: "none", color: C.textMuted, fontSize: 12 }}>🏠 ホームへ</button>
          </div>
        </div>
      )}

      {/* 結果画面 */}
      {screen === "result" && (
        <div style={{ flex: 1, overflowY: "auto", padding: "16px 18px 40px" }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.accent, marginBottom: 4 }}>✨ プロンプトが生成されました</div>
          <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 14 }}>下のプロンプトをコピーして、お使いのAI(ChatGPT等)に貼り付けてください</div>

          <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
            {[{ k: "deep", l: "🌊 深い分析" }, { k: "simple", l: "📝 シンプル" }, { k: "poetic", l: "🎨 物語風" }].map(m => (
              <button key={m.k} onClick={() => regeneratePromptWithMode(m.k)} style={{ flex: 1, padding: "8px 0", background: mode === m.k ? `linear-gradient(135deg,${C.accent},${C.accentDim})` : C.surface, border: `1px solid ${mode === m.k ? "transparent" : C.border}`, borderRadius: 9, color: mode === m.k ? "#fff" : C.textSub, fontSize: 11, fontWeight: mode === m.k ? 700 : 500 }}>
                {m.l}
              </button>
            ))}
          </div>

          <PromptCard title="📋 メインプロンプト" prompt={analysisPrompt} />

          <ResultPasteBox value={analysisText} onChange={setAnalysisText} onSave={saveAnalysisToHistory} saved={analysisSaved} />

          <div style={{ marginBottom: 14 }}>
            <button onClick={generatePerspective} style={{ width: "100%", padding: "11px 0", background: `linear-gradient(135deg,${C.blue},#1a3a5a)`, border: "none", borderRadius: 11, color: "#fff", fontSize: 12, fontWeight: 700, marginBottom: 10 }}>
              👥 子・パートナー・10年後の3つの視点プロンプトを生成
            </button>
            {perspPrompt && <PromptCard title="👥 3つの視点プロンプト" prompt={perspPrompt} />}
          </div>

          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 14, marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.textSub, marginBottom: 8 }}>🔍 特定テーマで深掘り</div>
            <input value={deepTheme} onChange={e => setDeepTheme(e.target.value)} placeholder="例：朝の支度を穏やかにする / 兄弟で起きる小さなぶつかり…" style={{ width: "100%", background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 9, color: C.text, padding: "9px 12px", fontSize: 12, marginBottom: 8 }} />
            <button onClick={generateDeepDive} style={{ width: "100%", padding: "10px 0", background: deepTheme.trim() ? `linear-gradient(135deg,${C.accent},${C.accentDim})` : C.surface3, border: "none", borderRadius: 10, color: deepTheme.trim() ? "#fff" : C.textMuted, fontSize: 12, fontWeight: 700 }}>🔍 深掘りプロンプトを生成</button>
          </div>
          {deepPrompt && <PromptCard title="🔍 深掘りプロンプト" prompt={deepPrompt} />}

          <button onClick={resetAll} style={{ width: "100%", padding: "12px 0", marginTop: 10, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, color: C.textSub, fontSize: 12 }}>🏠 ホームへ戻る / 別の場面で始める</button>
        </div>
      )}

      {/* 履歴一覧 */}
      {screen === "history" && !selectedHistory && (
        <div style={{ flex: 1, overflowY: "auto", padding: "18px 18px 40px" }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.accent, marginBottom: 16 }}>📊 セッション履歴</div>
          {history.length === 0 ? <div style={{ textAlign: "center", padding: 40, color: C.textMuted, fontSize: 13 }}>まだ履歴がありません</div> : (
            <>
              {history.length >= 2 && (
                <div style={{ marginBottom: 14 }}>
                  <button onClick={generateHistorySummary} style={{ width: "100%", padding: "10px 0", marginBottom: 8, background: C.accentBg, border: `1px solid ${C.borderActive}`, borderRadius: 10, color: C.accent, fontSize: 12, fontWeight: 600 }}>
                    🧠 過去{history.length}回分の傾向サマリプロンプトを生成
                  </button>
                  {summaryPrompt && <PromptCard title="🧠 履歴サマリプロンプト" prompt={summaryPrompt} />}
                </div>
              )}
              <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 8 }}>👆 タップすると詳細を確認できます</div>
              {history.map((h, i) => (
                <div key={i} onClick={() => setSelectedHistory(h)} style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 16px", marginBottom: 10, cursor: "pointer" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ fontSize: 12, color: C.accent, fontWeight: 600 }}>{h.userName}</div>
                    <div style={{ fontSize: 11, color: C.textMuted }}>{h.date} {h.time || ""} ›</div>
                  </div>
                  <div style={{ fontSize: 11, color: C.textSub, lineHeight: 1.6 }}>{h.preview}...</div>
                </div>
              ))}
              <button onClick={() => { if (confirm("履歴を全削除しますか？")) { setHistory([]); saveHistory([]); } }} style={{ width: "100%", padding: "10px 0", marginTop: 4, background: "transparent", border: `1px solid ${C.border}`, borderRadius: 10, color: C.textMuted, fontSize: 11 }}>🗑 履歴を全削除</button>
            </>
          )}
          <button onClick={resetAll} style={{ width: "100%", padding: "12px 0", marginTop: 12, background: `linear-gradient(135deg,${C.accent},${C.accentDim})`, border: "none", borderRadius: 12, color: "#fff", fontSize: 13, fontWeight: 700 }}>🏠 ホームへ</button>
        </div>
      )}

      {/* 履歴詳細 */}
      {screen === "history" && selectedHistory && (
        <div style={{ flex: 1, overflowY: "auto", padding: "18px 18px 40px" }}>
          <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 12 }}>{selectedHistory.date} {selectedHistory.time || ""} のセッション ({selectedHistory.userName})</div>
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16, marginBottom: 14 }}>
            <div style={{ fontSize: 12, color: C.textSub, fontWeight: 600, marginBottom: 10 }}>AI分析結果</div>
            <div style={{ fontSize: 12, color: C.text, lineHeight: 1.9, whiteSpace: "pre-wrap" }}>{selectedHistory.analysis}</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={async () => {
              const text = `【卒乳・卒哺乳瓶】${selectedHistory.date}\n\n${selectedHistory.analysis}`;
              try { await navigator.clipboard.writeText(text); }
              catch { const el = document.createElement("textarea"); el.value = text; el.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(el); el.select(); document.execCommand("copy"); document.body.removeChild(el); }
              T("success");
            }} style={{ flex: 1, padding: "12px 0", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, color: C.textSub, fontSize: 12 }}>
              📋 コピー
            </button>
            <button onClick={() => setSelectedHistory(null)} style={{ flex: 1, padding: "12px 0", background: `linear-gradient(135deg,${C.accent},${C.accentDim})`, border: "none", borderRadius: 12, color: "#fff", fontSize: 12, fontWeight: 700 }}>← 一覧へ</button>
          </div>
        </div>
      )}
    </div>
  );
}

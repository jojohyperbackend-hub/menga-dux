"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { loginGoogle } from "@/lib/firebase";

type Step = "choose" | "guest-name" | "guest-math" | "loading";

interface MathQuestion {
  question: string;
  answer: number;
}

function generateMathQuestions(): MathQuestion[] {
  const ops = ["+", "-", "x"] as const;
  const questions: MathQuestion[] = [];

  while (questions.length < 4) {
    const op = ops[Math.floor(Math.random() * ops.length)];
    let a: number, b: number, answer: number;

    if (op === "+") {
      a = Math.floor(Math.random() * 20) + 1;
      b = Math.floor(Math.random() * 20) + 1;
      answer = a + b;
    } else if (op === "-") {
      a = Math.floor(Math.random() * 20) + 10;
      b = Math.floor(Math.random() * a) + 1;
      answer = a - b;
    } else {
      a = Math.floor(Math.random() * 9) + 2;
      b = Math.floor(Math.random() * 9) + 2;
      answer = a * b;
    }

    questions.push({ question: `${a} ${op} ${b} =`, answer });
  }

  return questions;
}

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("choose");
  const [guestName, setGuestName] = useState("");
  const [nameError, setNameError] = useState("");
  const [questions, setQuestions] = useState<MathQuestion[]>([]);
  const [answers, setAnswers] = useState<string[]>(["", "", "", ""]);
  const [mathErrors, setMathErrors] = useState<boolean[]>([false, false, false, false]);
  const [shakeIdx, setShakeIdx] = useState<number | null>(null);
  const [googleError, setGoogleError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setQuestions(generateMathQuestions());
  }, []);

  /* ── Google login ─────────────────────────────────── */
  const handleGoogleLogin = async () => {
    setGoogleError("");
    setStep("loading");
    try {
      const result = await loginGoogle();
      const user = result.user;
      const displayName = user.displayName ?? user.email ?? "pengguna";
      document.cookie = `guest_name=${encodeURIComponent(displayName)}; path=/; max-age=86400; SameSite=Lax`;
      router.push("/");
    } catch {
      setGoogleError("Login Google gagal, coba lagi ya ~");
      setStep("choose");
    }
  };

  /* ── Guest: name validation ───────────────────────── */
  const handleNameNext = () => {
    const trimmed = guestName.trim();
    if (trimmed.length < 2) {
      setNameError("Nama minimal 2 huruf ya ~");
      return;
    }
    if (trimmed.length > 24) {
      setNameError("Nama terlalu panjang, max 24 karakter");
      return;
    }
    setNameError("");
    setStep("guest-math");
  };

  /* ── Guest: answer change ─────────────────────────── */
  const handleAnswerChange = (idx: number, val: string) => {
    const next = [...answers];
    next[idx] = val.replace(/[^0-9-]/g, "");
    setAnswers(next);
    if (mathErrors[idx]) {
      const errs = [...mathErrors];
      errs[idx] = false;
      setMathErrors(errs);
    }
  };

  /* ── Guest: math submit ───────────────────────────── */
  const handleMathSubmit = useCallback(() => {
    const errs = questions.map((q, i) => parseInt(answers[i]) !== q.answer);
    setMathErrors(errs);

    const firstWrong = errs.findIndex(Boolean);
    if (firstWrong !== -1) {
      setShakeIdx(firstWrong);
      setTimeout(() => setShakeIdx(null), 600);
      return;
    }

    document.cookie = `guest_name=${encodeURIComponent(guestName.trim())}; path=/; max-age=86400; SameSite=Lax`;
    setStep("loading");
    setTimeout(() => router.push("/"), 800);
  }, [questions, answers, guestName, router]);

  if (!mounted) return null;

  return (
    <main className="min-h-screen bg-white flex items-center justify-center px-4 py-10 overflow-hidden relative">

      {/* ── scattered petal bg ── */}
      <div className="pointer-events-none select-none fixed inset-0 overflow-hidden">
        {[
          { cls: "top-[7%] left-[5%] rotate-12 opacity-20", w: "w-9", h: "h-9" },
          { cls: "top-[14%] right-[8%] -rotate-6 opacity-15", w: "w-7", h: "h-7" },
          { cls: "top-[40%] left-[2%] rotate-45 opacity-10", w: "w-8", h: "h-8" },
          { cls: "bottom-[20%] right-[4%] rotate-[20deg] opacity-20", w: "w-10", h: "h-10" },
          { cls: "bottom-[7%] left-[11%] -rotate-12 opacity-15", w: "w-7", h: "h-7" },
          { cls: "top-[66%] right-[13%] rotate-[55deg] opacity-10", w: "w-6", h: "h-6" },
          { cls: "top-[28%] left-[38%] rotate-[30deg] opacity-[0.07]", w: "w-12", h: "h-12" },
          { cls: "bottom-[40%] left-[20%] -rotate-[40deg] opacity-[0.08]", w: "w-5", h: "h-5" },
        ].map((p, i) => (
          <div
            key={i}
            className={`absolute bg-[#FFB7C5] ${p.cls} ${p.w} ${p.h}`}
            style={{ borderRadius: "60% 40% 55% 45% / 50% 60% 40% 50%" }}
          />
        ))}
      </div>

      <div className="relative w-full max-w-sm">

        {/* ── logo ── */}
        <div className="text-center mb-8 select-none">
          <h1 className="text-3xl font-black tracking-tight text-[#1A1A2E]">
            menga<span className="text-[#FF6B9D]">-dux</span>
          </h1>
          <p className="text-[11px] text-[#9B9BB4] mt-1 tracking-widest uppercase">
            baca manga kapan saja ✿
          </p>
        </div>

        {/* ── card ── */}
        <div className="bg-white border border-[#F0E6EC] rounded-3xl p-6 shadow-[0_2px_24px_0_rgba(255,107,157,0.08)]">

          {/* ════ STEP: choose ════ */}
          {step === "choose" && (
            <div className="space-y-4">
              <p className="text-sm text-[#2D2D44] font-semibold text-center mb-5">
                masuk sebagai apa hari ini?
              </p>

              {/* Google button */}
              <button
                onClick={handleGoogleLogin}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-[#F0E6EC] bg-white hover:bg-[#FFF0F5] hover:border-[#FFB7C5] active:scale-[0.98] transition-all duration-150 group"
              >
                <span className="w-8 h-8 rounded-full bg-[#FFF0F5] group-hover:bg-white flex items-center justify-center transition-all shrink-0">
                  <svg width="17" height="17" viewBox="0 0 48 48" fill="none">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.08 17.74 9.5 24 9.5z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-3.58-13.47-8.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                  </svg>
                </span>
                <div className="text-left">
                  <p className="text-sm font-semibold text-[#1A1A2E] leading-none mb-0.5">Lanjut dengan Google</p>
                  <p className="text-[11px] text-[#9B9BB4]">simpan progres & rating manga</p>
                </div>
              </button>

              {googleError && (
                <p className="text-xs text-[#FF6B9D] text-center -mt-1">{googleError}</p>
              )}

              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-[#F0E6EC]" />
                <span className="text-[11px] text-[#9B9BB4]">atau</span>
                <div className="flex-1 h-px bg-[#F0E6EC]" />
              </div>

              {/* Guest button */}
              <button
                onClick={() => setStep("guest-name")}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-[#F0E6EC] bg-white hover:bg-[#FFF0F5] hover:border-[#FFB7C5] active:scale-[0.98] transition-all duration-150 group"
              >
                <span className="w-8 h-8 rounded-full bg-[#FFF0F5] group-hover:bg-[#FFB7C5] flex items-center justify-center transition-all text-[15px] shrink-0">
                  👤
                </span>
                <div className="text-left">
                  <p className="text-sm font-semibold text-[#1A1A2E] leading-none mb-0.5">Masuk sebagai tamu</p>
                  <p className="text-[11px] text-[#9B9BB4]">perlu jawab soal matematika dulu</p>
                </div>
              </button>

              <p className="text-[11px] text-[#9B9BB4] text-center pt-1 leading-relaxed">
                dengan masuk kamu setuju dengan ketentuan layanan menga-dux
              </p>
            </div>
          )}

          {/* ════ STEP: guest-name ════ */}
          {step === "guest-name" && (
            <div className="space-y-5">
              <button
                onClick={() => { setGuestName(""); setNameError(""); setStep("choose"); }}
                className="text-[11px] text-[#9B9BB4] hover:text-[#FF6B9D] transition-colors flex items-center gap-1"
              >
                ← kembali
              </button>

              <div>
                <p className="text-sm font-semibold text-[#1A1A2E] mb-1">hei, siapa namamu? 👋</p>
                <p className="text-[11px] text-[#9B9BB4] mb-4 leading-relaxed">
                  nama ini akan tampil selama sesi membacamu berlangsung
                </p>

                <div className="relative">
                  <input
                    type="text"
                    value={guestName}
                    onChange={e => { setGuestName(e.target.value); setNameError(""); }}
                    onKeyDown={e => e.key === "Enter" && handleNameNext()}
                    placeholder="contoh: Yuki, Ren, Hana..."
                    maxLength={24}
                    autoFocus
                    className={`w-full px-4 py-3 rounded-2xl border text-sm text-[#1A1A2E] placeholder:text-[#9B9BB4] bg-[#FAFAFA] focus:outline-none focus:bg-white transition-all duration-150 ${
                      nameError
                        ? "border-[#FF6B9D] focus:border-[#FF6B9D]"
                        : "border-[#F0E6EC] focus:border-[#FFB7C5]"
                    }`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[#9B9BB4] pointer-events-none">
                    {guestName.length}/24
                  </span>
                </div>

                {nameError && (
                  <p className="text-xs text-[#FF6B9D] mt-1.5 pl-1">{nameError}</p>
                )}
              </div>

              <button
                onClick={handleNameNext}
                disabled={guestName.trim().length < 2}
                className="w-full py-3 rounded-2xl bg-[#FFB7C5] hover:bg-[#FF6B9D] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold active:scale-[0.98] transition-all duration-150"
              >
                lanjut →
              </button>
            </div>
          )}

          {/* ════ STEP: guest-math ════ */}
          {step === "guest-math" && (
            <div className="space-y-4">
              <button
                onClick={() => { setAnswers(["","","",""]); setMathErrors([false,false,false,false]); setStep("guest-name"); }}
                className="text-[11px] text-[#9B9BB4] hover:text-[#FF6B9D] transition-colors flex items-center gap-1"
              >
                ← kembali
              </button>

              <div>
                <p className="text-sm font-semibold text-[#1A1A2E]">
                  halo,{" "}
                  <span className="text-[#FF6B9D]">{guestName}</span>! 🌸
                </p>
                <p className="text-[11px] text-[#9B9BB4] mt-0.5">
                  jawab 4 soal matematika dulu ya ~ buktiin kamu bukan bot!
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {questions.map((q, i) => (
                  <div
                    key={i}
                    className={`rounded-2xl border p-3 transition-all duration-150 ${
                      mathErrors[i]
                        ? "border-[#FF6B9D] bg-[#FFF0F5]"
                        : "border-[#F0E6EC] bg-[#FAFAFA]"
                    }`}
                    style={shakeIdx === i ? { animation: "shake 0.5s ease" } : undefined}
                  >
                    <p className="text-[10px] text-[#9B9BB4] mb-1.5 font-medium uppercase tracking-wide">
                      soal {i + 1}
                    </p>
                    <p className="text-sm font-bold text-[#1A1A2E] mb-2 tabular-nums">
                      {q.question}
                    </p>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={answers[i]}
                      onChange={e => handleAnswerChange(i, e.target.value)}
                      onKeyDown={e => e.key === "Enter" && handleMathSubmit()}
                      placeholder="?"
                      className={`w-full px-3 py-2 rounded-xl border text-sm text-[#1A1A2E] font-semibold placeholder:text-[#9B9BB4] bg-white focus:outline-none transition-all duration-150 ${
                        mathErrors[i]
                          ? "border-[#FF6B9D]"
                          : "border-[#F0E6EC] focus:border-[#FFB7C5]"
                      }`}
                    />
                    {mathErrors[i] && (
                      <p className="text-[10px] text-[#FF6B9D] mt-1">salah nih ~</p>
                    )}
                  </div>
                ))}
              </div>

              <button
                onClick={handleMathSubmit}
                disabled={answers.some(a => a === "")}
                className="w-full py-3 rounded-2xl bg-[#FFB7C5] hover:bg-[#FF6B9D] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold active:scale-[0.98] transition-all duration-150"
              >
                masuk sekarang ✓
              </button>
            </div>
          )}

          {/* ════ STEP: loading ════ */}
          {step === "loading" && (
            <div className="flex flex-col items-center justify-center py-10 gap-4">
              <div className="w-10 h-10 rounded-full border-2 border-[#FFB7C5] border-t-[#FF6B9D] animate-spin" />
              <p className="text-sm text-[#9B9BB4]">sebentar ya ~</p>
            </div>
          )}

        </div>
      </div>

      {/* shake keyframe — tidak ada di Tailwind bawaan */}
      <style>{`
        @keyframes shake {
          0%,100%{transform:translateX(0)}
          20%{transform:translateX(-5px)}
          40%{transform:translateX(5px)}
          60%{transform:translateX(-4px)}
          80%{transform:translateX(4px)}
        }
      `}</style>
    </main>
  );
}
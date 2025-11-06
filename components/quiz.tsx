// components/Quiz.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, Mic, MicOff, Volume2, Copy, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { motion, AnimatePresence } from "framer-motion";
import wordsData from "@/data/words.json";

interface QuizProps {
  startId: number;
  endId: number;
  wordCount: number;
  orderType: "random" | "sequential";
  user?: string;
  onBack: () => void;
  onFinish: () => void;
}

interface Word {
  id: number;
  ko: string;
  uz: string;
  level?: number;
}

export default function Quiz({ startId, endId, wordCount, orderType, onBack, onFinish }: QuizProps) {
  // --- state & refs
  const [originalWords, setOriginalWords] = useState<Word[]>([]);
  const [selectedWords, setSelectedWords] = useState<Word[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<
    { word: Word; userAnswer: string; isCorrect: boolean; confidence: number }[]
  >([]);
  const [showResults, setShowResults] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [permissionError, setPermissionError] = useState<string>("");
  const [perfectRunRequired, setPerfectRunRequired] = useState(false);
  const [isRetryMode, setIsRetryMode] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "success" | "error">("idle");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const { transcript, listening, resetTranscript, browserSupportsSpeechRecognition } = useSpeechRecognition();

  // mobile detection to tweak SpeechRecognition options
  const isMobile = typeof navigator !== "undefined" && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

  // --- lifecycle: load words & cleanup
  useEffect(() => {
    const filtered = (wordsData as Word[]).filter((w) => w.id >= startId && w.id <= endId);
    const list = orderType === "sequential" ? filtered.slice(0, wordCount) : [...filtered].sort(() => Math.random() - 0.5).slice(0, wordCount);
    setOriginalWords(list);
    setSelectedWords(list);

    return () => {
      // cleanup media resources
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch (e) {}
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
    };
  }, [startId, endId, wordCount, orderType]);

  // --- utils: normalize & levenshtein
  const normalizeText = (s: string) =>
    s
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .trim();

  const levenshteinDistance = (a: string, b: string) => {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const v0 = new Array(b.length + 1).fill(0);
    const v1 = new Array(b.length + 1).fill(0);
    for (let i = 0; i <= b.length; i++) v0[i] = i;
    for (let i = 0; i < a.length; i++) {
      v1[0] = i + 1;
      for (let j = 0; j < b.length; j++) {
        const cost = a[i] === b[j] ? 0 : 1;
        v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
      }
      for (let k = 0; k <= b.length; k++) v0[k] = v1[k];
    }
    return v1[b.length];
  };

  const levenshteinThreshold = (token: string) => {
    if (token.length <= 3) return 1;
    if (token.length <= 6) return 2;
    return 3;
  };

  // --- compare answers robustly
  const compareAnswers = (userAnswer: string, correctAnswer: string) => {
    const cleanedCorrect = normalizeText(correctAnswer.replace(/\([^)]*\)/g, ""));
    const correctTokens = cleanedCorrect.split(/[^0-9a-z\u0400-\u04FF\u0600-\u06FF\p{L}]+/u).filter(Boolean);
    const cleanedUser = normalizeText(userAnswer || "");
    const userTokens = cleanedUser.split(/[^0-9a-z\u0400-\u04FF\u0600-\u06FF\p{L}]+/u).filter(Boolean);

    if (correctTokens.length === 0) return { isCorrect: false, confidence: 0 };

    let matchCount = 0;
    for (const c of correctTokens) {
      for (const u of userTokens) {
        if (u === c || u.includes(c) || c.includes(u) || levenshteinDistance(u, c) <= levenshteinThreshold(c)) {
          matchCount++;
          break;
        }
      }
    }
    const confidence = Math.round((matchCount / correctTokens.length) * 100);
    const isCorrect = matchCount >= 1 || confidence >= 60;
    return { isCorrect, confidence };
  };

  // --- audio initialization (mobile-friendly)
  const initializeAudioRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissionError("Microphone not supported in this browser.");
        return;
      }
      // Request simple constraints for mobile compatibility
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      if (typeof MediaRecorder === "undefined") {
        setPermissionError("MediaRecorder not supported in this browser.");
        return;
      }

      chunksRef.current = [];
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        try {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          // you could upload or use this blob (e.g., send to server)
          // setUserAudioBlob(blob) // not used in UI now but available
        } catch (err) {
          console.error("Blob creation failed:", err);
        }
      };

      mediaRecorderRef.current = recorder;
      setPermissionError("");
    } catch (err: any) {
      console.error("getUserMedia error:", err);
      if (err?.name === "NotAllowedError") setPermissionError("Microphone permission denied.");
      else if (err?.name === "NotFoundError") setPermissionError("Microphone not found.");
      else setPermissionError("Could not access microphone.");
    }
  };

  // --- handle start/stop listening (SpeechRecognition + MediaRecorder)
  const handleVoiceInput = async () => {
    if (!browserSupportsSpeechRecognition) {
      setPermissionError("Speech recognition not supported in this browser.");
      return;
    }

    if (!listening) {
      // start flow
      if (!mediaRecorderRef.current) await initializeAudioRecording();

      resetTranscript();
      setPermissionError("");

      try {
        SpeechRecognition.startListening({
          language: "uz-UZ",
          continuous: isMobile, // mobile often needs continuous to stream interim results
          interimResults: isMobile,
        });

        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "inactive") {
          try {
            mediaRecorderRef.current.start();
          } catch (e) {
            console.warn("MediaRecorder.start failed:", e);
          }
        }
      } catch (e) {
        console.error("startListening failed:", e);
        setPermissionError("Failed to start speech recognition.");
      }
    } else {
      // stop flow
      try {
        SpeechRecognition.stopListening();
      } catch (e) {}

      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        try {
          mediaRecorderRef.current.stop();
        } catch (e) {}
      }
    }
  };

  // --- submit + skip logic
  const handleSubmitAnswer = () => {
    const current = selectedWords[currentQuestionIndex];
    const userAnswer = transcript || manualInput;
    const comparison = compareAnswers(userAnswer, current.uz);

    setAnswers((p) => [...p, { word: current, userAnswer, isCorrect: comparison.isCorrect, confidence: comparison.confidence }]);

    if (currentQuestionIndex + 1 >= selectedWords.length) setShowResults(true);
    else {
      setCurrentQuestionIndex((i) => i + 1);
      resetTranscript();
      setManualInput("");
    }
  };

  const handleSkip = () => {
    const current = selectedWords[currentQuestionIndex];
    setAnswers((p) => [...p, { word: current, userAnswer: "Skipped", isCorrect: false, confidence: 0 }]);
    if (currentQuestionIndex + 1 >= selectedWords.length) setShowResults(true);
    else {
      setCurrentQuestionIndex((i) => i + 1);
      resetTranscript();
      setManualInput("");
    }
  };

  // --- continue after results
  const handleContinue = () => {
    const incorrect = answers.filter((a) => !a.isCorrect);
    if (incorrect.length > 0) {
      const shuffled = [...incorrect.map((x) => x.word)].sort(() => Math.random() - 0.5);
      setSelectedWords(shuffled);
      setIsRetryMode(true);
      setPerfectRunRequired(false);
    } else {
      if (perfectRunRequired) {
        onFinish();
        return;
      } else {
        const reshuffled = [...originalWords].sort(() => Math.random() - 0.5);
        setSelectedWords(reshuffled);
        setPerfectRunRequired(true);
      }
    }
    setAnswers([]);
    setCurrentQuestionIndex(0);
    setShowResults(false);
    resetTranscript();
    setManualInput("");
  };

  // --- clipboard util
  const copyToClipboard = async (text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        return true;
      }
    } catch (e) {
      console.error("copy failed:", e);
      return false;
    }
  };

  const handleCopyIDs = async () => {
    const incorrect = answers.filter((a) => !a.isCorrect);
    const ids = incorrect.map((a) => a.word.id).join("\n");
    const ok = await copyToClipboard(ids);
    setCopyStatus(ok ? "success" : "error");
    setTimeout(() => setCopyStatus("idle"), 2500);
  };

  // --- render results view
  if (showResults) {
    const incorrect = answers.filter((a) => !a.isCorrect);
    const correct = answers.filter((a) => a.isCorrect);
    const accuracy = answers.length ? Math.round((correct.length / answers.length) * 100) : 0;

    return (
      <div className="min-h-screen p-4 bg-gradient-to-br from-indigo-50 via-sky-50 to-emerald-50 flex items-start justify-center">
        <div className="w-full max-w-2xl">
          <Card>
            <CardHeader>
              <CardTitle className="text-center text-2xl">Session results</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-3 gap-4 mb-4">
                <div className="p-4 rounded-lg bg-white shadow-sm text-center">
                  <div className="text-sm text-gray-500">Total</div>
                  <div className="text-xl font-bold">{answers.length}</div>
                </div>
                <div className="p-4 rounded-lg bg-white shadow-sm text-center">
                  <div className="text-sm text-gray-500">Correct</div>
                  <div className="text-xl font-bold text-green-600">{correct.length}</div>
                </div>
                <div className="p-4 rounded-lg bg-white shadow-sm text-center">
                  <div className="text-sm text-gray-500">Accuracy</div>
                  <div className="text-xl font-bold text-blue-600">{accuracy}%</div>
                </div>
              </div>

              {incorrect.length > 0 ? (
                <>
                  <div className="mb-3 text-red-600 font-semibold">Incorrect answers — {incorrect.length}</div>
                  <div className="space-y-3 max-h-72 overflow-auto">
                    {incorrect.map((a, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-red-50 border border-red-100 flex items-start justify-between">
                        <div>
                          <div className="font-medium text-gray-800">{a.word.ko}</div>
                          <div className="text-sm text-gray-600">Correct: <span className="font-medium">{a.word.uz}</span></div>
                          <div className="text-sm text-gray-600">You: <span className="font-medium">{a.userAnswer}</span></div>
                          <div className="text-xs text-gray-500">Confidence: {a.confidence}%</div>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center">
                          <X size={14} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-3 mt-4">
                    <Button variant="outline" onClick={handleCopyIDs} className={`${copyStatus === "success" ? "border-green-500 text-green-600" : copyStatus === "error" ? "border-red-500 text-red-600" : ""}`}>
                      <Copy className="mr-2" /> {copyStatus === "success" ? "Copied" : copyStatus === "error" ? "Copy Failed" : "Copy IDs"}
                    </Button>

                    <Button onClick={handleContinue}><Check className="mr-2" /> Retry incorrect</Button>
                    <Button variant="outline" onClick={onBack}>Back</Button>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <div className="text-2xl font-bold text-green-600">Perfect run!</div>
                  <div className="text-sm text-gray-600 mt-2">Great job — you nailed all words.</div>
                  <div className="flex gap-3 justify-center mt-4">
                    <Button onClick={handleContinue}>Continue</Button>
                    <Button variant="outline" onClick={onBack}>Back</Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // --- if no words loaded
  if (!selectedWords.length) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 to-sky-50 p-6">
        <div className="w-full max-w-md">
          <Card>
            <CardContent className="text-center p-8">
              <div className="text-lg font-semibold">Loading quiz...</div>
              <div className="text-sm text-gray-500 mt-2">Preparing words and audio...</div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const current = selectedWords[currentQuestionIndex];
  const progress = Math.round(((currentQuestionIndex + 1) / selectedWords.length) * 100);

  return (
    <div className="min-h-screen p-4 bg-gradient-to-br from-indigo-50 via-sky-50 to-emerald-50 flex items-start justify-center">
      <div className="w-full max-w-2xl">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={onBack} className="flex items-center gap-2">
            <ArrowLeft /> Back
          </Button>

          <div className="flex-1">
            <div className="flex justify-between items-center text-sm text-gray-600 mb-2">
              <div>Question {currentQuestionIndex + 1} / {selectedWords.length}</div>
              <div>{progress}%</div>
            </div>
            <Progress value={progress} className="h-2 rounded-full" />
          </div>
        </div>

        {permissionError && (
          <Alert className="mb-4 bg-orange-50 border-orange-100">
            <AlertDescription>{permissionError}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-center text-3xl font-extrabold">{current.ko}</CardTitle>
          </CardHeader>

          <CardContent>
            <div className="flex flex-col items-center gap-4">
              <div className="text-center">
                <div className="text-sm text-gray-600 mb-3">Listen and speak — pronounce the translation</div>

                <div className="flex gap-3 justify-center mb-4">
                  <Button variant="outline" size="sm" onClick={() => {
                    // speak Korean word
                    if ("speechSynthesis" in window) {
                      const ut = new SpeechSynthesisUtterance(current.ko);
                      ut.lang = "ko-KR";
                      window.speechSynthesis.cancel();
                      window.speechSynthesis.speak(ut);
                    }
                  }}>
                    <Volume2 className="mr-2" /> Play
                  </Button>
                </div>

                {/* microphone big button with animated waveform */}
                <div className="flex flex-col items-center">
                  <motion.button
                    onClick={handleVoiceInput}
                    className={`w-28 h-28 rounded-full flex items-center justify-center shadow-lg ${listening ? "bg-red-500" : "bg-blue-600"} text-white`}
                    whileTap={{ scale: 0.95 }}
                    aria-pressed={listening}
                  >
                    {listening ? <MicOff size={28} /> : <Mic size={28} />}
                  </motion.button>

                  <div className="mt-3 h-8 w-48">
                    <AnimatePresence>
                      {listening ? (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                          <Waveform />
                        </motion.div>
                      ) : (
                        <div className="text-xs text-gray-500 text-center">Tap mic and speak</div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* transcript preview */}
              {transcript && (
                <div className="w-full bg-gray-50 p-3 rounded-md border">
                  <div className="text-xs text-gray-500">Heard</div>
                  <div className="font-medium">{transcript}</div>
                </div>
              )}

              <Input value={manualInput} onChange={(e) => setManualInput(e.target.value)} placeholder="Type translation (or use mic)" />

              <div className="flex gap-3 w-full">
                <Button variant="outline" onClick={handleSkip} className="flex-1">Skip</Button>
                <Button onClick={handleSubmitAnswer} className="flex-1" disabled={!(transcript || manualInput)}>
                  Submit
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* -------------------------
   Small visual waveform component
   - Pure CSS animated bars to mimic listening
   - Lightweight, mobile-friendly
   ------------------------- */
function Waveform() {
  return (
    <div className="w-48 flex items-center justify-center">
      <div className="flex items-end gap-1">
        <div className="w-1.5 rounded-sm h-3 animate-wave bg-blue-400" />
        <div className="w-1.5 rounded-sm h-5 animate-wave animation-delay-100 bg-blue-400" />
        <div className="w-1.5 rounded-sm h-7 animate-wave animation-delay-200 bg-blue-400" />
        <div className="w-1.5 rounded-sm h-6 animate-wave animation-delay-300 bg-blue-400" />
        <div className="w-1.5 rounded-sm h-4 animate-wave animation-delay-150 bg-blue-400" />
      </div>

      <style jsx>{`
        .animate-wave {
          animation: wave 800ms infinite ease-in-out;
        }
        .animation-delay-100 {
          animation-delay: 100ms;
        }
        .animation-delay-150 {
          animation-delay: 150ms;
        }
        .animation-delay-200 {
          animation-delay: 200ms;
        }
        .animation-delay-300 {
          animation-delay: 300ms;
        }
        @keyframes wave {
          0% { transform: scaleY(0.4); opacity: 0.7; }
          50% { transform: scaleY(1.2); opacity: 1; }
          100% { transform: scaleY(0.5); opacity: 0.8; }
        }
      `}</style>
    </div>
  );
}

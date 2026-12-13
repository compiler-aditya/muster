"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The Web Speech API isn't in TypeScript's DOM types yet.
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => Recognition;

function speechCtor(): RecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** Saying one of these on its own ends voice mode. */
const STOP_WORDS = /^(stop|stop listening|that'?s all|that'?s it|done|i'?m done|cancel|never ?mind|goodbye|bye)[.!]?$/i;

export interface Voice {
  /** The browser can listen. Chrome, Edge and Safari can; Firefox cannot. */
  supported: boolean;
  /** Voice mode is on. */
  active: boolean;
  /** It is acting on something you said, or saying its reply. */
  busy: boolean;
  /** What it is hearing right now. */
  hearing: string;
  /** The last thing it heard in full, and what it did about it. */
  last: { said: string; reply: string } | null;
  start: () => void;
  stop: () => void;
}

/**
 * Voice mode. It keeps listening, and each time you finish a sentence it
 * hands that sentence to `onSentence`, says the reply out loud, and listens
 * again. It ends when you turn it off or say "stop".
 *
 * The browser does the listening (the Web Speech API). No audio goes to this
 * app's server. Only the sentence, as text, is used.
 */
export function useVoice(onSentence: (sentence: string) => Promise<string>, onProblem: (message: string) => void): Voice {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hearing, setHearing] = useState("");
  const [last, setLast] = useState<Voice["last"]>(null);

  const state = useRef({ rec: null as Recognition | null, on: false, busy: false, onSentence, onProblem });
  useEffect(() => {
    state.current.onSentence = onSentence;
    state.current.onProblem = onProblem;
  });

  useEffect(() => {
    const timer = setTimeout(() => setSupported(Boolean(speechCtor())), 0);
    return () => clearTimeout(timer);
  }, []);

  const stop = useCallback(() => {
    const s = state.current;
    s.on = false;
    s.rec?.abort();
    s.rec = null;
    window.speechSynthesis?.cancel();
    setActive(false);
    setBusy(false);
    setHearing("");
  }, []);

  /** Say a reply, and resolve when it has been said. */
  const say = useCallback((text: string) => {
    return new Promise<void>((resolve) => {
      const synth = window.speechSynthesis;
      if (!synth || !text) return resolve();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = navigator.language || "en-US";
      utterance.rate = 1.05;
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      synth.cancel();
      synth.speak(utterance);
      // Some browsers never fire `end`. Don't let that leave voice mode stuck.
      setTimeout(resolve, 6000);
    });
  }, []);

  /** Listening restarts itself after each sentence. This holds the latest version of that. */
  const again = useRef(() => {});

  const listen = useCallback(() => {
    const s = state.current;
    const Ctor = speechCtor();
    if (!Ctor || !s.on || s.busy) return;
    const rec = new Ctor();
    rec.lang = navigator.language || "en-US";
    rec.continuous = false;
    rec.interimResults = true;
    let finished = "";

    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i][0].transcript;
        if (e.results[i].isFinal) finished += piece;
        else interim += piece;
      }
      setHearing((finished + interim).trim());
    };

    rec.onerror = (e) => {
      // Silence is not a problem: it just listens again.
      if (e.error === "no-speech" || e.error === "aborted") return;
      s.on = false;
      state.current.onProblem(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "The microphone is blocked. Allow it for this site in your browser, then try again."
          : "Couldn't hear that. Check your microphone and try again.",
      );
    };

    rec.onend = async () => {
      if (s.rec === rec) s.rec = null;
      if (!s.on) return stop();
      const sentence = finished.trim();
      setHearing("");
      if (!sentence) return again.current();
      if (STOP_WORDS.test(sentence)) return stop();

      // The microphone is off while it works and talks, so it never hears itself.
      s.busy = true;
      setBusy(true);
      let reply = "";
      try {
        reply = await state.current.onSentence(sentence);
      } catch {
        reply = "That didn't work. Try again.";
      }
      setLast({ said: sentence, reply });
      if (s.on) await say(reply);
      s.busy = false;
      setBusy(false);
      if (s.on) again.current();
    };

    s.rec = rec;
    try {
      rec.start();
    } catch {
      // Already started. The running one carries on.
    }
  }, [say, stop]);

  useEffect(() => {
    again.current = listen;
  }, [listen]);

  const start = useCallback(() => {
    if (!speechCtor()) return;
    state.current.on = true;
    state.current.busy = false;
    setLast(null);
    setActive(true);
    listen();
  }, [listen]);

  useEffect(() => stop, [stop]);

  return { supported, active, busy, hearing, last, start, stop };
}

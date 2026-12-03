"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Dictation (Andre 2026-12-03): the browser's own speech recognition (Chrome,
 * Edge, Safari). Free and in-browser; where it isn't supported (Firefox) the
 * mic button simply doesn't show. Words appear in the box as you speak, so
 * you can check them before sending.
 */
type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

export function useDictation(onText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Rec | null>(null);
  const base = useRef(""); // what was in the box before they started talking
  const said = useRef(""); // finished phrases so far

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    setSupported(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => rec.current?.stop();
  }, []);

  const start = (current: string) => {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-GB";
    r.continuous = true;
    r.interimResults = true;
    base.current = current.trim() ? `${current.trim()} ` : "";
    said.current = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) said.current += res[0].transcript;
        else interim += res[0].transcript;
      }
      onText((base.current + said.current + interim).replace(/\s+/g, " ").trimStart());
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  };
  const stop = () => {
    rec.current?.stop();
    setListening(false);
  };
  return { supported, listening, start, stop };
}

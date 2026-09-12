import { useState, useEffect, useCallback, useRef } from 'react';
import { normalizeVoiceText } from '@/lib/voice/voiceText';

// Extend window object for webkitSpeechRecognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface UseWakeWordProps {
  onWakeWordDetected: () => void;
  /** Called when the wake word was followed by a spoken command ("Hey UMS, кушо…"). */
  onVoiceCommand?: (command: string) => void;
  wakeWords?: string[];
  autoStart?: boolean;
  onPermissionDenied?: () => void;
}


/** Canonical wake phrases (normalised, latin) */
const DEFAULT_WAKE_WORDS = [
  'hey ums',
  'hei ums',
  'privet ums',
  'salom ums',
  'ums',
];

function normalise(input: string): string {
  return normalizeVoiceText(input);
}

/** Levenshtein distance (small strings only) */
function distance(a: string, b: string): number {
  if (a === b) return 0;
  const prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(
        prev[j] + 1,
        prev[j - 1] + 1,
        last + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      last = tmp;
    }
  }
  return prev[b.length];
}

/** Phonetic variants of the product name that ASR commonly produces */
const UMS_VARIANTS = ['ums', 'umc', 'oms', 'ooms', 'yums', 'yumc', 'umis', 'rooms', 'umas'];
const GREETINGS = ['hey', 'hei', 'hay', 'ay', 'ey', 'privet', 'salom', 'hello', 'ok'];

function tokenIsUms(token: string): boolean {
  if (token.length < 2 || token.length > 6) return false;
  return UMS_VARIANTS.some((v) => distance(token, v) <= 1);
}

/**
 * Wake word detection: requires a greeting token directly followed by an
 * "ums"-like token, OR a standalone short utterance that is just "ums".
 * This prevents ordinary conversation from opening the assistant.
 */
export function matchesWakeWord(transcript: string, extraPhrases: string[] = []): boolean {
  const norm = normalise(transcript);
  if (!norm) return false;

  for (const phrase of extraPhrases) {
    const p = normalise(phrase);
    if (p && norm.includes(p)) return true;
  }

  const tokens = norm.split(' ');

  // Standalone utterance: user said only the product name
  if (tokens.length === 1 && tokenIsUms(tokens[0])) return true;

  for (let i = 0; i < tokens.length - 1; i++) {
    const g = tokens[i];
    const isGreeting = GREETINGS.some((w) => distance(g, w) <= 1);
    if (isGreeting && tokenIsUms(tokens[i + 1])) return true;
  }

  return false;
}

/** Greetings that mean "just open the chat and start recording". */
const CHAT_GREETINGS = ['privet', 'privt'];

export type WakeUtterance =
  | { type: 'chat' }
  | { type: 'command'; text: string };

/**
 * Classify a heard utterance:
 *  - "Привет UMS"            → open AI chat and start recording
 *  - "Hey UMS, <фармон>"     → execute the spoken command (no chat)
 *  - "Hey UMS" (alone)       → command mode with an empty command
 */
export function classifyUtterance(
  transcript: string,
  extraPhrases: string[] = [],
): WakeUtterance | null {
  if (!transcript.trim()) return null;

  const rawWords = transcript.trim().split(/\s+/);
  const normWords = rawWords.map((w) => normalise(w)).filter(() => true);

  const buildCommand = (fromIndex: number) => rawWords.slice(fromIndex).join(' ').trim();

  for (let i = 0; i < normWords.length; i++) {
    const g = normWords[i];
    const next = normWords[i + 1];
    const isGreeting = g ? GREETINGS.some((w) => distance(g, w) <= 1) : false;
    const isChatGreeting = g ? CHAT_GREETINGS.some((w) => distance(g, w) <= 1) : false;

    if (isGreeting && next && tokenIsUms(next)) {
      const command = buildCommand(i + 2);
      if (isChatGreeting && !command) return { type: 'chat' };
      return { type: 'command', text: command };
    }
    // Standalone product name as the whole utterance
    if (normWords.length === 1 && tokenIsUms(g)) return { type: 'command', text: '' };
    // "UMS <command>" without a greeting
    if (i === 0 && tokenIsUms(g) && normWords.length > 1) {
      return { type: 'command', text: buildCommand(1) };
    }
  }

  // Custom configured phrase (e.g. from settings) → chat
  const norm = normalise(transcript);
  for (const phrase of extraPhrases) {
    const p = normalise(phrase);
    if (p && norm.includes(p)) return { type: 'chat' };
  }

  return null;
}

export function useWakeWord({
  onWakeWordDetected,
  onVoiceCommand,
  wakeWords = DEFAULT_WAKE_WORDS,
  autoStart = false,
  onPermissionDenied,
}: UseWakeWordProps) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const shouldListenRef = useRef(false);
  const startingRef = useRef(false);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const awaitingCommandRef = useRef(false);
  const backoffRef = useRef(300);
  const lastTriggerRef = useRef(0);
  const unmountedRef = useRef(false);

  const onWakeWordRef = useRef(onWakeWordDetected);
  const onCommandRef = useRef(onVoiceCommand);
  const onDeniedRef = useRef(onPermissionDenied);
  const wakeWordsRef = useRef(wakeWords);
  useEffect(() => {
    onWakeWordRef.current = onWakeWordDetected;
    onCommandRef.current = onVoiceCommand;
    onDeniedRef.current = onPermissionDenied;
    wakeWordsRef.current = wakeWords;
  });


  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const clearCommandTimer = useCallback(() => {
    if (commandTimerRef.current) {
      clearTimeout(commandTimerRef.current);
      commandTimerRef.current = null;
    }
  }, []);

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const safeStart = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition || unmountedRef.current) return;
    if (!shouldListenRef.current || startingRef.current) return;
    startingRef.current = true;
    try {
      recognition.start();
    } catch {
      // Already started — the engine keeps the single existing instance running
      startingRef.current = false;
    }
  }, []);

  const scheduleRestart = useCallback(() => {
    if (!shouldListenRef.current || unmountedRef.current) return;
    clearRestartTimer();
    const delay = backoffRef.current;
    backoffRef.current = Math.min(backoffRef.current * 2, 8000);
    restartTimerRef.current = setTimeout(() => {
      restartTimerRef.current = null;
      safeStart();
    }, delay);
  }, [clearRestartTimer, safeStart]);

  useEffect(() => {
    unmountedRef.current = false;
    const SpeechRecognition =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }
    setIsSupported(true);

    let recognition: any;
    try {
      recognition = new SpeechRecognition();
    } catch {
      setIsSupported(false);
      return;
    }

    recognition.continuous = true;
    // Interim (non-final) results are on: with continuous + final-only,
    // Chrome only fires a result once it detects a pause, which in
    // practice was slow and often never finalized the wake word and the
    // command as the single browser session's testing found. Reacting to
    // the growing interim transcript — debounced by a short settle timer
    // below rather than the engine's own silence-based endpointing — cut
    // the delay drastically and no longer depends on the engine ever
    // splitting speech into two separate "final" segments.
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;
    // Chrome's Web Speech API has no Tajik acoustic model; 'tg-TJ' was
    // tried and measured worse in real use than Russian (closest
    // phonetic match for Cyrillic Tajik speech) — reverted.
    recognition.lang = 'ru-RU';

    recognition.onstart = () => {
      startingRef.current = false;
      backoffRef.current = 300;
      if (!unmountedRef.current) {
        setIsListening(true);
        setError(null);
      }
    };

    const SETTLE_MS = 500;

    const act = (utterance: WakeUtterance) => {
      const now = Date.now();
      if (now - lastTriggerRef.current < 2000) return;
      lastTriggerRef.current = now;
      awaitingCommandRef.current = false;
      clearCommandTimer();
      if (utterance.type === 'command') {
        onCommandRef.current?.(utterance.text);
      } else {
        onWakeWordRef.current();
      }
    };

    recognition.onresult = (event: any) => {
      // Only the most recent result matters: with interimResults on, each
      // result index keeps refining in place until the engine finalizes it.
      const last = event.results[event.results.length - 1];
      const transcript = String(last?.[0]?.transcript ?? '').trim();
      if (!transcript) return;

      clearSettleTimer();

      const react = () => {
        settleTimerRef.current = null;

        if (awaitingCommandRef.current) {
          const repeatedWake = classifyUtterance(transcript, wakeWordsRef.current);
          if (!repeatedWake) {
            act({ type: 'command', text: transcript });
            return;
          }
        }

        const utterance = classifyUtterance(transcript, wakeWordsRef.current);
        if (!utterance) return;

        if (utterance.type === 'command' && !utterance.text) {
          // Bare wake word — arm a short window for a separate follow-up
          // utterance ("Hey UMS" … pause … "<command>").
          awaitingCommandRef.current = true;
          clearCommandTimer();
          commandTimerRef.current = setTimeout(() => {
            commandTimerRef.current = null;
            if (!awaitingCommandRef.current || unmountedRef.current) return;
            awaitingCommandRef.current = false;
            onCommandRef.current?.('');
          }, 6000);
          return;
        }
        act(utterance);
      };

      // Final results react immediately; interim ones wait for the
      // transcript to stop changing for SETTLE_MS so a still-growing
      // sentence ("Ҳей UMS, саҳифаи ...") isn't cut off mid-word.
      if (last?.isFinal) react();
      else settleTimerRef.current = setTimeout(react, SETTLE_MS);
    };

    recognition.onerror = (event: any) => {
      startingRef.current = false;
      const code = event?.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        shouldListenRef.current = false;
        clearRestartTimer();
        setIsListening(false);
        setError('Рухсати микрофон лозим аст');
        onDeniedRef.current?.();
        return;
      }
      if (code === 'aborted') return;
      // no-speech / network / audio-capture → recoverable, onend will restart
      if (code === 'network') backoffRef.current = Math.max(backoffRef.current, 2000);
    };

    recognition.onend = () => {
      startingRef.current = false;
      if (!unmountedRef.current) setIsListening(false);
      if (shouldListenRef.current) scheduleRestart();
    };

    recognitionRef.current = recognition;

    if (autoStart) {
      shouldListenRef.current = true;
      safeStart();
    }

    return () => {
      unmountedRef.current = true;
      shouldListenRef.current = false;
      clearRestartTimer();
      clearCommandTimer();
      clearSettleTimer();
      awaitingCommandRef.current = false;
      try {
        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognition.abort?.();
        recognition.stop?.();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    };
    // Intentionally mount-only: handlers read latest values through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setError(null);
    shouldListenRef.current = true;
    backoffRef.current = 300;
    safeStart();
  }, [safeStart]);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    clearRestartTimer();
    clearCommandTimer();
    clearSettleTimer();
    awaitingCommandRef.current = false;
    setIsListening(false);
    try {
      recognitionRef.current?.stop?.();
    } catch {
      /* ignore */
    }
  }, [clearCommandTimer, clearRestartTimer, clearSettleTimer]);

  const toggleListening = useCallback(() => {
    if (shouldListenRef.current) stopListening();
    else startListening();
  }, [startListening, stopListening]);

  return {
    isListening,
    isSupported,
    error,
    startListening,
    stopListening,
    toggleListening,
  };
}

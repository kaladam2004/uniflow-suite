import { useState, useEffect, useCallback, useRef } from 'react';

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

/** Cyrillic → latin transliteration for cross-alphabet matching */
const CYR_MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j',
  з: 'z', и: 'i', ӣ: 'i', й: 'y', к: 'k', қ: 'k', л: 'l', м: 'm', н: 'n',
  о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ӯ: 'u', ф: 'f', х: 'h',
  ҳ: 'h', ц: 'ts', ч: 'ch', ҷ: 'j', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '',
  э: 'e', ю: 'yu', я: 'ya',
};

function normalise(input: string): string {
  return input
    .toLowerCase()
    .split('')
    .map((ch) => (CYR_MAP[ch] !== undefined ? CYR_MAP[ch] : ch))
    .join('')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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

export function useWakeWord({
  onWakeWordDetected,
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
  const backoffRef = useRef(300);
  const lastTriggerRef = useRef(0);
  const unmountedRef = useRef(false);

  const onWakeWordRef = useRef(onWakeWordDetected);
  const onDeniedRef = useRef(onPermissionDenied);
  const wakeWordsRef = useRef(wakeWords);
  useEffect(() => {
    onWakeWordRef.current = onWakeWordDetected;
    onDeniedRef.current = onPermissionDenied;
    wakeWordsRef.current = wakeWords;
  });

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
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
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;
    recognition.lang = 'ru-RU';

    recognition.onstart = () => {
      startingRef.current = false;
      backoffRef.current = 300;
      if (!unmountedRef.current) {
        setIsListening(true);
        setError(null);
      }
    };

    recognition.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        for (let a = 0; a < result.length; a++) {
          const transcript = String(result[a]?.transcript ?? '');
          if (!transcript) continue;
          if (matchesWakeWord(transcript, wakeWordsRef.current)) {
            const now = Date.now();
            if (now - lastTriggerRef.current < 2000) return;
            lastTriggerRef.current = now;
            onWakeWordRef.current();
            return;
          }
        }
      }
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
    setIsListening(false);
    try {
      recognitionRef.current?.stop?.();
    } catch {
      /* ignore */
    }
  }, [clearRestartTimer]);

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

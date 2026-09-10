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
  wakeWords?: string[];
  autoStart?: boolean;
}

export function useWakeWord({
  onWakeWordDetected,
  wakeWords = ['hey ums', 'хей умс', 'эй юмс', 'hey yums', 'салом ums', 'эй умс', 'ums', 'умс', 'юмс'],
  autoStart = false,
}: UseWakeWordProps) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const shouldListenRef = useRef(autoStart);
  
  // Memoize the callback so we always call the latest one
  const onWakeWordRef = useRef(onWakeWordDetected);
  useEffect(() => {
    onWakeWordRef.current = onWakeWordDetected;
  }, [onWakeWordDetected]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true; // Keep listening
    recognition.interimResults = false; // We only care about final words
    recognition.lang = 'ru-RU'; // Russian usually has better voice models for recognizing mixed terms like UMS

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    recognition.onresult = (event: any) => {
      // Get the latest result
      const current = event.resultIndex;
      const transcript = event.results[current][0].transcript.toLowerCase().trim();
      console.log('🎤 Смарт UMS шунид:', transcript);
      
      // Check if transcript contains any of our wake words
      const detected = wakeWords.some(word => transcript.includes(word));
      
      if (detected) {
        onWakeWordRef.current();
      }
    };

    recognition.onerror = (event: any) => {
      if (event.error === 'not-allowed') {
        setError('Рухсати микрофон дода нашудааст.');
        shouldListenRef.current = false;
        setIsListening(false);
      }
      // If network or no-speech error, we just ignore and it will restart if shouldListen is true
    };

    recognition.onend = () => {
      setIsListening(false);
      // Auto-restart if we are supposed to be listening (e.g. after a silent period the API stops itself)
      if (shouldListenRef.current) {
        try {
          recognition.start();
        } catch (e) {
          // Ignore if already started
        }
      }
    };

    recognitionRef.current = recognition;

    if (autoStart) {
      shouldListenRef.current = true;
      try {
        recognition.start();
      } catch (e) {
        // Ignore
      }
    }

    return () => {
      shouldListenRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
    };
  }, [wakeWords, autoStart]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    shouldListenRef.current = true;
    try {
      recognitionRef.current.start();
    } catch (e) {
      // Might already be started
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    shouldListenRef.current = false;
    setIsListening(false);
    try {
      recognitionRef.current.stop();
    } catch (e) {
      // Ignore
    }
  }, []);

  const toggleListening = useCallback(() => {
    if (shouldListenRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  return {
    isListening,
    isSupported,
    error,
    startListening,
    stopListening,
    toggleListening
  };
}

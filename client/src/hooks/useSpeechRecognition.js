import { useCallback, useEffect, useRef, useState } from "react";

const getSpeechRecognition = () => {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
};

const ERROR_MESSAGES = {
  "not-allowed": "Microphone access was denied. Please allow mic permissions.",
  "service-not-allowed":
    "Microphone access was blocked by your browser settings.",
  "no-speech": "No speech detected. Try speaking closer to the microphone.",
  network: "Speech recognition network error. Please try again.",
};

const useSpeechRecognition = ({ onTranscript, lang = "en-US" } = {}) => {
  const isSupported = Boolean(getSpeechRecognition());
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState("");

  const recognitionRef = useRef(null);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if recognition has already ended
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) {
      setError(
        "Voice input is not supported in this browser. Try Chrome or Edge."
      );
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore if already stopped
      }
    }

    setError("");

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let finalChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalChunk += event.results[i][0].transcript;
        }
      }
      const cleaned = finalChunk.trim();
      if (cleaned) {
        onTranscriptRef.current?.(cleaned);
      }
    };

    recognition.onerror = (event) => {
      if (event.error !== "aborted") {
        setError(
          ERROR_MESSAGES[event.error] ||
            "Voice recognition stopped unexpectedly. Please try again."
        );
      }
      setIsListening(false);
    };

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      // isListening is set in onstart; do not set it here because start()
      // is asynchronous and permission denial fires onerror instead.
    } catch {
      recognitionRef.current = null;
      setError("Could not start microphone. Please try again.");
      setIsListening(false);
    }
  }, [lang]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const clearError = useCallback(() => setError(""), []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    error,
    startListening,
    stopListening,
    toggleListening,
    clearError,
  };
};

export default useSpeechRecognition;

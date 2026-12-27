import { useCallback, useEffect, useRef, useState } from "react";

const useSpeechSynthesis = () => {
  const supported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  const [voices, setVoices] = useState([]);
  const [voiceName, setVoiceName] = useState("");
  const [muted, setMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const utteranceRef = useRef(null);

  useEffect(() => {
    if (!supported) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      setVoiceName((prev) => {
        if (prev && list.some((voice) => voice.name === prev)) return prev;
        const preferred =
          list.find((voice) => voice.lang?.toLowerCase().startsWith("en")) ||
          list[0];
        return preferred?.name || "";
      });
    };

    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);

    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      }
    };
  }, [supported]);

  const cancel = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setIsSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text) => {
      if (!supported || muted) return;
      const clean = typeof text === "string" ? text.trim() : "";
      if (!clean) return;

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(clean);
      const availableVoices = window.speechSynthesis.getVoices();
      const voice =
        availableVoices.find((item) => item.name === voiceName) ||
        availableVoices.find((item) =>
          item.lang?.toLowerCase().startsWith("en")
        );

      if (voice) utterance.voice = voice;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        utteranceRef.current = null;
        setIsSpeaking(false);
      };
      utterance.onerror = () => {
        utteranceRef.current = null;
        setIsSpeaking(false);
      };

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [supported, muted, voiceName]
  );

  useEffect(() => {
    if (muted) cancel();
  }, [muted, cancel]);

  useEffect(() => {
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    supported,
    voices,
    voiceName,
    setVoiceName,
    muted,
    setMuted,
    isSpeaking,
    speak,
    cancel,
  };
};

export default useSpeechSynthesis;

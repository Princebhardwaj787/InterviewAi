import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import useSpeechRecognition from "../hooks/useSpeechRecognition.js";
import useSpeechSynthesis from "../hooks/useSpeechSynthesis.js";

// ── Mock SpeechRecognition (not available in jsdom) ─────────────────────

const mockRecognition = {
  start: vi.fn(),
  stop: vi.fn(),
  abort: vi.fn(),
  lang: "",
  continuous: false,
  interimResults: false,
  onresult: null,
  onerror: null,
  onend: null,
  onstart: null,
};

let SpeechRecognitionMock;

const installSpeechRecognition = () => {
  SpeechRecognitionMock = vi.fn(() => mockRecognition);
  Object.defineProperty(window, "SpeechRecognition", {
    writable: true,
    configurable: true,
    value: SpeechRecognitionMock,
  });
};

const uninstallSpeechRecognition = () => {
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
};

const simulateRecognitionEvent = (eventType, eventData = {}) => {
  const handler = mockRecognition[eventType];
  if (handler) handler(eventData);
};

const resetRecognitionMocks = () => {
  mockRecognition.start.mockClear();
  mockRecognition.stop.mockClear();
  mockRecognition.abort.mockClear();
  mockRecognition.onresult = null;
  mockRecognition.onerror = null;
  mockRecognition.onend = null;
  mockRecognition.onstart = null;
};

// ── Mock SpeechSynthesisUtterance (not available in jsdom) ──────────────

class MockSpeechSynthesisUtterance {
  constructor(text) {
    this.text = text;
    this.voice = null;
    this.onstart = null;
    this.onend = null;
    this.onerror = null;
  }
}

Object.defineProperty(window, "SpeechSynthesisUtterance", {
  writable: true,
  configurable: true,
  value: MockSpeechSynthesisUtterance,
});

// ── Mock speechSynthesis (not available in jsdom) ─────────────────────

const mockSpeechSynthesis = {
  speak: vi.fn(),
  cancel: vi.fn(),
  getVoices: vi.fn(() => []),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
};

let originalSpeechSynthesis;

const installSpeechSynthesis = () => {
  originalSpeechSynthesis = window.speechSynthesis;
  Object.defineProperty(window, "speechSynthesis", {
    writable: true,
    configurable: true,
    value: mockSpeechSynthesis,
  });
};

const uninstallSpeechSynthesis = () => {
  if (originalSpeechSynthesis !== undefined) {
    Object.defineProperty(window, "speechSynthesis", {
      writable: true,
      configurable: true,
      value: originalSpeechSynthesis,
    });
  } else {
    delete window.speechSynthesis;
  }
};

const resetSynthesisMocks = () => {
  mockSpeechSynthesis.speak.mockClear();
  mockSpeechSynthesis.cancel.mockClear();
  mockSpeechSynthesis.getVoices.mockClear();
  mockSpeechSynthesis.addEventListener.mockClear();
  mockSpeechSynthesis.removeEventListener.mockClear();
};

// ── Tests ──────────────────────────────────────────────────────────────

describe("useSpeechRecognition", () => {
  beforeEach(() => {
    installSpeechRecognition();
    resetRecognitionMocks();
  });

  afterEach(() => {
    uninstallSpeechRecognition();
  });

  it("isSupported is true when SpeechRecognition exists", () => {
    const { result } = renderHook(() => useSpeechRecognition());
    expect(result.current.isSupported).toBe(true);
  });

  it("isSupported is false when SpeechRecognition does not exist", () => {
    uninstallSpeechRecognition();
    const { result } = renderHook(() => useSpeechRecognition());
    expect(result.current.isSupported).toBe(false);
    installSpeechRecognition();
  });

  it("starts listening and sets isListening via onstart", () => {
    const { result } = renderHook(() => useSpeechRecognition());

    expect(result.current.isListening).toBe(false);

    act(() => {
      result.current.startListening();
    });

    expect(SpeechRecognitionMock).toHaveBeenCalledTimes(1);
    expect(mockRecognition.start).toHaveBeenCalledTimes(1);

    // onstart fires after start() - this sets isListening
    act(() => {
      simulateRecognitionEvent("onstart", {});
    });

    expect(result.current.isListening).toBe(true);
  });

  it("stops listening and nullifies ref", () => {
    const { result } = renderHook(() => useSpeechRecognition());

    act(() => {
      result.current.startListening();
    });
    act(() => {
      simulateRecognitionEvent("onstart", {});
    });

    expect(result.current.isListening).toBe(true);

    act(() => {
      result.current.stopListening();
    });

    expect(mockRecognition.stop).toHaveBeenCalledTimes(1);
    expect(result.current.isListening).toBe(false);
  });

  it("handles permission-denied error without isListening flash", () => {
    const { result } = renderHook(() => useSpeechRecognition());

    act(() => {
      result.current.startListening();
    });

    // Simulate permission denied error. start() may or may not have
    // succeeded, but onstart never fires, so isListening stays false.
    act(() => {
      simulateRecognitionEvent("onerror", { error: "not-allowed" });
    });

    expect(result.current.isListening).toBe(false);
    expect(result.current.error).toBe(
      "Microphone access was denied. Please allow mic permissions."
    );
  });

  it("ignores 'aborted' errors during cleanup", () => {
    const { result } = renderHook(() => useSpeechRecognition());

    act(() => {
      result.current.startListening();
    });
    act(() => {
      simulateRecognitionEvent("onstart", {});
    });

    act(() => {
      result.current.stopListening();
    });

    expect(mockRecognition.abort).not.toHaveBeenCalled();
    expect(result.current.isListening).toBe(false);
    expect(result.current.error).toBe("");
  });

  it("cleans up recognition on unmount", () => {
    const { result, unmount } = renderHook(() => useSpeechRecognition());

    act(() => {
      result.current.startListening();
    });
    act(() => {
      simulateRecognitionEvent("onstart", {});
    });

    unmount();

    expect(mockRecognition.abort).toHaveBeenCalledTimes(1);
  });

  it("calls onTranscript callback on final result", () => {
    const onTranscript = vi.fn();
    const { result } = renderHook(() =>
      useSpeechRecognition({ onTranscript })
    );

    act(() => {
      result.current.startListening();
    });

    act(() => {
      simulateRecognitionEvent("onresult", {
        resultIndex: 0,
        results: [
          {
            isFinal: true,
            0: { transcript: "Hello world" },
          },
        ],
      });
    });

    expect(onTranscript).toHaveBeenCalledWith("Hello world");
  });
});

describe("useSpeechSynthesis", () => {
  beforeEach(() => {
    installSpeechSynthesis();
    resetSynthesisMocks();
  });

  afterEach(() => {
    uninstallSpeechSynthesis();
  });

  it("supported is true when speechSynthesis exists", () => {
    const { result } = renderHook(() => useSpeechSynthesis());
    expect(result.current.supported).toBe(true);
  });

  it("supported is false when speechSynthesis does not exist", () => {
    uninstallSpeechSynthesis();
    const { result } = renderHook(() => useSpeechSynthesis());
    expect(result.current.supported).toBe(false);
    installSpeechSynthesis();
  });

  it("speaks text and sets isSpeaking", () => {
    const { result } = renderHook(() => useSpeechSynthesis());

    expect(result.current.isSpeaking).toBe(false);

    act(() => {
      result.current.speak("Hello world");
    });

    expect(mockSpeechSynthesis.speak).toHaveBeenCalledTimes(1);
    const utterance = mockSpeechSynthesis.speak.mock.calls[0][0];
    expect(utterance.text).toBe("Hello world");

    act(() => {
      utterance.onstart();
    });

    expect(result.current.isSpeaking).toBe(true);
  });

  it("cancels speech and resets isSpeaking", () => {
    const { result } = renderHook(() => useSpeechSynthesis());

    act(() => {
      result.current.speak("Hello world");
    });
    act(() => {
      mockSpeechSynthesis.speak.mock.calls[0][0].onstart();
    });

    expect(result.current.isSpeaking).toBe(true);

    act(() => {
      result.current.cancel();
    });

    expect(mockSpeechSynthesis.cancel).toHaveBeenCalledTimes(2); // once by speak(), once by cancel()
    expect(result.current.isSpeaking).toBe(false);
  });

  it("cancels speech on unmount", () => {
    const { result, unmount } = renderHook(() => useSpeechSynthesis());

    act(() => {
      result.current.speak("Hello world");
    });

    unmount();

    expect(mockSpeechSynthesis.cancel).toHaveBeenCalledTimes(2); // once by speak(), once by cleanup
  });

  it("cancels speech when muted", () => {
    const { result } = renderHook(() => useSpeechSynthesis());

    act(() => {
      result.current.speak("Hello world");
    });

    act(() => {
      result.current.setMuted(true);
    });

    expect(mockSpeechSynthesis.cancel).toHaveBeenCalledTimes(2); // once by speak(), once by muted effect
    expect(result.current.muted).toBe(true);
  });

  it("loads voices on mount and on voiceschanged", () => {
    const { result } = renderHook(() => useSpeechSynthesis());

    expect(mockSpeechSynthesis.addEventListener).toHaveBeenCalledWith(
      "voiceschanged",
      expect.any(Function)
    );
  });
});

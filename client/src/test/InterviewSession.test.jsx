import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import InterviewSession from "../pages/InterviewSession.jsx";

// Mock api
vi.mock("../services/api.js", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

// Mock useGamification
vi.mock("../context/GamificationContext.jsx", () => ({
  useGamification: () => ({
    celebrate: vi.fn(),
  }),
}));

// Mock speech recognition hook
vi.mock("../hooks/useSpeechRecognition.js", () => ({
  default: () => ({
    isSupported: false,
    isListening: false,
    error: null,
    toggleListening: vi.fn(),
    stopListening: vi.fn(),
    clearError: vi.fn(),
  }),
}));

import api from "../services/api.js";

describe("InterviewSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({
      data: {
        data: {
          interview: {
            _id: "123",
            role: "frontend",
            difficulty: "easy",
            questions: [
              {
                _id: "q1",
                text: "What is JavaScript?",
                type: "theory",
                topic: "JavaScript",
              },
            ],
            status: "in_progress",
            targetCount: 1,
            mode: "standard",
          },
          answers: [],
        },
      },
    });
  });

  it("shows loading skeleton initially", () => {
    render(
      <MemoryRouter initialEntries={["/interviews/123"]}>
        <Routes>
          <Route path="/interviews/:id" element={<InterviewSession />} />
        </Routes>
      </MemoryRouter>
    );
    // The loading state shows a skeleton - check for some loading indicator
    expect(document.querySelector(".animate-pulse")).toBeTruthy();
  });

  it("renders the question after loading", async () => {
    render(
      <MemoryRouter initialEntries={["/interviews/123"]}>
        <Routes>
          <Route path="/interviews/:id" element={<InterviewSession />} />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText(/what is javascript/i)).toBeInTheDocument();
    });
  });

  it("shows the timer", async () => {
    render(
      <MemoryRouter initialEntries={["/interviews/123"]}>
        <Routes>
          <Route path="/interviews/:id" element={<InterviewSession />} />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText(/02:00/i)).toBeInTheDocument();
    });
  });
});
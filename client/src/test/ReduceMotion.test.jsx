import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import React from "react";
import { useReduceMotion } from "../animation/useReduceMotion.js";
import { reducedVariants } from "../animation/motion-config.js";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

const TestComp = () => {
  const { reduced, setReduced } = useReduceMotion();
  return (
    <div>
      <span data-testid="reduced">{String(reduced)}</span>
      <button onClick={() => setReduced(true)}>enable</button>
      <button onClick={() => setReduced(false)}>disable</button>
    </div>
  );
};

describe("useReduceMotion", () => {
  it("defaults to false when nothing stored and OS allows motion", () => {
    render(<TestComp />);
    expect(screen.getByTestId("reduced").textContent).toBe("false");
  });

  it("persists enable to localStorage and reflects after re-render", () => {
    render(<TestComp />);
    fireEvent.click(screen.getByRole("button", { name: "enable" }));
    expect(screen.getByTestId("reduced").textContent).toBe("true");
    expect(localStorage.getItem("interviewai_reduce_effects")).toBe("true");
  });

  it("restores persisted enable on mount", () => {
    localStorage.setItem("interviewai_reduce_effects", "true");
    render(<TestComp />);
    expect(screen.getByTestId("reduced").textContent).toBe("true");
  });

  it("persists disable to localStorage", () => {
    localStorage.setItem("interviewai_reduce_effects", "true");
    render(<TestComp />);
    fireEvent.click(screen.getByRole("button", { name: "disable" }));
    expect(screen.getByTestId("reduced").textContent).toBe("false");
    expect(localStorage.getItem("interviewai_reduce_effects")).toBe("false");
  });
});

describe("reducedVariants", () => {
  it("collapses transforms when reduced is true", () => {
    const variants = {
      hidden: { opacity: 0, y: 40, scale: 0.9 },
      visible: { opacity: 1, y: 0, scale: 1 },
    };
    const out = reducedVariants(variants, true);
    expect(out.hidden.y).toBe(0);
    expect(out.hidden.scale).toBe(1);
    expect(out.hidden.opacity).toBe(0);
    expect(out.visible.transition.duration).toBe(0.01);
  });

  it("leaves transforms intact when reduced is false", () => {
    const variants = {
      hidden: { opacity: 0, y: 40 },
      visible: { opacity: 1, y: 0 },
    };
    const out = reducedVariants(variants, false);
    expect(out.hidden.y).toBe(40);
  });
});

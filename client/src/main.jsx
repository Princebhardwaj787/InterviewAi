import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import "./register.js";
import { LenisScroll } from "./animation/LenisScroll.jsx";

createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <LenisScroll>
      <App />
    </LenisScroll>
  </ErrorBoundary>
);

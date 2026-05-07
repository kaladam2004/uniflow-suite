import "@/i18n";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Force light theme — dark mode disabled system-wide
if (typeof document !== "undefined") {
  document.documentElement.classList.remove("dark");
  document.documentElement.classList.add("light");
  document.documentElement.style.colorScheme = "light";
}

createRoot(document.getElementById("root")!).render(<App />);

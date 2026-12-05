import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import App from "./App";
import { iniciarServiceWorker } from "./app/atualizacao";
// Andika (SIL OFL): fonte para alfabetização — o "I" (maiúsculo) e o "l" (minúsculo) são DIFERENTES.
import "@fontsource/andika/latin-400.css";
import "@fontsource/andika/latin-700.css";
import "./index.css";

iniciarServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Respeita "reduzir movimento" do aparelho (acessibilidade e testes estáveis) */}
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
);

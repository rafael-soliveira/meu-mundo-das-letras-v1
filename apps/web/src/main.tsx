import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import App from "./App";
import { iniciarServiceWorker } from "./app/atualizacao";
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

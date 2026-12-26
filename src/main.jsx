import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./features/auth/AuthProvider";
import "./index.css";

// Tras un despliegue, una pestaña abierta pide páginas de la versión anterior,
// que ya no existen: se recarga para tomar la nueva. Como mucho una vez por
// minuto, para no recargar en bucle si el servidor no responde.
window.addEventListener("vite:preloadError", (evento) => {
  const ultima = Number(sessionStorage.getItem("recarga_por_version")) || 0;
  if (Date.now() - ultima < 60_000) return;
  sessionStorage.setItem("recarga_por_version", String(Date.now()));
  evento.preventDefault();
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

import { Application } from "./app/Application";

declare global {
  interface Window {
    __portoApp?: Application;
  }
}

function fatal(msg: string, err?: unknown): void {
  const el = document.createElement("div");
  el.className = "fatal-error";
  el.innerHTML = `<strong>Falha na inicialização</strong><br>${msg}<br><small>${err ? String(err) : ""}</small>`;
  document.body.appendChild(el);
}

function boot(): void {
  const container = document.getElementById("viewport");
  if (!container) {
    fatal("Elemento #viewport não encontrado.");
    return;
  }
  try {
    const app = Application.bootstrap(container);
    window.__portoApp = app;
  } catch (err) {
    console.error(err);
    fatal("Erro ao iniciar a aplicação 3D.", err);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
import * as THREE from "three";
import { EventBus } from "../core/EventBus";
import { SelectableInfo } from "../core/InteractionManager";

/**
 * Painel de informações do objeto selecionado
 * (seção 15.2 do memorial).
 */
export class ObjectInspector {
  private el: HTMLElement;

  constructor(bus: EventBus) {
    this.el = document.getElementById("inspector")!;
    this.el.hidden = true;
    bus.on("OBJECT_SELECTED", (obj) => this.show(obj as THREE.Object3D));
    bus.on("OBJECT_DESELECTED", () => this.hide());
  }

  show(obj: THREE.Object3D | null): void {
    if (!obj) return this.hide();
    const info = obj.userData.selectable as SelectableInfo | undefined;
    if (!info) return this.hide();
    const details = info.details();
    this.el.hidden = false;
    this.el.innerHTML = `
      <h3>${info.name}</h3>
      <p class="kind">${info.kind}</p>
      <dl>${details.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
      <div class="btn-row inspector-actions"></div>
    `;
    const actions = this.el.querySelector(".inspector-actions")!;
    actions.appendChild(this.action("Centralizar câmera", () => {
      window.dispatchEvent(new CustomEvent("porto:focus"));
    }));
    actions.appendChild(this.action("Fechar", () => this.hide()));
  }

  hide(): void {
    this.el.hidden = true;
  }

  private action(label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }
}
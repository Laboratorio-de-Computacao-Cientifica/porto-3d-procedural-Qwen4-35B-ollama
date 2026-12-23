/** Painel de ajuda com atalhos de teclado (seção 22). */
export class HelpPanel {
  private el: HTMLElement;

  constructor() {
    this.el = document.getElementById("help-panel")!;
    this.el.hidden = true;
    this.el.innerHTML = `
      <h3>Atalhos</h3>
      <table>
        <tr><td><kbd>Espaço</kbd></td><td>Pausar / retomar</td></tr>
        <tr><td><kbd>1</kbd>–<kbd>4</kbd></td><td>Orbital, aérea, isométrica, cinematográfica</td></tr>
        <tr><td><kbd>F</kbd></td><td>Centralizar seleção</td></tr>
        <tr><td><kbd>R</kbd></td><td>Restaurar câmera orbital</td></tr>
        <tr><td><kbd>H</kbd></td><td>Mostrar/ocultar esta ajuda</td></tr>
        <tr><td><kbd>Esc</kbd></td><td>Cancelar seleção / sair do modo cinematográfico</td></tr>
        <tr><td>Arrastar (botão esq.)</td><td>Rotacionar câmera</td></tr>
        <tr><td>Scroll</td><td>Zoom</td></tr>
        <tr><td>Arrastar (botão dir.)</td><td>Deslocar câmera</td></tr>
        <tr><td>Clique / duplo clique</td><td>Selecionar / centralizar objeto</td></tr>
      </table>
    `;
  }

  toggle(): void {
    this.el.hidden = !this.el.hidden;
  }
}
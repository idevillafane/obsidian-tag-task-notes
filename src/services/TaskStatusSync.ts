import { App, TFile, parseYaml, stringifyYaml } from "obsidian";

/**
 * Servicio para sincronizar el estado de checkboxes en TTN con task-status en frontmatter
 */
export class TaskStatusSync {
  private app: App;
  private updating: Set<string> = new Set(); // Previene loops infinitos

  constructor(app: App) {
    this.app = app;
  }

  /**
   * Verifica si un archivo está siendo actualizado actualmente
   */
  private isUpdating(filePath: string): boolean {
    return this.updating.has(filePath);
  }

  /**
   * Marca un archivo como "en actualización"
   */
  private setUpdating(filePath: string, updating: boolean) {
    if (updating) {
      this.updating.add(filePath);
    } else {
      this.updating.delete(filePath);
    }
  }

  /**
   * Extrae el timestamp del wikilink en una línea TTN
   * Formato: - [ ] #tag [[timestamp|text]] o - [x] #tag [[timestamp|text]]
   */
  private extractTimestampFromLine(line: string): string | null {
    const match = line.match(/\[\[(\d{12})\|/);
    return match ? match[1] : null;
  }

  /**
   * Encuentra el archivo correspondiente al timestamp
   */
  private async findFileByTimestamp(timestamp: string): Promise<TFile | null> {
    const fileName = `${timestamp}.md`;
    const files = this.app.vault.getMarkdownFiles();

    for (const file of files) {
      if (file.name === fileName) {
        return file;
      }
    }

    return null;
  }

  /**
   * Actualiza el task-status en el frontmatter de un archivo
   */
  async updateTaskStatusInFile(file: TFile, checked: boolean): Promise<void> {
    // Prevenir loop: si ya estamos actualizando este archivo, salir
    if (this.isUpdating(file.path)) {
      return;
    }

    const content = await this.app.vault.read(file);

    // Extraer frontmatter
    const frontmatterMatch = content.match(
      /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/,
    );

    if (!frontmatterMatch) {
      return;
    }

    const frontmatterText = frontmatterMatch[1];
    const bodyContent = frontmatterMatch[2];

    // Parse YAML
    let frontmatter: any;
    try {
      frontmatter = parseYaml(frontmatterText);
    } catch (e) {
      console.error("Error parsing frontmatter:", e);
      return;
    }

    // Si el valor ya es el correcto, no hacer nada
    if (frontmatter["task-status"] === checked) {
      return;
    }

    // Marcar como actualizando
    this.setUpdating(file.path, true);

    try {
      // Actualizar task-status
      frontmatter["task-status"] = checked;

      // Reconstruir contenido
      const newFrontmatter = stringifyYaml(frontmatter).trim();
      const newContent = `---\n${newFrontmatter}\n---\n${bodyContent}`;

      await this.app.vault.modify(file, newContent);
    } finally {
      // Siempre desmarcar, incluso si hubo error
      setTimeout(() => this.setUpdating(file.path, false), 100);
    }
  }

  /**
   * Actualiza el checkbox en la línea TTN del archivo parent
   */
  async updateCheckboxInParent(
    parentPath: string,
    timestamp: string,
    checked: boolean,
  ): Promise<void> {
    // Prevenir loop: si ya estamos actualizando este archivo, salir
    if (this.isUpdating(parentPath)) {
      return;
    }

    const parentFile = this.app.vault.getAbstractFileByPath(parentPath);

    if (!(parentFile instanceof TFile)) {
      return;
    }

    const content = await this.app.vault.read(parentFile);
    const lines = content.split("\n");

    // Buscar la línea con el timestamp
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineTimestamp = this.extractTimestampFromLine(line);

      if (lineTimestamp === timestamp) {
        // Verificar si el checkbox ya está en el estado correcto
        const currentChecked = /^- \[x\]/.test(line);
        if (currentChecked === checked) {
          return; // Ya está correcto, no hacer nada
        }

        // Marcar como actualizando
        this.setUpdating(parentPath, true);

        try {
          // Actualizar el checkbox
          if (checked) {
            lines[i] = line.replace(/^- \[ \]/, "- [x]");
          } else {
            lines[i] = line.replace(/^- \[x\]/, "- [ ]");
          }

          const newContent = lines.join("\n");
          await this.app.vault.modify(parentFile, newContent);
        } finally {
          // Siempre desmarcar, incluso si hubo error
          setTimeout(() => this.setUpdating(parentPath, false), 100);
        }
        return;
      }
    }
  }

  /**
   * Maneja el cambio de checkbox en una línea TTN
   * Se llama cuando el usuario marca/desmarca un checkbox
   */
  async handleCheckboxChange(
    file: TFile,
    line: number,
    checked: boolean,
  ): Promise<void> {
    const content = await this.app.vault.read(file);
    const lines = content.split("\n");

    if (line >= lines.length) {
      return;
    }

    const lineContent = lines[line];
    const timestamp = this.extractTimestampFromLine(lineContent);

    if (!timestamp) {
      return;
    }

    // Buscar el archivo vinculado
    const linkedFile = await this.findFileByTimestamp(timestamp);

    if (linkedFile) {
      await this.updateTaskStatusInFile(linkedFile, checked);
    }
  }

  /**
   * Maneja el cambio de task-status en el frontmatter
   * Se llama cuando el usuario cambia la propiedad en el frontmatter
   */
  async handleTaskStatusChange(
    file: TFile,
    taskStatus: boolean,
  ): Promise<void> {
    const content = await this.app.vault.read(file);

    // Extraer frontmatter para obtener parent
    const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);

    if (!frontmatterMatch) {
      return;
    }

    let frontmatter: any;
    try {
      frontmatter = parseYaml(frontmatterMatch[1]);
    } catch (e) {
      return;
    }

    const parent = frontmatter.parent;

    if (!parent) {
      return;
    }

    // Extraer el path del wikilink [[path]]
    const parentMatch = parent.match(/\[\[([^\]]+)\]\]/);

    if (!parentMatch) {
      return;
    }

    const parentPath = parentMatch[1];

    // El timestamp es el nombre del archivo sin extensión
    const timestamp = file.basename;

    await this.updateCheckboxInParent(parentPath, timestamp, taskStatus);
  }
}

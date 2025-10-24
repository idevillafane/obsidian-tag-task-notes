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
   * Extrae el nombre del archivo (sin extensión) del wikilink en una línea TTN
   * Formato antiguo: - [ ] #tag [[timestamp|text]]
   * Formato nuevo: - [ ] #tag [[Title (timestamp)|text]]
   */
  private extractFileNameFromLine(line: string): string | null {
    // Try new format first: [[Title (timestamp)|text]]
    const newFormatMatch = line.match(/\[\[([^\]]+?)\s*\([^)]+\)\|/);
    if (newFormatMatch) {
      return newFormatMatch[0].match(/\[\[([^\]|]+)/)?.[1] || null;
    }

    // Fallback to old format: [[timestamp|text]]
    const oldFormatMatch = line.match(/\[\[(\d{12})\|/);
    return oldFormatMatch ? oldFormatMatch[1] : null;
  }

  /**
   * Encuentra el archivo correspondiente al nombre (con o sin timestamp)
   */
  private async findFileByName(fileName: string): Promise<TFile | null> {
    // Add .md extension if not present
    const fullFileName = fileName.endsWith(".md") ? fileName : `${fileName}.md`;
    const files = this.app.vault.getMarkdownFiles();

    for (const file of files) {
      if (file.name === fullFileName) {
        return file;
      }
    }

    return null;
  }

  /**
   * Verifica si un archivo es una task-note (tiene category: "tag-task-note")
   */
  private async isTaskNote(file: TFile): Promise<boolean> {
    const content = await this.app.vault.read(file);
    const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);

    if (!frontmatterMatch) {
      return false;
    }

    let frontmatter: any;
    try {
      frontmatter = parseYaml(frontmatterMatch[1]);
    } catch (e) {
      return false;
    }

    return frontmatter.category === "tag-task-note";
  }

  /**
   * Actualiza el done status en el frontmatter de un archivo (solo para task-notes)
   */
  async updateTaskStatusInFile(file: TFile, checked: boolean): Promise<void> {
    // Verificar que sea una task-note
    if (!(await this.isTaskNote(file))) {
      return;
    }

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
    if (frontmatter["done"] === checked) {
      return;
    }

    // Marcar como actualizando
    this.setUpdating(file.path, true);

    try {
      // Actualizar done status
      frontmatter["done"] = checked;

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
   * Actualiza el checkbox en la línea TTN del archivo parent (solo para task-notes)
   */
  async updateCheckboxInParent(
    parentPath: string,
    fileName: string,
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

    // Buscar la línea con el nombre de archivo
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineFileName = this.extractFileNameFromLine(line);

      if (lineFileName === fileName) {
        // Solo procesar si es una línea con checkbox (task-note)
        if (!/^- \[([ x])\]/.test(line)) {
          return; // No es una task line, es una project note
        }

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
   * Maneja el cambio de checkbox en una línea TTN (solo para task-notes)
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

    // Solo procesar líneas con checkbox (task-notes)
    if (!/^- \[([ x])\]/.test(lineContent)) {
      return;
    }

    const fileName = this.extractFileNameFromLine(lineContent);

    if (!fileName) {
      return;
    }

    // Buscar el archivo vinculado
    const linkedFile = await this.findFileByName(fileName);

    if (linkedFile) {
      await this.updateTaskStatusInFile(linkedFile, checked);
    }
  }

  /**
   * Maneja el cambio de done status en el frontmatter (solo para task-notes)
   * Se llama cuando el usuario cambia la propiedad done en el frontmatter
   */
  async handleTaskStatusChange(
    file: TFile,
    doneStatus: boolean,
  ): Promise<void> {
    // Verificar que sea una task-note
    if (!(await this.isTaskNote(file))) {
      return;
    }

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

    // El nombre del archivo sin extensión (puede ser "Title (timestamp)" o solo "timestamp")
    const fileName = file.basename;

    await this.updateCheckboxInParent(parentPath, fileName, doneStatus);
  }
}

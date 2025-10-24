import { App, Editor, MarkdownView, Notice, TFile, TFolder } from "obsidian";
import { PluginSettings, NoteType } from "../settings/Settings";
import { TaskNoteModal } from "../ui/TaskNoteModal";
import { TemplateProcessor } from "../services/template/TemplateProcessor";
import { FrontmatterBuilder } from "../services/template/FrontmatterBuilder";
import { EmojiTagBuilder } from "../services/template/EmojiTagBuilder";

export class TaskNoteCreator {
  private app: App;
  private settings: PluginSettings;
  private emojiMap: Map<string, string>;

  // Specialized services
  private templateProcessor: TemplateProcessor;
  private frontmatterBuilder: FrontmatterBuilder;
  private emojiTagBuilder: EmojiTagBuilder;

  constructor(
    app: App,
    settings: PluginSettings,
    emojiMap: Map<string, string>,
  ) {
    this.app = app;
    this.settings = settings;
    this.emojiMap = emojiMap;

    // Initialize specialized services
    this.templateProcessor = new TemplateProcessor(app);
    this.frontmatterBuilder = new FrontmatterBuilder(
      this.templateProcessor,
      settings,
    );
    this.emojiTagBuilder = new EmojiTagBuilder(
      emojiMap,
      settings.enableEmojiTags,
    );
  }

  /**
   * Generate a timestamp in YYMMDDHHmmss format
   */
  private generateTimestamp(): string {
    const now = window.moment();
    return now.format("YYMMDDHHmmss");
  }

  /**
   * Get the path of the current file where the cursor is
   */
  private getCurrentNotePath(): string {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view || !view.file) return "";
    return view.file.path;
  }

  /**
   * Create folders recursively, handling case-insensitive duplicates
   */
  private async createFoldersRecursively(
    pathComponents: string[],
  ): Promise<string[]> {
    const finalComponents = [...pathComponents];

    for (let i = 1; i <= pathComponents.length; i++) {
      const partialPath = pathComponents.slice(0, i).join("/");
      if (!partialPath) continue;

      const existingFolder = this.app.vault.getAbstractFileByPath(partialPath);
      if (existingFolder instanceof TFolder) {
        continue;
      }

      const parentPath = pathComponents.slice(0, i - 1).join("/");
      const folderName = pathComponents[i - 1];
      const parent = parentPath
        ? this.app.vault.getAbstractFileByPath(parentPath)
        : this.app.vault.getRoot();

      if (parent instanceof TFolder) {
        const existingChild = parent.children.find(
          (child) =>
            child instanceof TFolder &&
            child.name.toLowerCase() === folderName.toLowerCase(),
        );

        if (!existingChild) {
          await this.app.vault.createFolder(partialPath);
        } else {
          finalComponents[i - 1] = existingChild.name;
        }
      }
    }

    return finalComponents;
  }

  /**
   * Load template content from file
   */
  private async loadTemplateContent(): Promise<string> {
    if (!this.settings.useTemplate || !this.settings.templatePath) {
      return "";
    }

    let templatePath = this.settings.templatePath;
    if (!templatePath.endsWith(".md")) {
      templatePath += ".md";
    }

    const templateFile = this.app.vault.getAbstractFileByPath(templatePath);

    if (templateFile instanceof TFile) {
      return await this.app.vault.read(templateFile);
    }

    return "";
  }

  /**
   * Main method: Create a note from a task line or regular item
   */
  async createNoteFromTask(editor: Editor): Promise<void> {
    const cursor = editor.getCursor();
    const line = editor.getLine(cursor.line);

    // Try to match task line (with checkbox)
    const taskMatch = line.match(/^- \[ \] (.+)$/);
    // Try to match regular item (without checkbox)
    const itemMatch = line.match(/^- (.+)$/);

    let noteType: NoteType;
    let itemText: string;

    if (taskMatch) {
      // It's a task note
      noteType = "task-note";
      itemText = taskMatch[1].trim();
    } else if (itemMatch && !line.includes("[ ]")) {
      // It's a project note (regular item without checkbox)
      noteType = "project-note";
      itemText = itemMatch[1].trim();
    } else {
      new Notice("Cursor is not on a task or item line");
      return;
    }

    if (!itemText) {
      new Notice("Item is empty");
      return;
    }

    const parentNotePath = this.getCurrentNotePath();

    const modal = new TaskNoteModal(
      this.app,
      this.settings.noteFolder,
      this.settings,
      this.emojiMap,
      itemText,
      noteType === "task-note",
      async (title, area, subarea, project) => {
        await this.createNote(
          title,
          parentNotePath,
          area,
          subarea,
          project,
          noteType,
          editor,
          cursor.line,
        );
      },
    );

    modal.open();
  }

  /**
   * Create the actual note file
   */
  private async createNote(
    taskText: string,
    parentNotePath: string,
    area: string,
    subarea: string,
    project: string,
    noteType: NoteType,
    editor: Editor,
    lineNumber: number,
  ): Promise<void> {
    try {
      // Build folder path
      const folderPath = this.settings.noteFolder;
      const pathComponents = [folderPath, area, subarea, project].filter(
        (p) => p,
      );

      // Create folders
      const finalComponents =
        await this.createFoldersRecursively(pathComponents);
      const finalFolderPath = finalComponents.join("/");

      // Generate timestamp and file path
      const timestamp = this.generateTimestamp();
      // Format based on settings: "Title (TIMESTAMP).md" or "Title.md"
      const fileName = this.settings.includeTimestampInTitle
        ? `${taskText} (${timestamp}).md`
        : `${taskText}.md`;
      const finalFilePath = finalFolderPath
        ? `${finalFolderPath}/${fileName}`
        : fileName;

      // Build tag
      const relevantComponents = finalComponents.slice(folderPath ? 1 : 0);
      const tag = this.emojiTagBuilder.buildTag(relevantComponents);

      // Load template and generate content
      const templateContent = await this.loadTemplateContent();
      const fileNameWithoutExt = fileName.replace(/\.md$/, "");
      const content = this.frontmatterBuilder.generateNoteContent(
        taskText,
        tag,
        parentNotePath,
        fileNameWithoutExt,
        templateContent,
        noteType,
      );

      // Create file
      const file = await this.app.vault.create(finalFilePath, content);

      // Update line based on note type
      let newLine: string;
      const linkName = this.settings.includeTimestampInTitle
        ? `${taskText} (${timestamp})`
        : taskText;

      if (noteType === "task-note") {
        // Task note: - [ ] tag [[linkName|Title]]
        newLine = `- [ ] ${tag} [[${linkName}|${taskText}]]`;
      } else {
        // Project note: - tag [[linkName|Title]]
        newLine = `- ${tag} [[${linkName}|${taskText}]]`;
      }
      editor.setLine(lineNumber, newLine);

      // Open file
      await this.app.workspace.getLeaf().openFile(file);
      new Notice(`Note created: ${fileName}`);
    } catch (error) {
      new Notice(`Error creating note: ${error.message}`);
    }
  }
}

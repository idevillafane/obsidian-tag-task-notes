import { App, Editor, MarkdownView, Notice, TFile, TFolder } from "obsidian";
import { PluginSettings } from "../settings/Settings";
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
    this.frontmatterBuilder = new FrontmatterBuilder(this.templateProcessor);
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
   * Main method: Create a note from a task line
   */
  async createNoteFromTask(editor: Editor): Promise<void> {
    const cursor = editor.getCursor();
    const line = editor.getLine(cursor.line);

    const taskMatch = line.match(/^- \[ \] (.+)$/);
    if (!taskMatch) {
      new Notice("Cursor is not on a task line");
      return;
    }

    const taskText = taskMatch[1].trim();
    if (!taskText) {
      new Notice("Task is empty");
      return;
    }

    const parentNotePath = this.getCurrentNotePath();

    const modal = new TaskNoteModal(
      this.app,
      this.settings.noteFolder,
      this.settings,
      this.emojiMap,
      async (area, subarea, project) => {
        await this.createNote(
          taskText,
          parentNotePath,
          area,
          subarea,
          project,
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
      const fileName = `${timestamp}.md`;
      const finalFilePath = finalFolderPath
        ? `${finalFolderPath}/${fileName}`
        : fileName;

      // Build tag
      const relevantComponents = finalComponents.slice(folderPath ? 1 : 0);
      const tag = this.emojiTagBuilder.buildTag(relevantComponents);

      // Load template and generate content
      const templateContent = await this.loadTemplateContent();
      const content = this.frontmatterBuilder.generateNoteContent(
        taskText,
        tag,
        parentNotePath,
        templateContent,
      );

      // Create file
      const file = await this.app.vault.create(finalFilePath, content);

      // Update task line
      const newLine = `- [ ] ${tag} [[${timestamp}|${taskText}]]`;
      editor.setLine(lineNumber, newLine);

      // Open file
      await this.app.workspace.getLeaf().openFile(file);
      new Notice(`Note created: ${fileName}`);
    } catch (error) {
      new Notice(`Error creating note: ${error.message}`);
    }
  }
}

import { App, Notice, TFile, TFolder } from "obsidian";
import { PluginSettings, NoteType } from "../settings/Settings";
import { IndependentNoteModal } from "../ui/IndependentNoteModal";
import { TemplateProcessor } from "../services/template/TemplateProcessor";
import { FrontmatterBuilder } from "../services/template/FrontmatterBuilder";
import { EmojiTagBuilder } from "../services/template/EmojiTagBuilder";
import { TaskInserter } from "../services/TaskInserter";

export class IndependentNoteCreator {
  private app: App;
  private settings: PluginSettings;
  private emojiMap: Map<string, string>;

  // Specialized services
  private templateProcessor: TemplateProcessor;
  private frontmatterBuilder: FrontmatterBuilder;
  private emojiTagBuilder: EmojiTagBuilder;
  private taskInserter: TaskInserter;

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
    this.taskInserter = new TaskInserter(app);
  }

  /**
   * Generate a timestamp in YYMMDDHHmmss format
   */
  private generateTimestamp(): string {
    const now = window.moment();
    return now.format("YYMMDDHHmmss");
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
   * Main method: Show modal to create an independent note
   */
  async createIndependentNote(): Promise<void> {
    const modal = new IndependentNoteModal(
      this.app,
      this.settings.noteFolder,
      this.settings,
      this.emojiMap,
      async (title, parentNote, area, subarea, project, noteType) => {
        await this.createNote(
          title,
          parentNote,
          area,
          subarea,
          project,
          noteType,
        );
      },
    );

    modal.open();
  }

  /**
   * Create the actual note file
   */
  private async createNote(
    title: string,
    parentNotePath: string,
    area: string,
    subarea: string,
    project: string,
    noteType: NoteType,
  ): Promise<void> {
    try {
      // parentNotePath is already set by the modal (either user-selected or pre-filled with daily note)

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
        ? `${title} (${timestamp}).md`
        : `${title}.md`;
      const finalFilePath = finalFolderPath
        ? `${finalFolderPath}/${fileName}`
        : fileName;

      // Build tag
      const relevantComponents = finalComponents.slice(folderPath ? 1 : 0);
      const tag = this.emojiTagBuilder.buildTag(relevantComponents);

      // Load template and generate content
      const templateContent = await this.loadTemplateContent();
      const fileNameWithoutExt = fileName.replace(/\.md$/, "");

      // Check if we're using a daily note as parent
      const isFromDailyNote = this.settings.useDailyNoteAsParent;

      const content = this.frontmatterBuilder.generateNoteContent(
        title,
        tag,
        parentNotePath,
        fileNameWithoutExt,
        templateContent,
        noteType,
        isFromDailyNote,
      );

      // Create file
      const file = await this.app.vault.create(finalFilePath, content);

      // Create task/item line based on note type
      let itemLine: string;
      const linkName = this.settings.includeTimestampInTitle
        ? `${title} (${timestamp})`
        : title;

      if (noteType === "task-note") {
        // Task note: - [ ] tag [[linkName|Title]]
        itemLine = `- [ ] ${tag} [[${linkName}|${title}]]`;
      } else {
        // Project note: - tag [[linkName|Title]]
        itemLine = `- ${tag} [[${linkName}|${title}]]`;
      }

      // Insert task/item in parent note
      const inserted = await this.taskInserter.insertTask(
        parentNotePath,
        itemLine,
        this.settings.taskInsertPosition,
        this.settings.taskInsertHeading,
      );

      // Open file
      await this.app.workspace.getLeaf().openFile(file);

      if (inserted) {
        new Notice(`Note created: ${fileName}`);
      } else {
        new Notice(`Note created but failed to add to parent: ${fileName}`);
      }
    } catch (error) {
      new Notice(`Error creating note: ${error.message}`);
    }
  }
}

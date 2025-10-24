import { TemplateProcessor } from "./TemplateProcessor";
import { NoteType, PluginSettings } from "../../settings/Settings";

/**
 * Service for building and merging frontmatter
 */
export class FrontmatterBuilder {
  private templateProcessor: TemplateProcessor;
  private settings: PluginSettings;

  constructor(templateProcessor: TemplateProcessor, settings: PluginSettings) {
    this.templateProcessor = templateProcessor;
    this.settings = settings;
  }

  /**
   * Format the current date/time for frontmatter fields
   */
  private formatDateTime(includeTime: boolean = true): string {
    const now = window.moment();

    if (this.settings.customizeDateTimeFormat) {
      if (includeTime) {
        // Return date + time
        return now.format(
          `${this.settings.customDateFormat} ${this.settings.customTimeFormat}`,
        );
      } else {
        // Return only date
        return now.format(this.settings.customDateFormat);
      }
    } else {
      // Default format (legacy behavior)
      if (includeTime) {
        return now.format("DD/MM/YYYY HH:mm");
      }
      return now.format("DD/MM/YYYY");
    }
  }

  /**
   * Format the current time only
   */
  private formatTime(): string {
    const now = window.moment();
    if (this.settings.customizeDateTimeFormat) {
      return now.format(this.settings.customTimeFormat);
    }
    return now.format("HH:mm");
  }

  /**
   * Build required frontmatter properties (common logic)
   */
  private buildRequiredProperties(
    taskText: string,
    tag: string,
    parentPath: string,
    noteType: NoteType,
    fileName: string,
    isFromDailyNote: boolean = false,
  ): string[] {
    const lines: string[] = [];

    // Title
    lines.push(`title: ${taskText}`);

    // Tags
    const tagWithoutHash = tag.startsWith("#") ? tag.slice(1) : tag;
    lines.push(`tags:`);
    lines.push(`  - ${tagWithoutHash}`);

    // Self-reference
    lines.push(`self: "[[${fileName}|📋]]"`);

    // Parent (conditional)
    const shouldSkipParent =
      isFromDailyNote && this.settings.skipParentFromDailyNote;
    if (parentPath && !shouldSkipParent) {
      lines.push(`parent: "[[${parentPath}]]"`);
    }

    // Category based on note type
    if (noteType === "task-note") {
      lines.push(`category: "tag-task-note"`);
    } else {
      lines.push(`category: "tag-project-note"`);
    }

    // Created timestamp (date only)
    lines.push(`created: ${this.formatDateTime(false)}`);

    // Task-specific fields for task-notes
    if (noteType === "task-note") {
      // start and due include date + time
      lines.push(`start:`);
      lines.push(`due:`);
      lines.push(`done: false`);
    }

    return lines;
  }

  /**
   * Generate basic frontmatter without template
   */
  generateBasicFrontmatter(
    taskText: string,
    tag: string,
    parentPath: string,
    noteType: NoteType,
    fileName: string,
    isFromDailyNote: boolean = false,
  ): string {
    const lines = ["---"];

    // Add all required properties
    const properties = this.buildRequiredProperties(
      taskText,
      tag,
      parentPath,
      noteType,
      fileName,
      isFromDailyNote,
    );
    lines.push(...properties);

    lines.push("---");
    lines.push("");

    return lines.join("\n");
  }

  /**
   * Merge template frontmatter with our required properties
   */
  mergeFrontmatter(
    templateFrontmatter: string,
    taskText: string,
    tag: string,
    parentPath: string,
    noteType: NoteType,
    fileName: string,
    isFromDailyNote: boolean = false,
  ): string {
    const lines = ["---"];
    const templateLines = templateFrontmatter.split("\n");

    // Managed fields that we control (will be overwritten)
    const managedFields = new Set([
      "title",
      "tags",
      "parent",
      "category",
      "created",
      "done",
      "alias",
      "self",
      "start",
      "due",
    ]);

    // Process template lines, skipping managed fields
    for (const line of templateLines) {
      if (line.trim() === "---") continue;

      const keyMatch = line.match(/^(\w+):/);
      if (keyMatch) {
        const key = keyMatch[1];

        // Skip managed fields - we'll add them ourselves
        if (managedFields.has(key)) {
          continue;
        }

        // Process variables in the value
        const processed = this.templateProcessor.processVariables(
          line,
          taskText,
          tag,
          parentPath,
        );
        lines.push(processed);
      } else if (line.trim()) {
        // Continuation lines (arrays, etc.)
        const processed = this.templateProcessor.processVariables(
          line,
          taskText,
          tag,
          parentPath,
        );
        lines.push(processed);
      }
    }

    // Add all required properties
    const properties = this.buildRequiredProperties(
      taskText,
      tag,
      parentPath,
      noteType,
      fileName,
      isFromDailyNote,
    );
    lines.push(...properties);

    lines.push("---");
    lines.push("");

    return lines.join("\n");
  }

  /**
   * Generate complete note content with frontmatter and body
   */
  generateNoteContent(
    taskText: string,
    tag: string,
    parentPath: string,
    fileName: string,
    templateContent?: string,
    noteType: NoteType = "task-note",
    isFromDailyNote: boolean = false,
  ): string {
    // No template - use basic frontmatter
    if (!templateContent) {
      return (
        this.generateBasicFrontmatter(
          taskText,
          tag,
          parentPath,
          noteType,
          fileName,
          isFromDailyNote,
        ) + `# ${taskText}\n\n`
      );
    }

    const extracted =
      this.templateProcessor.extractFrontmatter(templateContent);

    if (extracted) {
      // Template has frontmatter
      const mergedFrontmatter = this.mergeFrontmatter(
        extracted.frontmatter,
        taskText,
        tag,
        parentPath,
        noteType,
        fileName,
        isFromDailyNote,
      );

      const processedBody = this.templateProcessor.processVariables(
        extracted.body,
        taskText,
        tag,
        parentPath,
      );

      return mergedFrontmatter + processedBody;
    } else {
      // Template without frontmatter
      const frontmatter = this.generateBasicFrontmatter(
        taskText,
        tag,
        parentPath,
        noteType,
        fileName,
        isFromDailyNote,
      );
      const processedContent = this.templateProcessor.processVariables(
        templateContent,
        taskText,
        tag,
        parentPath,
      );
      return frontmatter + processedContent;
    }
  }
}

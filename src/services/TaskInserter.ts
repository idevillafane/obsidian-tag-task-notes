import { App, TFile, Notice } from "obsidian";
import { TaskInsertPosition } from "../settings/Settings";

export class TaskInserter {
  private app: App;

  constructor(app: App) {
    this.app = app;
  }

  /**
   * Insert a task line into a parent note at the specified position
   */
  async insertTask(
    parentNotePath: string,
    taskLine: string,
    position: TaskInsertPosition,
    headingName?: string,
  ): Promise<boolean> {
    // Normalize path
    let normalizedPath = parentNotePath;
    if (!normalizedPath.endsWith(".md")) {
      normalizedPath += ".md";
    }

    // Get the file
    let file: TFile | null = null;
    const abstractFile = this.app.vault.getAbstractFileByPath(normalizedPath);

    // If file doesn't exist, create it (important for daily notes)
    if (abstractFile instanceof TFile) {
      file = abstractFile;
    } else {
      try {
        file = await this.app.vault.create(normalizedPath, "");
      } catch (error) {
        new Notice(`Could not create or find parent note: ${parentNotePath}`);
        return false;
      }
    }

    // Read current content
    const content = await this.app.vault.read(file);

    let newContent: string;

    switch (position) {
      case "start":
        newContent = this.insertAtStart(content, taskLine);
        break;
      case "end":
        newContent = this.insertAtEnd(content, taskLine);
        break;
      case "heading":
        if (!headingName) {
          new Notice("Heading name is required for this position");
          return false;
        }
        newContent = this.insertUnderHeading(content, taskLine, headingName);
        break;
      default:
        newContent = this.insertAtEnd(content, taskLine);
    }

    // Write updated content
    await this.app.vault.modify(file, newContent);
    return true;
  }

  /**
   * Insert task at the start of the file (after frontmatter if it exists)
   */
  private insertAtStart(content: string, taskLine: string): string {
    // Check for frontmatter
    const frontmatterRegex = /^---\n([\s\S]*?)\n---\n/;
    const match = content.match(frontmatterRegex);

    if (match) {
      // Insert after frontmatter
      const frontmatter = match[0];
      const restOfContent = content.slice(frontmatter.length);
      return `${frontmatter}\n${taskLine}\n${restOfContent}`;
    } else {
      // Insert at the very beginning
      return `${taskLine}\n\n${content}`;
    }
  }

  /**
   * Insert task at the end of the file
   */
  private insertAtEnd(content: string, taskLine: string): string {
    // Ensure there's a newline before the task if content exists
    if (content.trim().length > 0) {
      return `${content}\n${taskLine}\n`;
    } else {
      return `${taskLine}\n`;
    }
  }

  /**
   * Insert task under a specific heading, creating it if it doesn't exist
   */
  private insertUnderHeading(
    content: string,
    taskLine: string,
    headingName: string,
  ): string {
    // Look for the heading (supports # ## ### etc.)
    const headingRegex = new RegExp(
      `^(#{1,6})\\s+${this.escapeRegex(headingName)}\\s*$`,
      "gm",
    );
    const match = headingRegex.exec(content);

    if (match) {
      // Heading exists, insert task after it
      const headingIndex = match.index;
      const headingLevel = match[1].length;
      const afterHeading = headingIndex + match[0].length;

      // Get the content after the heading
      const afterHeadingContent = content.slice(afterHeading);

      // Skip any dividers (---) immediately after the heading
      const dividerRegex = /^\n*---+\s*\n/;
      const dividerMatch = afterHeadingContent.match(dividerRegex);
      let insertOffset = 0;

      if (dividerMatch) {
        insertOffset = dividerMatch[0].length;
      }

      // The insertion position is right after the heading (and divider if present)
      const insertPos = afterHeading + insertOffset;

      // Find the next heading of the same or higher level to determine section end
      const nextHeadingRegex = new RegExp(`^#{1,${headingLevel}}\\s+.+$`, "gm");
      nextHeadingRegex.lastIndex = insertPos + 1;
      const nextMatch = nextHeadingRegex.exec(content);

      // Get content between insertion point and next heading (or end)
      const sectionEnd = nextMatch ? nextMatch.index : content.length;
      const sectionContent = content.slice(insertPos, sectionEnd);

      // Check if there's already content in this section
      const hasContent = sectionContent.trim().length > 0;

      if (hasContent) {
        // Insert at the beginning of existing content (after divider)
        return (
          content.slice(0, insertPos) +
          `\n${taskLine}\n` +
          content.slice(insertPos)
        );
      } else {
        // No content yet, just add the task
        return (
          content.slice(0, insertPos) +
          `${taskLine}\n` +
          content.slice(insertPos)
        );
      }
    } else {
      // Heading doesn't exist, create it at the end
      const newHeading = `## ${headingName}`;
      if (content.trim().length > 0) {
        return `${content}\n\n${newHeading}\n${taskLine}\n`;
      } else {
        return `${newHeading}\n${taskLine}\n`;
      }
    }
  }

  /**
   * Escape special regex characters
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
}

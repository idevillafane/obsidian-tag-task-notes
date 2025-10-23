import { TemplateProcessor } from "./TemplateProcessor";

/**
 * Service for building and merging frontmatter
 */
export class FrontmatterBuilder {
  private templateProcessor: TemplateProcessor;

  constructor(templateProcessor: TemplateProcessor) {
    this.templateProcessor = templateProcessor;
  }

  /**
   * Generate basic frontmatter without template
   */
  generateBasicFrontmatter(
    taskText: string,
    tag: string,
    parentPath: string,
  ): string {
    const lines = ["---"];

    lines.push(`title: ${taskText}`);

    const tagWithoutHash = tag.startsWith("#") ? tag.slice(1) : tag;
    lines.push(`tags:`);
    lines.push(`  - ${tagWithoutHash}`);

    if (parentPath) {
      lines.push(`parent: "[[${parentPath}]]"`);
    }

    lines.push(`task-status: false`);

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
  ): string {
    const lines = ["---"];
    const templateLines = templateFrontmatter.split("\n");
    const addedKeys = new Set<string>();

    // Process template lines
    for (const line of templateLines) {
      if (line.trim() === "---") continue;

      const keyMatch = line.match(/^(\w+):/);
      if (keyMatch) {
        const key = keyMatch[1];

        // Skip title, tags, parent - we'll add our own
        if (key === "title" || key === "tags" || key === "parent") {
          addedKeys.add(key);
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
        addedKeys.add(key);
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

    // Add our required properties
    lines.push(`title: ${taskText}`);

    const tagWithoutHash = tag.startsWith("#") ? tag.slice(1) : tag;
    lines.push(`tags:`);
    lines.push(`  - ${tagWithoutHash}`);

    if (parentPath) {
      lines.push(`parent: "[[${parentPath}]]"`);
    }

    lines.push(`task-status: false`);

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
    templateContent?: string,
  ): string {
    // No template - use basic frontmatter
    if (!templateContent) {
      return (
        this.generateBasicFrontmatter(taskText, tag, parentPath) +
        `# ${taskText}\n\n`
      );
    }

    const extracted = this.templateProcessor.extractFrontmatter(templateContent);

    if (extracted) {
      // Template has frontmatter
      const mergedFrontmatter = this.mergeFrontmatter(
        extracted.frontmatter,
        taskText,
        tag,
        parentPath,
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

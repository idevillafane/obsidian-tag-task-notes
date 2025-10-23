import { App } from "obsidian";

/**
 * Service for processing template variables
 */
export class TemplateProcessor {
  private app: App;

  constructor(app: App) {
    this.app = app;
  }

  /**
   * Process all variables in a template string
   */
  processVariables(
    content: string,
    taskText: string,
    tag: string,
    parentPath: string,
  ): string {
    const now = window.moment();
    const dateFormat =
      (this.app.vault as any).getConfig("dateFormat") || "YYYY-MM-DD";
    const timeFormat =
      (this.app.vault as any).getConfig("timeFormat") || "HH:mm";

    return content
      .replace(/{{date:([^}]+)}}/g, (match, format) => now.format(format))
      .replace(/{{date}}/g, now.format(dateFormat))
      .replace(/{{time:([^}]+)}}/g, (match, format) => now.format(format))
      .replace(/{{time}}/g, now.format(timeFormat))
      .replace(/{{title}}/g, taskText)
      .replace(/{{tag}}/g, tag)
      .replace(/{{parent}}/g, parentPath);
  }

  /**
   * Extract frontmatter and body from template content
   * Returns null if no frontmatter is found
   */
  extractFrontmatter(
    templateContent: string,
  ): { frontmatter: string; body: string } | null {
    const frontmatterMatch = templateContent.match(
      /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/,
    );

    if (!frontmatterMatch) {
      return null;
    }

    return {
      frontmatter: frontmatterMatch[1],
      body: frontmatterMatch[2] || "",
    };
  }
}

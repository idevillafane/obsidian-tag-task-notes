import { App, Notice } from "obsidian";
import { PromptModal } from "../../ui/PromptModal";

/**
 * Service for validating and prompting for tag names
 * 100% native Obsidian implementation
 */
export class TagValidator {
  /**
   * Characters that are explicitly forbidden in Obsidian tags
   * Based on Obsidian's tag parsing rules
   */
  private static readonly FORBIDDEN_CHARS = [
    "#", // Hash is only for prefix
    " ", // Spaces
    "\t", // Tabs
    "\n", // Newlines
    "\r", // Carriage returns
  ];

  /**
   * Split a hierarchical tag into its prefix and last segment
   * Example: "a/b/string" -> { prefix: "a/b", segment: "string" }
   * Example: "simple" -> { prefix: "", segment: "simple" }
   */
  static splitTagPath(tagName: string): { prefix: string; segment: string } {
    const normalized = tagName.startsWith("#") ? tagName.slice(1) : tagName;
    const lastSlashIndex = normalized.lastIndexOf("/");

    if (lastSlashIndex === -1) {
      return { prefix: "", segment: normalized };
    }

    return {
      prefix: normalized.slice(0, lastSlashIndex),
      segment: normalized.slice(lastSlashIndex + 1),
    };
  }

  /**
   * Validate a tag name
   * Returns error message if invalid, null if valid
   */
  static validateTagName(
    tagName: string,
    isSegment: boolean = false,
  ): string | null {
    if (!tagName || tagName.trim() === "") {
      return "Tag name cannot be empty";
    }

    // Check for forbidden characters
    for (const char of this.FORBIDDEN_CHARS) {
      if (tagName.includes(char)) {
        return `Tag name cannot contain "${char === " " ? "spaces" : char}"`;
      }
    }

    // For hierarchical segments, slashes are not allowed
    if (isSegment && tagName.includes("/")) {
      return "Tag segment cannot contain slashes. Use the parent tag to change hierarchy.";
    }

    return null; // Valid
  }

  /**
   * Prompt the user for a new tag name
   * Handles both simple tags and hierarchical tags
   * Returns the new tag name or false if cancelled
   */
  static async promptForNewName(
    app: App,
    tagName: string,
    defaultName: string = tagName,
  ): Promise<string | false> {
    const { prefix, segment } = this.splitTagPath(tagName);
    const { segment: defaultSegment } = this.splitTagPath(defaultName);

    const promptTitle = prefix
      ? `Renaming #${prefix}/${segment} (editing last segment only)`
      : `Renaming #${segment} (and any sub-tags)`;

    const promptContent = prefix
      ? `Parent path: #${prefix}/\nEnter new name for the last segment:`
      : "Enter new name (emojis allowed):";

    // No pattern validation - we'll validate manually
    const result = await PromptModal.prompt(app, promptTitle, promptContent, {
      defaultValue: defaultSegment,
    });

    if (result === false) return false;

    // Validate the result
    const error = this.validateTagName(result, !!prefix);
    if (error) {
      new Notice(error);
      // Retry
      return this.promptForNewName(app, tagName, result);
    }

    // Reconstruct the full tag path
    return prefix ? `${prefix}/${result}` : result;
  }
}

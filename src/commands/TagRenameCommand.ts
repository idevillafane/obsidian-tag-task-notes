import { App, Command, Notice } from "obsidian";
import { renameTag } from "../services/TagRenaming";

/**
 * Command to rename tags throughout the vault
 * Can be called from context menus (with tag prefilled) or command palette (prompts for tag)
 */
export class TagRenameCommand {
  private app: App;

  constructor(app: App) {
    this.app = app;
  }

  /**
   * Returns the command definition for Obsidian
   */
  getCommandDefinition(): Command {
    return {
      id: "rename-tag",
      name: "Rename tag",
      callback: async () => {
        // When called from command palette, prompt for the tag name
        await this.executeInteractive();
      },
    };
  }

  /**
   * Execute the tag rename command interactively (prompts for tag name)
   */
  async executeInteractive(): Promise<void> {
    // Get all tags in the vault
    const allTags = Object.keys((this.app.metadataCache as any).getTags());

    if (allTags.length === 0) {
      new Notice("No tags found in vault");
      return;
    }

    // Create a simple prompt for tag selection
    // We'll use the same prompt mechanism as the renaming itself
    const tagName = await this.promptForTag(allTags);

    if (tagName) {
      await this.execute(tagName);
    }
  }

  /**
   * Prompt user to select a tag from all available tags
   */
  private async promptForTag(tags: string[]): Promise<string | null> {
    return new Promise((resolve) => {
      const modal = new (require("obsidian").SuggestModal)(this.app);

      // Remove # prefix from tags for display
      const tagList = tags.map((t) => (t.startsWith("#") ? t.substring(1) : t));

      modal.emptyStateText = "No tags found";
      modal.setPlaceholder("Select a tag to rename...");

      modal.getSuggestions = (query: string) => {
        const lowerQuery = query.toLowerCase();
        return tagList
          .filter((tag) => tag.toLowerCase().includes(lowerQuery))
          .slice(0, 50); // Limit to 50 suggestions
      };

      modal.renderSuggestion = (tag: string, el: HTMLElement) => {
        el.createEl("div", { text: `#${tag}` });
      };

      modal.onChooseSuggestion = (tag: string) => {
        resolve(tag);
      };

      modal.onClose = () => {
        resolve(null);
      };

      modal.open();
    });
  }

  /**
   * Execute the tag rename command
   * @param tagName - Tag name to rename (without # prefix)
   */
  async execute(tagName: string): Promise<void> {
    if (!tagName || tagName.trim() === "") {
      new Notice("No tag selected");
      return;
    }

    // Remove # if present
    const cleanTagName = tagName.startsWith("#")
      ? tagName.substring(1)
      : tagName;

    try {
      await renameTag(this.app, cleanTagName);
    } catch (e) {
      console.error(e);
      new Notice("Error renaming tag: " + e.message);
    }
  }
}

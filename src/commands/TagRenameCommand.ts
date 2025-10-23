import { App, Command, Notice } from "obsidian";
import { renameTag } from "../services/TagRenaming";

/**
 * Command to rename tags throughout the vault
 * NOTE: This command is designed to be called from context menus with a tag prefilled.
 * It should NOT appear in the command palette.
 */
export class TagRenameCommand {
  private app: App;

  constructor(app: App) {
    this.app = app;
  }

  /**
   * Returns the command definition for Obsidian
   * NOTE: No callback - this command should only be invoked programmatically
   */
  getCommandDefinition(): Command {
    return {
      id: "rename-tag",
      name: "Rename tag",
      // No callback - prevents showing in command palette
      // This command is only called from context menus
      checkCallback: () => false, // Never available in command palette
    };
  }

  /**
   * Execute the tag rename command
   * @param tagName - Tag name to rename (required, comes from context menu)
   */
  async execute(tagName: string): Promise<void> {
    if (!tagName || tagName.trim() === "") {
      new Notice("No tag selected");
      return;
    }

    try {
      await renameTag(this.app, tagName);
    } catch (e) {
      console.error(e);
      new Notice("Error renaming tag: " + e.message);
    }
  }
}

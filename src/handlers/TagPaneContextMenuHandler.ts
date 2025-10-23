import { App, Menu, Plugin, Notice } from "obsidian";
import { TagRenameCommand } from "../commands/TagRenameCommand";

/**
 * Handles context menu events in the tag pane
 */
export class TagPaneContextMenuHandler {
  private app: App;
  private plugin: Plugin;
  private tagRenameCommand: TagRenameCommand;

  constructor(app: App, plugin: Plugin, tagRenameCommand: TagRenameCommand) {
    this.app = app;
    this.plugin = plugin;
    this.tagRenameCommand = tagRenameCommand;
  }

  /**
   * Register the tag pane context menu handler
   */
  register(): void {
    const handler = (e: MouseEvent) => {
      this.handleContextMenu(e);
    };

    document.addEventListener("contextmenu", handler, { capture: true });
    this.plugin.register(() =>
      document.removeEventListener("contextmenu", handler, { capture: true }),
    );
  }

  /**
   * Extract tag name from tag pane element
   */
  private extractTagName(tagEl: Element): string | null {
    // Try method 1: Get data-tag-name attribute (most reliable)
    const dataTag = tagEl.getAttribute("data-tag-name");
    if (dataTag) {
      console.log("TagPane: Found via data-tag-name:", dataTag);
      return dataTag;
    }

    // Try method 2: .tree-item-inner-text
    const tagInnerText = tagEl.querySelector(".tree-item-inner-text");
    if (!tagInnerText) {
      console.log("TagPane: No .tree-item-inner-text found");
      return null;
    }

    // Get all text content
    let tagName = tagInnerText.textContent || "";

    // Clean up: remove count "(X)" at the end
    tagName = tagName.replace(/\s*\(\d+\)\s*$/, "").trim();

    // Remove leading # if present
    if (tagName.startsWith("#")) {
      tagName = tagName.substring(1);
    }

    console.log("TagPane: Extracted tag name:", tagName);
    return tagName || null;
  }

  /**
   * Handle context menu events on tag pane
   */
  private handleContextMenu(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const tagEl = target.closest(".tag-pane-tag");

    if (!tagEl) return;

    e.preventDefault();
    e.stopPropagation();

    const tagName = this.extractTagName(tagEl);

    if (!tagName) {
      console.error("TagPane: Could not extract tag name from element:", tagEl);
      new Notice("Could not detect tag name");
      return;
    }

    console.log("TagPane: Creating context menu for tag:", tagName);

    // Create context menu
    const menu = new Menu();

    menu.addItem((item) => {
      item
        .setTitle(`Rename tag #${tagName}`)
        .setIcon("pencil")
        .onClick(() => {
          console.log("TagPane: Executing rename for:", tagName);
          this.tagRenameCommand.execute(tagName);
        });
    });

    menu.showAtMouseEvent(e);
  }
}

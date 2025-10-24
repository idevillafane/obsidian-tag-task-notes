import { App, EventRef, Plugin, TFile } from "obsidian";
import { TaskStatusSync } from "../services/TaskStatusSync";

/**
 * Handles task status synchronization events between TTN and frontmatter
 */
export class TaskStatusEventHandler {
  private app: App;
  private plugin: Plugin;
  private taskStatusSync: TaskStatusSync;

  constructor(app: App, plugin: Plugin, taskStatusSync: TaskStatusSync) {
    this.app = app;
    this.plugin = plugin;
    this.taskStatusSync = taskStatusSync;
  }

  /**
   * Register all task status sync event handlers
   */
  register(): void {
    this.registerCheckboxChangeHandler();
    this.registerFrontmatterChangeHandler();
  }

  /**
   * Event 1: Detect checkbox changes in TTN lines (only for task-notes)
   * When the user checks/unchecks a checkbox in a TTN line
   */
  private registerCheckboxChangeHandler(): void {
    const eventRef = this.app.vault.on("modify", async (file) => {
      if (!(file instanceof TFile)) return;

      // Get modified content
      const content = await this.app.vault.read(file);
      const lines = content.split("\n");

      // Search for TTN lines and check their status
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Detect task lines with checkbox: - [ ] #tag [[...]] or - [x] #tag [[...]]
        // Supports both old format [[timestamp|text]] and new format [[Title (timestamp)|text]]
        const ttnMatch = line.match(/^- \[([ x])\] #.*\[\[/);

        if (ttnMatch) {
          const checked = ttnMatch[1] === "x";
          await this.taskStatusSync.handleCheckboxChange(file, i, checked);
        }
      }
    });

    this.plugin.registerEvent(eventRef);
  }

  /**
   * Event 2: Detect changes in frontmatter (done status, only for task-notes)
   * When the user changes the done property in frontmatter
   */
  private registerFrontmatterChangeHandler(): void {
    const eventRef = this.app.metadataCache.on("changed", async (file) => {
      if (!(file instanceof TFile)) return;

      const metadata = this.app.metadataCache.getFileCache(file);

      if (metadata?.frontmatter) {
        const category = metadata.frontmatter["category"];
        const doneStatus = metadata.frontmatter["done"];

        // Only process if it's a task-note and done is defined
        if (category === "tag-task-note" && doneStatus !== undefined) {
          await this.taskStatusSync.handleTaskStatusChange(file, doneStatus);
        }
      }
    });

    this.plugin.registerEvent(eventRef);
  }
}

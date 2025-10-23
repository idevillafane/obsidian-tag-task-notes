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
   * Event 1: Detect checkbox changes in TTN lines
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

        // Detect TTN lines: - [ ] #tag [[timestamp|text]] or - [x] #tag [[timestamp|text]]
        const ttnMatch = line.match(/^- \[([ x])\] #.*\[\[(\d{12})\|/);

        if (ttnMatch) {
          const checked = ttnMatch[1] === "x";
          await this.taskStatusSync.handleCheckboxChange(file, i, checked);
        }
      }
    });

    this.plugin.registerEvent(eventRef);
  }

  /**
   * Event 2: Detect changes in frontmatter (task-status)
   * When the user changes the task-status property in frontmatter
   */
  private registerFrontmatterChangeHandler(): void {
    const eventRef = this.app.metadataCache.on("changed", async (file) => {
      if (!(file instanceof TFile)) return;

      const metadata = this.app.metadataCache.getFileCache(file);

      if (metadata?.frontmatter) {
        const taskStatus = metadata.frontmatter["task-status"];

        // Only process if task-status is defined
        if (taskStatus !== undefined) {
          await this.taskStatusSync.handleTaskStatusChange(file, taskStatus);
        }
      }
    });

    this.plugin.registerEvent(eventRef);
  }
}

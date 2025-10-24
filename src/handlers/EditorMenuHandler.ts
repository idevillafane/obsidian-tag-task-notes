import { App, Editor, EventRef, MarkdownView, Menu, Plugin } from "obsidian";
import { TaskNoteCreator } from "../commands/TaskNoteCreator";
import { TagRenameCommand } from "../commands/TagRenameCommand";

/**
 * Handles context menu events in the editor
 */
export class EditorMenuHandler {
  private app: App;
  private plugin: Plugin;
  private taskNoteCreator: TaskNoteCreator;
  private tagRenameCommand: TagRenameCommand;
  private enableContextMenu: boolean;

  constructor(
    app: App,
    plugin: Plugin,
    taskNoteCreator: TaskNoteCreator,
    tagRenameCommand: TagRenameCommand,
    enableContextMenu: boolean,
  ) {
    this.app = app;
    this.plugin = plugin;
    this.taskNoteCreator = taskNoteCreator;
    this.tagRenameCommand = tagRenameCommand;
    this.enableContextMenu = enableContextMenu;
  }

  /**
   * Register the editor menu event handler
   */
  register(): void {
    if (!this.enableContextMenu) return;

    const eventRef = this.app.workspace.on(
      "editor-menu",
      (menu: Menu, editor: Editor, view: MarkdownView) => {
        this.handleEditorMenu(menu, editor, view);
      },
    );

    this.plugin.registerEvent(eventRef);
  }

  /**
   * Handle editor menu events
   */
  private handleEditorMenu(
    menu: Menu,
    editor: Editor,
    view: MarkdownView,
  ): void {
    const line = editor.getLine(editor.getCursor().line);

    // Check for task line (with checkbox)
    const isTaskLine = line.match(/^- \[ \]/);
    // Check for regular item line (without checkbox)
    const isItemLine =
      line.match(/^- [^\[]/) || (line.match(/^- $/) && line.trim() === "-");

    // Add "Create note from task" menu item for task lines
    if (isTaskLine) {
      menu.addItem((item) => {
        item
          .setTitle("Create note from task")
          .setIcon("file-plus")
          .onClick(() => {
            this.taskNoteCreator.createNoteFromTask(editor);
          });
      });
    }

    // Add "Create note from item" menu item for regular item lines
    if (isItemLine) {
      menu.addItem((item) => {
        item
          .setTitle("Create note from item")
          .setIcon("file-plus")
          .onClick(() => {
            this.taskNoteCreator.createNoteFromTask(editor);
          });
      });
    }

    // Add "Rename tag" menu item
    const token = (editor as any).getClickableTokenAt(editor.getCursor());
    if (token && token.type === "tag") {
      menu.addItem((item) => {
        item
          .setTitle(`Rename tag ${token.text}`)
          .setIcon("pencil")
          .onClick(() => {
            const tagName = token.text.startsWith("#")
              ? token.text.substring(1)
              : token.text;
            this.tagRenameCommand.execute(tagName);
          });
      });
    }
  }
}

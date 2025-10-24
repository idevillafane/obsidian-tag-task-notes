import { Editor, MarkdownView, Notice, Plugin } from "obsidian";
import { PluginSettings, DEFAULT_SETTINGS } from "./src/settings/Settings";
import { TaskNoteSettingsTab } from "./src/settings/SettingsTab";
import { EmojiMapService } from "./src/services/EmojiMap";
import { TaskNoteCreator } from "./src/commands/TaskNoteCreator";
import { IndependentNoteCreator } from "./src/commands/IndependentNoteCreator";
import { TaskStatusSync } from "./src/services/TaskStatusSync";
import { TagRenameCommand } from "./src/commands/TagRenameCommand";
import { EditorMenuHandler } from "./src/handlers/EditorMenuHandler";
import { TagPaneContextMenuHandler } from "./src/handlers/TagPaneContextMenuHandler";
import { TaskStatusEventHandler } from "./src/handlers/TaskStatusEventHandler";

export default class TaskNotePlugin extends Plugin {
  settings: PluginSettings;
  emojiMap: Map<string, string> = new Map();

  // Services
  private emojiMapService: EmojiMapService;
  private taskStatusSync: TaskStatusSync;

  // Commands
  private taskNoteCreator: TaskNoteCreator;
  private independentNoteCreator: IndependentNoteCreator;
  private tagRenameCommand: TagRenameCommand;

  // Event Handlers
  private editorMenuHandler: EditorMenuHandler;
  private tagPaneContextMenuHandler: TagPaneContextMenuHandler;
  private taskStatusEventHandler: TaskStatusEventHandler;

  async onload() {
    await this.loadSettings();

    // Initialize services
    this.initializeServices();

    // Initialize commands
    this.initializeCommands();

    // Initialize event handlers
    this.initializeEventHandlers();

    // Load emoji map when layout is ready
    this.app.workspace.onLayoutReady(() => {
      this.loadEmojiMap();
    });

    // Register commands
    this.registerCommands();

    // Register event handlers
    this.registerEventHandlers();

    // Register ribbon icon
    this.registerRibbonIcon();

    // Register settings tab
    this.addSettingTab(new TaskNoteSettingsTab(this.app, this));
  }

  onunload() {}

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /**
   * Initialize all services
   */
  private initializeServices(): void {
    this.emojiMapService = new EmojiMapService(
      this.app,
      this.settings,
      this.emojiMap,
    );
    this.taskStatusSync = new TaskStatusSync(this.app);
  }

  /**
   * Initialize all commands
   */
  private initializeCommands(): void {
    this.taskNoteCreator = new TaskNoteCreator(
      this.app,
      this.settings,
      this.emojiMap,
    );
    this.independentNoteCreator = new IndependentNoteCreator(
      this.app,
      this.settings,
      this.emojiMap,
    );
    this.tagRenameCommand = new TagRenameCommand(this.app);
  }

  /**
   * Initialize all event handlers
   */
  private initializeEventHandlers(): void {
    this.editorMenuHandler = new EditorMenuHandler(
      this.app,
      this,
      this.taskNoteCreator,
      this.tagRenameCommand,
      this.settings.enableContextMenu,
    );
    this.tagPaneContextMenuHandler = new TagPaneContextMenuHandler(
      this.app,
      this,
      this.tagRenameCommand,
    );
    this.taskStatusEventHandler = new TaskStatusEventHandler(
      this.app,
      this,
      this.taskStatusSync,
    );
  }

  /**
   * Register all commands with Obsidian
   */
  private registerCommands(): void {
    // Register tag rename command
    this.addCommand(this.tagRenameCommand.getCommandDefinition());

    // Register smart context-aware create note command
    this.addCommand({
      id: "create-note",
      name: "Create note",
      editorCheckCallback: (
        checking: boolean,
        editor: Editor,
        view: MarkdownView,
      ) => {
        // Check if there's a task/item on the current line
        const cursor = editor.getCursor();
        const line = editor.getLine(cursor.line);
        const hasTask = /^\s*-\s*(\[[ x]\]\s*)?(.+)/.test(line);

        if (checking) {
          // Always return true - command is always available
          return true;
        }

        // If there's a task on the current line, create from task
        if (hasTask) {
          this.taskNoteCreator.createNoteFromTask(editor);
        } else {
          // Otherwise, create independent note
          this.independentNoteCreator.createIndependentNote();
        }
      },
    });
  }

  /**
   * Register all event handlers
   */
  private registerEventHandlers(): void {
    this.editorMenuHandler.register();
    this.tagPaneContextMenuHandler.register();
    this.taskStatusEventHandler.register();
  }

  /**
   * Register ribbon icon if enabled
   */
  private registerRibbonIcon(): void {
    if (this.settings.enableRibbon) {
      this.addRibbonIcon("book-open-check", "Create note", () => {
        this.independentNoteCreator.createIndependentNote();
      });
    }
  }

  /**
   * Load emoji map from file
   */
  async loadEmojiMap() {
    await this.emojiMapService.loadEmojiMap();
  }

  /**
   * Generate emoji map from vault structure
   */
  async generateEmojiMap() {
    await this.emojiMapService.generateEmojiMap();
  }
}

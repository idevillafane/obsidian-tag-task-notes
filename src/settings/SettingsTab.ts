import { App, Plugin, PluginSettingTab, Setting } from "obsidian";
import { PluginSettings } from "./Settings";
import { FolderSuggest, FileSuggest } from "../ui/TextInputSuggest";

export class TaskNoteSettingsTab extends PluginSettingTab {
  plugin: Plugin & {
    settings: PluginSettings;
    saveSettings: () => Promise<void>;
    loadEmojiMap: () => Promise<void>;
    generateEmojiMap: () => Promise<void>;
  };

  constructor(
    app: App,
    plugin: Plugin & {
      settings: PluginSettings;
      saveSettings: () => Promise<void>;
      loadEmojiMap: () => Promise<void>;
      generateEmojiMap: () => Promise<void>;
    },
  ) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;

    containerEl.empty();

    containerEl.createEl("h2", { text: "Tag Task Notes Settings" });

    new Setting(containerEl)
      .setName("Note folder")
      .setDesc(
        "Folder where new notes will be created (leave empty for vault root)",
      )
      .addSearch((search) => {
        new FolderSuggest(this.app, search.inputEl);
        search
          .setPlaceholder("folder/path")
          .setValue(this.plugin.settings.noteFolder)
          .onChange(async (value) => {
            this.plugin.settings.noteFolder = value;
            await this.plugin.saveSettings();
          });
      });

    let templatePathSetting: Setting;

    new Setting(containerEl)
      .setName("Use template")
      .setDesc("Apply a template when creating new notes")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.useTemplate)
          .onChange(async (value) => {
            this.plugin.settings.useTemplate = value;
            await this.plugin.saveSettings();
            // Show/hide template path setting
            if (templatePathSetting) {
              templatePathSetting.settingEl.style.display = value ? "" : "none";
            }
          }),
      );

    templatePathSetting = new Setting(containerEl)
      .setName("Template path")
      .setDesc("Path to the template file to use for new notes")
      .addSearch((search) => {
        new FileSuggest(this.app, search.inputEl);
        search
          .setPlaceholder("templates/task-note.md")
          .setValue(this.plugin.settings.templatePath)
          .onChange(async (value) => {
            this.plugin.settings.templatePath = value;
            await this.plugin.saveSettings();
          });
      });

    // Initially hide/show based on current setting
    templatePathSetting.settingEl.style.display = this.plugin.settings
      .useTemplate
      ? ""
      : "none";

    containerEl.createEl("h3", { text: "Note Organization" });

    let subareaSetting: Setting;

    new Setting(containerEl)
      .setName("Enable area field")
      .setDesc("Ask for area when creating notes")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableArea)
          .onChange(async (value) => {
            this.plugin.settings.enableArea = value;
            // If disabling area, also disable subarea
            if (!value && this.plugin.settings.enableSubarea) {
              this.plugin.settings.enableSubarea = false;
            }
            await this.plugin.saveSettings();
            // Show/hide subarea setting
            if (subareaSetting) {
              subareaSetting.settingEl.style.display = value ? "" : "none";
            }
          }),
      );

    subareaSetting = new Setting(containerEl)
      .setName("Enable subarea field")
      .setDesc(
        "Ask for subarea when creating notes (requires area to be enabled)",
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableSubarea)
          .onChange(async (value) => {
            this.plugin.settings.enableSubarea = value;
            await this.plugin.saveSettings();
          }),
      );

    // Initially hide/show based on current setting
    subareaSetting.settingEl.style.display = this.plugin.settings.enableArea
      ? ""
      : "none";

    new Setting(containerEl)
      .setName("Enable project field")
      .setDesc("Ask for project when creating notes")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableProject)
          .onChange(async (value) => {
            this.plugin.settings.enableProject = value;
            await this.plugin.saveSettings();
          }),
      );

    containerEl.createEl("h3", { text: "Emoji Tags" });

    let emojiMapSetting: Setting;

    new Setting(containerEl)
      .setName("Enable emoji tags")
      .setDesc("Use emojis instead of text for areas and subareas")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableEmojiTags)
          .onChange(async (value) => {
            this.plugin.settings.enableEmojiTags = value;
            await this.plugin.saveSettings();
            await this.plugin.loadEmojiMap();
            // Show/hide emoji map setting
            if (emojiMapSetting) {
              emojiMapSetting.settingEl.style.display = value ? "" : "none";
            }
          }),
      );

    emojiMapSetting = new Setting(containerEl)
      .setName("Emoji map file")
      .setDesc("Path to the emoji map file")
      .addSearch((search) => {
        new FileSuggest(this.app, search.inputEl);
        search
          .setPlaceholder("emoji-map.md")
          .setValue(this.plugin.settings.emojiMapPath)
          .onChange(async (value) => {
            this.plugin.settings.emojiMapPath = value;
            await this.plugin.saveSettings();
          });
      })
      .addButton((button) => {
        button
          .setButtonText("Generate")
          .setTooltip("Generate emoji map from folder structure")
          .onClick(async () => {
            await this.plugin.generateEmojiMap();
          });
      });

    // Initially hide/show based on current setting
    emojiMapSetting.settingEl.style.display = this.plugin.settings
      .enableEmojiTags
      ? ""
      : "none";

    containerEl.createEl("h3", { text: "Activation Methods" });

    new Setting(containerEl)
      .setName("Enable context menu")
      .setDesc('Show "Create note from task" in right-click menu')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableContextMenu)
          .onChange(async (value) => {
            this.plugin.settings.enableContextMenu = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Enable ribbon icon")
      .setDesc("Show icon in the left sidebar")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableRibbon)
          .onChange(async (value) => {
            this.plugin.settings.enableRibbon = value;
            await this.plugin.saveSettings();
          }),
      );

    containerEl.createEl("h3", { text: "Independent Note Creation" });

    new Setting(containerEl)
      .setName("Use daily note as parent")
      .setDesc(
        "Automatically use today's daily note as the parent note (skips parent selection in modal)",
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.useDailyNoteAsParent)
          .onChange(async (value) => {
            this.plugin.settings.useDailyNoteAsParent = value;
            await this.plugin.saveSettings();
          }),
      );

    let headingSetting: Setting;

    new Setting(containerEl)
      .setName("Task insert position")
      .setDesc(
        "Where to insert the task in the parent note when creating notes from ribbon/command palette",
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOption("end", "At the end of the file")
          .addOption("start", "At the start of the file")
          .addOption("heading", "Under a specific heading")
          .setValue(this.plugin.settings.taskInsertPosition)
          .onChange(async (value) => {
            this.plugin.settings.taskInsertPosition = value as any;
            await this.plugin.saveSettings();
            // Show/hide heading setting
            if (headingSetting) {
              headingSetting.settingEl.style.display =
                value === "heading" ? "" : "none";
            }
          }),
      );

    headingSetting = new Setting(containerEl)
      .setName("Heading name")
      .setDesc("The heading under which to insert tasks")
      .addText((text) =>
        text
          .setPlaceholder("Tasks")
          .setValue(this.plugin.settings.taskInsertHeading)
          .onChange(async (value) => {
            this.plugin.settings.taskInsertHeading = value;
            await this.plugin.saveSettings();
          }),
      );

    // Initially hide/show based on current setting
    headingSetting.settingEl.style.display =
      this.plugin.settings.taskInsertPosition === "heading" ? "" : "none";
  }
}

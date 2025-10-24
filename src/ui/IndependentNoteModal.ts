import { App, Setting } from "obsidian";
import { PluginSettings, NoteType } from "../settings/Settings";
import { FileSuggest } from "./TextInputSuggest";
import { BaseNoteModal } from "./BaseNoteModal";

export class IndependentNoteModal extends BaseNoteModal {
  private parentNoteValue: string = "";
  private noteTypeValue: NoteType;
  private onSubmit: (
    title: string,
    parentNote: string,
    area: string,
    subarea: string,
    project: string,
    noteType: NoteType,
  ) => void;

  constructor(
    app: App,
    basePath: string,
    settings: PluginSettings,
    emojiMap: Map<string, string>,
    onSubmit: (
      title: string,
      parentNote: string,
      area: string,
      subarea: string,
      project: string,
      noteType: NoteType,
    ) => void,
  ) {
    super(app, basePath, settings, emojiMap);
    this.noteTypeValue = settings.defaultNoteType;
    this.onSubmit = onSubmit;

    // If using daily note as parent, pre-fill with daily note path
    if (settings.useDailyNoteAsParent) {
      this.parentNoteValue = this.getDailyNotePath();
    }
  }

  /**
   * Get the daily note path for today using Obsidian's Daily Notes configuration
   */
  private getDailyNotePath(): string {
    const now = window.moment();

    // Get Daily Notes plugin settings
    // @ts-ignore - accessing internal API
    const dailyNotesPlugin = this.app.internalPlugins?.plugins?.["daily-notes"];

    if (dailyNotesPlugin && dailyNotesPlugin.enabled) {
      // @ts-ignore - accessing internal API
      const dailyNotesSettings = dailyNotesPlugin.instance?.options || {};
      const format = dailyNotesSettings.format || "YYYY-MM-DD";
      const folder = dailyNotesSettings.folder || "";

      const dailyNoteName = now.format(format);
      const dailyNotePath = folder
        ? `${folder}/${dailyNoteName}.md`
        : `${dailyNoteName}.md`;

      return dailyNotePath;
    }

    // Fallback to default format if Daily Notes plugin is not enabled
    const dailyNoteName = now.format("YYYY-MM-DD");
    return `${dailyNoteName}.md`;
  }

  onOpen() {
    const { contentEl } = this;

    // Modal title
    const titleEl = contentEl.createEl("h2", { text: "Create new note" });
    titleEl.style.marginBottom = "1em";

    /*Description
    const descEl = contentEl.createDiv({ cls: "setting-item-description" });
    descEl.setText(
      "Create a new note and link it to a parent note with an item",
    );
    descEl.style.marginBottom = "1.5em";
    descEl.style.opacity = "0.7";
    */

    // Title input (full width) - usando método reutilizable
    this.createFullWidthTitleInput(contentEl);

    // Parent note selection (always show, pre-filled if using daily note)
    new Setting(contentEl)
      .setName("Parent note")
      .setDesc(
        this.settings.useDailyNoteAsParent
          ? "The note where the task will be added (defaults to today's daily note)"
          : "The note where the task will be added",
      )
      .addSearch((search) => {
        new FileSuggest(this.app, search.inputEl);
        search
          .setPlaceholder("Select parent note...")
          .setValue(this.parentNoteValue)
          .onChange((value) => {
            this.parentNoteValue = value;
          });
      });

    // Organization header
    this.createOrganizationHeader(contentEl);

    // Organization fields
    this.createOrganizationFields(contentEl);

    // Note type dropdown
    new Setting(contentEl)
      .setName("Note type")
      .setDesc("Select the type of note to create")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("task-note", "Task Note")
          .addOption("project-note", "Project Note")
          .setValue(this.noteTypeValue)
          .onChange((value) => {
            this.noteTypeValue = value as NoteType;
          });
      });

    // Path preview
    this.createPathPreview(contentEl);

    // Action buttons
    this.createActionButtons(
      contentEl,
      "Create Note",
      "Create the note and add task to parent",
    );
  }

  handleSubmit() {
    if (!this.titleValue.trim()) {
      // Show a subtle error indicator
      const titleSetting = this.contentEl.querySelector(
        ".setting-item",
      ) as HTMLElement;
      if (titleSetting) {
        titleSetting.style.backgroundColor = "var(--background-modifier-error)";
        setTimeout(() => {
          titleSetting.style.backgroundColor = "";
        }, 1000);
      }
      return;
    }

    // Validate parent note is always required
    if (!this.parentNoteValue.trim()) {
      // Find parent note setting
      const settings = this.contentEl.querySelectorAll(".setting-item");
      const parentSetting = settings[1] as HTMLElement;
      if (parentSetting) {
        parentSetting.style.backgroundColor =
          "var(--background-modifier-error)";
        setTimeout(() => {
          parentSetting.style.backgroundColor = "";
        }, 1000);
      }
      return;
    }

    this.onSubmit(
      this.titleValue,
      this.parentNoteValue,
      this.areaValue,
      this.subareaValue,
      this.projectValue,
      this.noteTypeValue,
    );
    this.close();
  }
}

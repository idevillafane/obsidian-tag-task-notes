import { App } from "obsidian";
import { PluginSettings } from "../settings/Settings";
import { BaseNoteModal } from "./BaseNoteModal";

export class TaskNoteModal extends BaseNoteModal {
  private isTaskNote: boolean;
  private onSubmit: (
    title: string,
    area: string,
    subarea: string,
    project: string,
  ) => void;

  constructor(
    app: App,
    basePath: string,
    settings: PluginSettings,
    emojiMap: Map<string, string>,
    initialTitle: string,
    isTaskNote: boolean,
    onSubmit: (
      title: string,
      area: string,
      subarea: string,
      project: string,
    ) => void,
  ) {
    super(app, basePath, settings, emojiMap);
    this.titleValue = initialTitle;
    this.isTaskNote = isTaskNote;
    this.onSubmit = onSubmit;
  }

  onOpen() {
    const { contentEl } = this;

    // Modal title
    const titleText = this.isTaskNote
      ? "Create note from task"
      : "Create note from item";
    const titleEl = contentEl.createEl("h2", { text: titleText });
    titleEl.style.marginBottom = "1em";

    // Description
    const descEl = contentEl.createDiv({ cls: "setting-item-description" });
    descEl.setText(
      "Write a title. Organize your note by selecting its hierarchy project",
    );
    descEl.style.marginBottom = "1.5em";
    descEl.style.opacity = "0.7";

    // Title input field (full width) - usando método reutilizable
    this.createFullWidthTitleInput(contentEl);

    // Organization fields
    this.createOrganizationFields(contentEl);

    // Path preview
    this.createPathPreview(contentEl);

    // Action buttons
    this.createActionButtons(
      contentEl,
      "Create Note",
      "Create the note in the selected location",
    );
  }

  handleSubmit() {
    if (!this.titleValue.trim()) {
      // Show error - title is required
      return;
    }
    this.onSubmit(
      this.titleValue,
      this.areaValue,
      this.subareaValue,
      this.projectValue,
    );
    this.close();
  }
}

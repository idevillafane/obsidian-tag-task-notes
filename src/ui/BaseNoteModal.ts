import { App, Modal, Setting } from "obsidian";
import { PluginSettings } from "../settings/Settings";
import {
  AreaSuggest,
  SubareaSuggest,
  ProjectSuggest,
} from "./TextInputSuggest";

/**
 * Base class for note creation modals with shared functionality
 */
export abstract class BaseNoteModal extends Modal {
  protected basePath: string;
  protected settings: PluginSettings;
  protected emojiMap: Map<string, string>;
  protected titleValue: string = "";
  protected areaValue: string = "";
  protected subareaValue: string = "";
  protected projectValue: string = "";
  protected pathPreviewEl: HTMLElement;

  constructor(
    app: App,
    basePath: string,
    settings: PluginSettings,
    emojiMap: Map<string, string>,
  ) {
    super(app);
    this.basePath = basePath;
    this.settings = settings;
    this.emojiMap = emojiMap;
  }

  /**
   * Create title input field (standard Setting-based)
   */
  protected createTitleInput(contentEl: HTMLElement): void {
    new Setting(contentEl)
      .setName("Note title")
      .setDesc("The title for the new note")
      .addText((text) => {
        text.setPlaceholder("Enter note title...").onChange((value) => {
          this.titleValue = value;
          this.updatePathPreview();
        });
        text.setValue(this.titleValue);
        // Make the input field wider
        text.inputEl.style.width = "100%";
        setTimeout(() => text.inputEl.focus(), 10);
      });
  }

  /**
   * Create title input field (full-width style)
   */
  protected createFullWidthTitleInput(contentEl: HTMLElement): void {
    const titleInputSetting = new Setting(contentEl); //.setName("📝 Note title");
    titleInputSetting.settingEl.style.display = "block";
    titleInputSetting.nameEl.style.marginBottom = "0.5em";
    titleInputSetting.controlEl.style.display = "block";

    const titleInput = titleInputSetting.controlEl.createEl("input", {
      type: "text",
      placeholder: "Enter note title...",
      value: this.titleValue,
    });
    titleInput.style.width = "100%";
    titleInput.style.padding = "0.5em";
    titleInput.style.fontSize = "1em";
    titleInput.style.boxSizing = "border-box";
    titleInput.addEventListener("input", (e) => {
      this.titleValue = (e.target as HTMLInputElement).value;
      this.updatePathPreview();
    });
    setTimeout(() => titleInput.focus(), 10);
  }

  /**
   * Create separator line
   */
  protected createSeparator(contentEl: HTMLElement): void {
    contentEl.createEl("hr", {
      attr: {
        style:
          "margin: 1.5em 0; border: none; border-top: 1px solid var(--background-modifier-border);",
      },
    });
  }

  /**
   * Create organization section header
   */
  protected createOrganizationHeader(contentEl: HTMLElement): void {
    const orgHeader = contentEl.createEl("h3", {
      text: "Organization (optional)",
    });
    orgHeader.style.marginTop = "1.5em";
    orgHeader.style.marginBottom = "1em";
    orgHeader.style.fontSize = "1.1em";
  }

  /**
   * Create organization fields (Area, Subarea, Project)
   */
  protected createOrganizationFields(contentEl: HTMLElement): void {
    if (this.settings.enableArea) {
      new Setting(contentEl)
        .setName("🗃️ Area")
        .setDesc("Top-level category for your note")
        .addText((text) => {
          text.setPlaceholder("Select area...").onChange((value) => {
            this.areaValue = value;
            this.updatePathPreview();
          });

          new AreaSuggest(
            this.app,
            text.inputEl,
            this.basePath,
            this.emojiMap,
            this.settings.enableEmojiTags,
          );
        });
    }

    if (this.settings.enableSubarea) {
      new Setting(contentEl)
        .setName("📂 Subarea")
        .setDesc("Second-level category within the area")
        .addText((text) => {
          text.setPlaceholder("Select subarea...").onChange((value) => {
            this.subareaValue = value;
            this.updatePathPreview();
          });

          new SubareaSuggest(
            this.app,
            text.inputEl,
            this.basePath,
            () => this.areaValue,
            this.emojiMap,
            this.settings.enableEmojiTags,
          );
        });
    }

    if (this.settings.enableProject) {
      new Setting(contentEl)
        .setName("📄 Project")
        .setDesc("Specific project for the note")
        .addText((text) => {
          text.setPlaceholder("Select project...").onChange((value) => {
            this.projectValue = value;
            this.updatePathPreview();
          });

          new ProjectSuggest(
            this.app,
            text.inputEl,
            this.basePath,
            () => this.areaValue,
            () => this.subareaValue,
            this.emojiMap,
            this.settings.enableEmojiTags,
          );

          text.inputEl.addEventListener("keypress", (e) => {
            if (e.key === "Enter") {
              this.handleSubmit();
            }
          });
        });
    }
  }

  /**
   * Create path preview section
   */
  protected createPathPreview(contentEl: HTMLElement): void {
    const previewContainer = contentEl.createDiv({ cls: "setting-item" });
    const previewInfo = previewContainer.createDiv({
      cls: "setting-item-info",
    });
    previewInfo.createDiv({
      cls: "setting-item-name",
      //text: "📍 Note location",
    });

    this.pathPreviewEl = previewInfo.createDiv({
      cls: "setting-item-description",
    });
    this.updatePathPreview();

    this.pathPreviewEl.style.fontFamily = "var(--font-monospace)";
    this.pathPreviewEl.style.fontSize = "0.9em";
    this.pathPreviewEl.style.padding = "0.5em";
    this.pathPreviewEl.style.backgroundColor = "var(--background-secondary)";
    this.pathPreviewEl.style.borderRadius = "4px";
    this.pathPreviewEl.style.marginTop = "0.5em";
  }

  /**
   * Create action buttons (Create and Cancel)
   */
  protected createActionButtons(
    contentEl: HTMLElement,
    createButtonText: string = "Create Note",
    createButtonTooltip: string = "Create the note",
  ): void {
    contentEl.createDiv({ attr: { style: "height: 1em;" } });

    new Setting(contentEl)
      .addButton((btn) =>
        btn
          .setButtonText(createButtonText)
          .setCta()
          .setTooltip(createButtonTooltip)
          .onClick(() => {
            this.handleSubmit();
          }),
      )
      .addButton((btn) =>
        btn
          .setButtonText("Cancel")
          .setTooltip("Cancel without creating a note")
          .onClick(() => {
            this.close();
          }),
      );
  }

  /**
   * Update path preview with current values
   */
  protected updatePathPreview(): void {
    if (!this.pathPreviewEl) return;

    const parts: string[] = [];

    if (this.basePath) {
      parts.push(this.basePath);
    }

    if (this.areaValue) {
      parts.push(this.areaValue);
    }

    if (this.subareaValue) {
      parts.push(this.subareaValue);
    }

    if (this.projectValue) {
      parts.push(this.projectValue);
    }

    // Use title without timestamp or .md extension for preview
    const titleForFilename = this.titleValue.trim() || "Untitled";

    if (parts.length === 0) {
      this.pathPreviewEl.setText(`(vault root)/${titleForFilename}`);
      this.pathPreviewEl.style.opacity = "0.5";
    } else {
      const path = parts.join("/");
      this.pathPreviewEl.setText(`${path}/${titleForFilename}`);
      this.pathPreviewEl.style.opacity = "1";
    }
  }

  /**
   * Abstract method to be implemented by subclasses
   */
  abstract handleSubmit(): void;

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}

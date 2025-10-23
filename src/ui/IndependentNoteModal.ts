import { App, Modal, Setting, TFile } from "obsidian";
import { PluginSettings } from "../settings/Settings";
import { FileSuggest } from "./TextInputSuggest";
import {
  AreaSuggest,
  SubareaSuggest,
  ProjectSuggest,
} from "./TextInputSuggest";

export class IndependentNoteModal extends Modal {
  basePath: string;
  settings: PluginSettings;
  emojiMap: Map<string, string>;
  titleValue: string = "";
  parentNoteValue: string = "";
  areaValue: string = "";
  subareaValue: string = "";
  projectValue: string = "";
  onSubmit: (
    title: string,
    parentNote: string,
    area: string,
    subarea: string,
    project: string,
  ) => void;

  private pathPreviewEl: HTMLElement;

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
    ) => void,
  ) {
    super(app);
    this.basePath = basePath;
    this.settings = settings;
    this.emojiMap = emojiMap;
    this.onSubmit = onSubmit;
  }

  onOpen() {
    const { contentEl } = this;

    const titleEl = contentEl.createEl("h2", { text: "Create new note" });
    titleEl.style.marginBottom = "1em";

    const descEl = contentEl.createDiv({ cls: "setting-item-description" });
    descEl.setText(
      "Create a new note and link it to a parent note with a task",
    );
    descEl.style.marginBottom = "1.5em";
    descEl.style.opacity = "0.7";

    // Title input
    new Setting(contentEl)
      .setName("Note title")
      .setDesc("The title for the new note")
      .addText((text) => {
        text.setPlaceholder("Enter note title...").onChange((value) => {
          this.titleValue = value;
          this.updatePathPreview();
        });
        // Make the input field wider
        text.inputEl.style.width = "100%";
        setTimeout(() => text.inputEl.focus(), 10);
      });

    // Parent note selection (only show if not using daily note)
    if (!this.settings.useDailyNoteAsParent) {
      new Setting(contentEl)
        .setName("Parent note")
        .setDesc("The note where the task will be added")
        .addSearch((search) => {
          new FileSuggest(this.app, search.inputEl);
          search.setPlaceholder("Select parent note...").onChange((value) => {
            this.parentNoteValue = value;
          });
        });
    }

    contentEl.createEl("hr", {
      attr: {
        style:
          "margin: 1.5em 0; border: none; border-top: 1px solid var(--background-modifier-border);",
      },
    });

    contentEl.createDiv({
      cls: "setting-item-description",
      text: "Organization (optional)",
      attr: { style: "margin-bottom: 1em; font-weight: 500;" },
    });

    if (this.settings.enableArea) {
      new Setting(contentEl)
        .setName("🗃️ Area")
        .setDesc("Top-level category for your note")
        .addText((text) => {
          text
            .setPlaceholder("e.g., Work, Personal, Projects...")
            .onChange((value) => {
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
          text
            .setPlaceholder("e.g., Work, Personal, Projects...")
            .onChange((value) => {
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

    contentEl.createEl("hr", {
      attr: {
        style:
          "margin: 1.5em 0; border: none; border-top: 1px solid var(--background-modifier-border);",
      },
    });

    const previewContainer = contentEl.createDiv({ cls: "setting-item" });
    const previewInfo = previewContainer.createDiv({
      cls: "setting-item-info",
    });
    previewInfo.createDiv({
      cls: "setting-item-name",
      text: "📍 Note location",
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

    contentEl.createDiv({ attr: { style: "height: 1em;" } });

    new Setting(contentEl)
      .addButton((btn) =>
        btn
          .setButtonText("Create Note")
          .setCta()
          .setTooltip("Create the note and add task to parent")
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

  updatePathPreview() {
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

    // Generate timestamp for the filename
    const now = (window as any).moment();
    const timestamp = now.format("YYMMDDHHmmss");
    const filename = `${timestamp}.md`;

    if (parts.length === 0) {
      this.pathPreviewEl.setText(`(vault root)/${filename}`);
      this.pathPreviewEl.style.opacity = "0.5";
    } else {
      const path = parts.join("/");
      this.pathPreviewEl.setText(`${path}/${filename}`);
      this.pathPreviewEl.style.opacity = "1";
    }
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

    // Only validate parent note if not using daily note
    if (!this.settings.useDailyNoteAsParent && !this.parentNoteValue.trim()) {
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
    );
    this.close();
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}

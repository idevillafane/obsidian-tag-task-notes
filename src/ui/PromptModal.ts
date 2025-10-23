import { Modal, App, Setting, Notice } from "obsidian";

/**
 * Native Obsidian prompt modal for text input
 * Replaces @ophidian/core Prompt with pure Obsidian API
 */
export class PromptModal extends Modal {
  private result: string | null = null;
  private defaultValue: string = "";
  private pattern: RegExp | null = null;
  private onInvalidCallback: ((text: string) => void) | null = null;
  private onSubmit: (result: string | null) => void;
  private promptTitle: string;
  private promptContent: string;

  constructor(
    app: App,
    title: string,
    content: string,
    onSubmit: (result: string | null) => void,
  ) {
    super(app);
    this.promptTitle = title;
    this.promptContent = content;
    this.onSubmit = onSubmit;
  }

  setDefaultValue(value: string): this {
    this.defaultValue = value;
    return this;
  }

  setPattern(pattern: string): this {
    this.pattern = new RegExp(`^${pattern}$`);
    return this;
  }

  onInvalidEntry(callback: (text: string) => void): this {
    this.onInvalidCallback = callback;
    return this;
  }

  onOpen() {
    const { contentEl } = this;

    // Title
    contentEl.createEl("h2", { text: this.promptTitle });

    // Content/instructions
    if (this.promptContent) {
      const lines = this.promptContent.split("\n");
      lines.forEach((line) => {
        if (line.trim()) {
          contentEl.createEl("p", { text: line });
        }
      });
    }

    // Input field
    let inputEl: HTMLInputElement;
    new Setting(contentEl).addText((text) => {
      inputEl = text.inputEl;
      text.setValue(this.defaultValue).onChange((value) => {
        this.result = value;
      });

      // Auto-focus and select
      setTimeout(() => {
        text.inputEl.focus();
        text.inputEl.select();
      }, 10);

      // Handle Enter key
      text.inputEl.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
          this.submit();
        }
      });
    });

    // Buttons
    new Setting(contentEl)
      .addButton((btn) =>
        btn
          .setButtonText("OK")
          .setCta()
          .onClick(() => {
            this.submit();
          }),
      )
      .addButton((btn) =>
        btn.setButtonText("Cancel").onClick(() => {
          this.result = null;
          this.close();
          this.onSubmit(null);
        }),
      );
  }

  private submit() {
    const value = this.result || "";

    // Validate against pattern if provided
    if (this.pattern && !this.pattern.test(value)) {
      if (this.onInvalidCallback) {
        this.onInvalidCallback(value);
      } else {
        new Notice(`Invalid input: ${value}`);
      }
      return;
    }

    this.close();
    this.onSubmit(value);
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }

  /**
   * Static helper to promisify the modal
   */
  static async prompt(
    app: App,
    title: string,
    content: string,
    options?: {
      defaultValue?: string;
      pattern?: string;
      onInvalid?: (text: string) => void;
    },
  ): Promise<string | false> {
    return new Promise((resolve) => {
      const modal = new PromptModal(app, title, content, (result) => {
        resolve(result === null ? false : result);
      });

      if (options?.defaultValue) {
        modal.setDefaultValue(options.defaultValue);
      }

      if (options?.pattern) {
        modal.setPattern(options.pattern);
      }

      if (options?.onInvalid) {
        modal.onInvalidEntry(options.onInvalid);
      }

      modal.open();
    });
  }
}

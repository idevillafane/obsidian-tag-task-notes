import { Modal, App, Setting } from "obsidian";

/**
 * Native Obsidian confirmation modal
 * Replaces @ophidian/core Confirm with pure Obsidian API
 */
export class ConfirmModal extends Modal {
  private confirmTitle: string;
  private confirmContent: string | HTMLElement;
  private onSubmit: (confirmed: boolean) => void;
  private setupCallback: ((modal: ConfirmModal) => void) | null = null;
  public okButton: HTMLButtonElement | null = null;

  constructor(
    app: App,
    title: string,
    content: string | HTMLElement,
    onSubmit: (confirmed: boolean) => void,
  ) {
    super(app);
    this.confirmTitle = title;
    this.confirmContent = content;
    this.onSubmit = onSubmit;
  }

  /**
   * Setup callback for customizing the modal before opening
   */
  setup(callback: (modal: ConfirmModal) => void): this {
    this.setupCallback = callback;
    return this;
  }

  onOpen() {
    const { contentEl } = this;

    // Title
    contentEl.createEl("h2", { text: this.confirmTitle });

    // Content
    if (typeof this.confirmContent === "string") {
      contentEl.createEl("p", { text: this.confirmContent });
    } else {
      contentEl.appendChild(this.confirmContent);
    }

    // Buttons
    const buttonContainer = new Setting(contentEl);

    buttonContainer.addButton((btn) => {
      this.okButton = btn.buttonEl;
      btn
        .setButtonText("OK")
        .setCta()
        .onClick(() => {
          this.close();
          this.onSubmit(true);
        });
    });

    buttonContainer.addButton((btn) =>
      btn.setButtonText("Cancel").onClick(() => {
        this.close();
        this.onSubmit(false);
      }),
    );

    // Run setup callback if provided
    if (this.setupCallback) {
      this.setupCallback(this);
    }
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }

  /**
   * Static helper to promisify the modal
   */
  static async confirm(
    app: App,
    title: string,
    content: string | HTMLElement,
    options?: {
      setup?: (modal: ConfirmModal) => void;
    },
  ): Promise<boolean> {
    return new Promise((resolve) => {
      const modal = new ConfirmModal(app, title, content, (confirmed) => {
        resolve(confirmed);
      });

      if (options?.setup) {
        modal.setup(options.setup);
      }

      modal.open();
    });
  }
}

import { Modal, App, ButtonComponent } from "obsidian";

/**
 * Native Obsidian progress dialog
 * Replaces @ophidian/core Dialog with pure Obsidian API
 */
class ProgressModal extends Modal {
  private progressEl: HTMLProgressElement;
  private counterEl: HTMLDivElement;
  private messageEl: HTMLDivElement;
  private onCancel: () => void;

  constructor(app: App, title: string, message: string, onCancel: () => void) {
    super(app);
    this.onCancel = onCancel;
    this.titleEl.setText(title);

    // Message element
    this.messageEl = this.contentEl.createDiv({ text: message });
    this.messageEl.style.marginBottom = "1em";

    // Progress bar
    this.progressEl = this.contentEl.createEl("progress", {
      attr: { style: "width: 100%; margin-bottom: 0.5em;" },
    });
    this.progressEl.max = 100;
    this.progressEl.value = 0;

    // Counter
    this.counterEl = this.contentEl.createDiv({ text: "0%" });
    this.counterEl.style.textAlign = "center";
    this.counterEl.style.fontSize = "0.9em";
    this.counterEl.style.opacity = "0.7";

    // Cancel button
    const buttonContainer = this.contentEl.createDiv();
    buttonContainer.style.marginTop = "1em";
    buttonContainer.style.textAlign = "right";

    new ButtonComponent(buttonContainer).setButtonText("Cancel").onClick(() => {
      this.onCancel();
      this.close();
    });
  }

  setProgress(pct: number) {
    this.counterEl.textContent = `${pct}%`;
    this.progressEl.value = pct;
  }

  updateTitle(title: string) {
    this.titleEl.setText(title);
  }

  updateMessage(message: string) {
    this.messageEl.setText(message);
  }
}

/**
 * Progress tracker with cancellable modal
 * 100% native Obsidian implementation
 */
export class Progress {
  aborted = false;
  private modal: ProgressModal;

  constructor(app: App, title: string, message: string) {
    this.modal = new ProgressModal(
      app,
      title,
      message,
      () => (this.aborted = true),
    );
    this.modal.open();
  }

  async forEach(
    collection: any[],
    func: (
      item: any,
      index: number,
      collection: any[],
      progress: Progress,
    ) => Promise<void>,
  ) {
    try {
      if (this.aborted) return;
      let processed = 0,
        range = collection.length,
        accum = 0,
        pct = 0;
      for (const item of collection) {
        await func(item, processed++, collection, this);
        if (this.aborted) return;
        accum += 100;
        if (accum > range) {
          const remainder = accum % range,
            step = (accum - remainder) / range;
          this.modal.setProgress((pct += step));
          accum = remainder;
        }
      }
      if (pct < 100) this.modal.setProgress(100);
      return this;
    } finally {
      this.modal.close();
    }
  }

  set title(text: string) {
    this.modal.updateTitle(text);
  }

  set message(text: string) {
    this.modal.updateMessage(text);
  }
}

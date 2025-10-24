import { App, TAbstractFile, TFile, TFolder } from "obsidian";

export abstract class TextInputSuggest<T> {
  protected app: App;
  protected inputEl: HTMLInputElement;
  protected suggestEl: HTMLElement;
  protected suggestions: T[];
  protected selectedItem: number;
  protected isOpen: boolean;

  constructor(app: App, inputEl: HTMLInputElement) {
    this.app = app;
    this.inputEl = inputEl;
    this.selectedItem = -1;
    this.isOpen = false;

    this.suggestEl = createDiv("suggestion-container");
    document.body.appendChild(this.suggestEl);

    this.inputEl.addEventListener("input", this.onInputChanged.bind(this));
    this.inputEl.addEventListener("focus", this.onInputChanged.bind(this));
    this.inputEl.addEventListener("blur", () => {
      setTimeout(() => this.close(), 200);
    });
    this.inputEl.addEventListener("keydown", this.onKeyDown.bind(this));
  }

  abstract getSuggestions(inputStr: string): T[];
  abstract renderSuggestion(item: T, el: HTMLElement): void;
  abstract selectSuggestion(item: T): void;

  onInputChanged(): void {
    const inputStr = this.inputEl.value;
    this.suggestions = this.getSuggestions(inputStr);

    if (this.suggestions.length > 0) {
      this.open();
      this.renderSuggestions();
    } else {
      this.close();
    }
  }

  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.suggestEl.style.display = "block";

    const rect = this.inputEl.getBoundingClientRect();
    this.suggestEl.style.top = `${rect.bottom}px`;
    this.suggestEl.style.left = `${rect.left}px`;
    this.suggestEl.style.width = `${rect.width}px`;
  }

  close(): void {
    this.isOpen = false;
    this.suggestEl.style.display = "none";
    this.suggestEl.empty();
  }

  renderSuggestions(): void {
    this.suggestEl.empty();
    this.selectedItem = -1;

    this.suggestions.slice(0, 10).forEach((item, index) => {
      const div = this.suggestEl.createDiv("suggestion-item");
      this.renderSuggestion(item, div);

      div.addEventListener("click", () => {
        this.selectSuggestion(item);
        this.close();
      });

      div.addEventListener("mouseenter", () => {
        this.setSelectedItem(index);
      });
    });
  }

  setSelectedItem(index: number): void {
    const items = this.suggestEl.querySelectorAll(".suggestion-item");
    items.forEach((el, i) => {
      if (i === index) {
        el.addClass("is-selected");
      } else {
        el.removeClass("is-selected");
      }
    });
    this.selectedItem = index;
  }

  onKeyDown(event: KeyboardEvent): void {
    if (!this.isOpen) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      this.setSelectedItem((this.selectedItem + 1) % this.suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      this.setSelectedItem(
        (this.selectedItem - 1 + this.suggestions.length) %
          this.suggestions.length,
      );
    } else if (event.key === "Enter" && this.selectedItem >= 0) {
      event.preventDefault();
      this.selectSuggestion(this.suggestions[this.selectedItem]);
      this.close();
    } else if (event.key === "Escape") {
      event.preventDefault();
      this.close();
    }
  }
}

export class FolderSuggest extends TextInputSuggest<TFolder> {
  getSuggestions(inputStr: string): TFolder[] {
    const folders: TFolder[] = [];
    const lowerInput = inputStr.toLowerCase();

    this.app.vault.getAllLoadedFiles().forEach((file: TAbstractFile) => {
      if (
        file instanceof TFolder &&
        file.path.toLowerCase().includes(lowerInput)
      ) {
        folders.push(file);
      }
    });

    return folders.slice(0, 10);
  }

  renderSuggestion(folder: TFolder, el: HTMLElement): void {
    el.setText(folder.path);
  }

  selectSuggestion(folder: TFolder): void {
    this.inputEl.value = folder.path;
    this.inputEl.dispatchEvent(new Event("input"));
  }
}

export class FileSuggest extends TextInputSuggest<TFile> {
  getSuggestions(inputStr: string): TFile[] {
    const files: TFile[] = [];
    const lowerInput = inputStr.toLowerCase();

    this.app.vault.getMarkdownFiles().forEach((file: TFile) => {
      if (file.path.toLowerCase().includes(lowerInput)) {
        files.push(file);
      }
    });

    return files.slice(0, 10);
  }

  renderSuggestion(file: TFile, el: HTMLElement): void {
    el.setText(file.path);
  }

  selectSuggestion(file: TFile): void {
    this.inputEl.value = file.path;
    this.inputEl.dispatchEvent(new Event("input"));
  }
}

export class AreaSuggest extends TextInputSuggest<TFolder> {
  basePath: string;
  emojiMap: Map<string, string>;
  enableEmojiTags: boolean;

  constructor(
    app: App,
    inputEl: HTMLInputElement,
    basePath: string,
    emojiMap: Map<string, string>,
    enableEmojiTags: boolean,
  ) {
    super(app, inputEl);
    this.basePath = basePath;
    this.emojiMap = emojiMap;
    this.enableEmojiTags = enableEmojiTags;
  }

  getSuggestions(inputStr: string): TFolder[] {
    const folders: TFolder[] = [];
    const lowerInput = inputStr.toLowerCase();
    const baseFolder = this.app.vault.getAbstractFileByPath(this.basePath);

    if (!(baseFolder instanceof TFolder)) return [];

    baseFolder.children.forEach((child: TAbstractFile) => {
      if (
        child instanceof TFolder &&
        child.name.toLowerCase().includes(lowerInput)
      ) {
        folders.push(child);
      }
    });

    return folders.slice(0, 10);
  }

  renderSuggestion(folder: TFolder, el: HTMLElement): void {
    if (this.enableEmojiTags) {
      const tag = this.emojiMap.get(folder.name.toLowerCase());
      if (tag) {
        const emojiMatch = tag.match(/^#(.+)$/);
        if (emojiMatch) {
          el.setText(`${emojiMatch[1]} ${folder.name}`);
        } else {
          el.setText(folder.name);
        }
      } else {
        el.setText(folder.name);
      }
    } else {
      el.setText(folder.name);
    }
  }

  selectSuggestion(folder: TFolder): void {
    this.inputEl.value = folder.name;
    this.inputEl.dispatchEvent(new Event("input"));
  }
}

export class SubareaSuggest extends TextInputSuggest<TFolder> {
  basePath: string;
  getArea: () => string;
  emojiMap: Map<string, string>;
  enableEmojiTags: boolean;

  constructor(
    app: App,
    inputEl: HTMLInputElement,
    basePath: string,
    getArea: () => string,
    emojiMap: Map<string, string>,
    enableEmojiTags: boolean,
  ) {
    super(app, inputEl);
    this.basePath = basePath;
    this.getArea = getArea;
    this.emojiMap = emojiMap;
    this.enableEmojiTags = enableEmojiTags;
  }

  getSuggestions(inputStr: string): TFolder[] {
    const folders: TFolder[] = [];
    const lowerInput = inputStr.toLowerCase();
    const area = this.getArea();
    if (!area) return [];

    const areaPath = this.basePath ? `${this.basePath}/${area}` : area;
    const areaFolder = this.app.vault.getAbstractFileByPath(areaPath);

    if (!(areaFolder instanceof TFolder)) return [];

    areaFolder.children.forEach((child: TAbstractFile) => {
      if (
        child instanceof TFolder &&
        child.name.toLowerCase().includes(lowerInput)
      ) {
        folders.push(child);
      }
    });

    return folders.slice(0, 10);
  }

  renderSuggestion(folder: TFolder, el: HTMLElement): void {
    if (this.enableEmojiTags) {
      const area = this.getArea();
      const mapKey = `${area}/${folder.name}`.toLowerCase();
      const tag = this.emojiMap.get(mapKey);
      if (tag) {
        const emojiMatch = tag.match(/^#.+\/(.+)$/);
        if (emojiMatch) {
          el.setText(`${emojiMatch[1]} ${folder.name}`);
        } else {
          el.setText(folder.name);
        }
      } else {
        el.setText(folder.name);
      }
    } else {
      el.setText(folder.name);
    }
  }

  selectSuggestion(folder: TFolder): void {
    this.inputEl.value = folder.name;
    this.inputEl.dispatchEvent(new Event("input"));
  }
}

export class ProjectSuggest extends TextInputSuggest<TFolder> {
  basePath: string;
  getArea: () => string;
  getSubarea: () => string;
  emojiMap: Map<string, string>;
  enableEmojiTags: boolean;

  constructor(
    app: App,
    inputEl: HTMLInputElement,
    basePath: string,
    getArea: () => string,
    getSubarea: () => string,
    emojiMap: Map<string, string>,
    enableEmojiTags: boolean,
  ) {
    super(app, inputEl);
    this.basePath = basePath;
    this.getArea = getArea;
    this.getSubarea = getSubarea;
    this.emojiMap = emojiMap;
    this.enableEmojiTags = enableEmojiTags;
  }

  getSuggestions(inputStr: string): TFolder[] {
    const folders: TFolder[] = [];
    const lowerInput = inputStr.toLowerCase();
    const area = this.getArea();
    const subarea = this.getSubarea();
    if (!area || !subarea) return [];

    const projectPath = [this.basePath, area, subarea]
      .filter((p) => p)
      .join("/");
    const projectFolder = this.app.vault.getAbstractFileByPath(projectPath);

    if (!(projectFolder instanceof TFolder)) return [];

    projectFolder.children.forEach((child: TAbstractFile) => {
      if (
        child instanceof TFolder &&
        child.name.toLowerCase().includes(lowerInput)
      ) {
        folders.push(child);
      }
    });

    return folders.slice(0, 10);
  }

  renderSuggestion(folder: TFolder, el: HTMLElement): void {
    if (this.enableEmojiTags) {
      const area = this.getArea();
      const subarea = this.getSubarea();
      const mapKey = `${area}/${subarea}/${folder.name}`.toLowerCase();
      const tag = this.emojiMap.get(mapKey);
      if (tag) {
        const parts = tag.split("/");
        if (parts.length >= 3) {
          const projectPart = parts[parts.length - 1];
          // If the project part is the same as the folder name, just show the name.
          if (projectPart !== folder.name) {
            el.setText(`${projectPart} ${folder.name}`);
          } else {
            el.setText(folder.name);
          }
        } else {
          el.setText(folder.name);
        }
      } else {
        el.setText(folder.name);
      }
    } else {
      el.setText(folder.name);
    }
  }

  selectSuggestion(folder: TFolder): void {
    this.inputEl.value = folder.name;
    this.inputEl.dispatchEvent(new Event("input"));
  }
}

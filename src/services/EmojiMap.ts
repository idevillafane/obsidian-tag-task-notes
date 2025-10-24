import { App, Notice, TFile, TFolder, TAbstractFile } from "obsidian";
import { PluginSettings } from "../settings/Settings";

export class EmojiMapService {
  private app: App;
  private settings: PluginSettings;
  private emojiMap: Map<string, string>;

  constructor(
    app: App,
    settings: PluginSettings,
    emojiMap: Map<string, string>,
  ) {
    this.app = app;
    this.settings = settings;
    this.emojiMap = emojiMap;
  }

  async loadEmojiMap(): Promise<void> {
    this.emojiMap.clear();

    if (!this.settings.enableEmojiTags || !this.settings.emojiMapPath) {
      console.log(
        "Emoji map not loaded: enableEmojiTags=",
        this.settings.enableEmojiTags,
        "emojiMapPath=",
        this.settings.emojiMapPath,
      );
      return;
    }

    let filePath = this.settings.emojiMapPath;
    if (!filePath.endsWith(".md")) {
      filePath += ".md";
    }

    console.log("Loading emoji map from:", filePath);

    let file = this.app.vault.getAbstractFileByPath(filePath);

    if (!file) {
      const pathWithoutExtension = filePath.replace(/\.md$/, "");
      file = this.app.vault.getAbstractFileByPath(pathWithoutExtension);
      console.log(
        "Tried without extension:",
        pathWithoutExtension,
        "Found:",
        !!file,
      );
    }

    if (!(file instanceof TFile)) {
      console.log("Emoji map file not found. Tried:", filePath);
      console.log(
        "All markdown files:",
        this.app.vault.getMarkdownFiles().map((f) => f.path),
      );
      new Notice(`Emoji map file not found: ${filePath}`);
      return;
    }

    console.log("Found file:", file.path);

    try {
      const content = await this.app.vault.read(file);
      console.log("Emoji map content:", content);

      const lines = content.split("\n");
      for (const line of lines) {
        const match = line.match(/^\s*(?:- )?(.+?)\s+::\s+(#.+)$/);
        if (match) {
          const path = match[1].trim();
          const tag = match[2].trim();
          this.emojiMap.set(path.toLowerCase(), tag);
          console.log("Mapped:", path, "->", tag);
        }
      }
      console.log("Emoji map loaded. Total entries:", this.emojiMap.size);
      new Notice(`Emoji map loaded: ${this.emojiMap.size} entries`);
    } catch (error) {
      console.error("Error loading emoji map:", error);
      new Notice(`Error loading emoji map: ${error.message}`);
    }
  }

  async generateEmojiMap(): Promise<void> {
    if (!this.settings.emojiMapPath) {
      new Notice("Please set emoji map file path first");
      return;
    }

    const filePath = this.settings.emojiMapPath.endsWith(".md")
      ? this.settings.emojiMapPath
      : `${this.settings.emojiMapPath}.md`;

    const existingMap = new Map<string, string>();
    const usedEmojis = new Set<string>();

    try {
      const existingFile = this.app.vault.getAbstractFileByPath(filePath);
      if (existingFile instanceof TFile) {
        const content = await this.app.vault.read(existingFile);
        const lines = content.split("\n");
        for (const line of lines) {
          const match = line.match(/^\s*(?:- )?(.+?)\s+::\s+(#.+)$/);
          if (match) {
            const path = match[1].trim();
            const tag = match[2].trim();
            existingMap.set(path.toLowerCase(), tag);
            // Extract emojis from tag to prevent reuse
            tag
              .replace(/#/g, "")
              .split("/")
              .forEach((part) => {
                if (part && /\p{Emoji}/u.test(part)) {
                  usedEmojis.add(part);
                }
              });
          }
        }
      }
    } catch (error) {
      console.error("Could not read existing emoji map:", error);
      new Notice(
        "Could not read existing emoji map. A new one will be created.",
      );
    }

    const animalEmojis = [
      "🐶",
      "🐱",
      "🐭",
      "🐹",
      "🐰",
      "🦊",
      "🐻",
      "🐼",
      "🐨",
      "🐯",
      "🦁",
      "🐮",
      "🐷",
      "🐸",
      "🐵",
      "🐔",
      "🐧",
      "🐦",
      "🐤",
      "🦆",
      "🦅",
      "🦉",
      "🦇",
      "🐺",
      "🐗",
      "🐴",
      "🦄",
      "🐝",
      "🐛",
      "🦋",
      "🐌",
      "🐞",
      "🐜",
      "🦟",
      "🦗",
      "🕷️",
      "🦂",
      "🐢",
      "🐍",
      "🦎",
      "🦖",
      "🦕",
      "🐙",
      "🦑",
      "🦐",
      "🦞",
      "🦀",
      "🐡",
      "🐠",
      "🐟",
      "🐬",
      "🐳",
      "🐋",
      "🦈",
      "🐊",
      "🐅",
      "🐆",
      "🦓",
      "🦍",
      "🦧",
      "🐘",
      "🦛",
      "🦏",
      "🐪",
      "🐫",
      "🦒",
      "🦘",
      "🦬",
      "🐃",
      "🐂",
    ];

    const basePath = this.settings.noteFolder;
    const baseFolder = this.app.vault.getAbstractFileByPath(basePath);

    if (!(baseFolder instanceof TFolder)) {
      new Notice("Base folder not found");
      return;
    }

    const getRandomEmoji = () => {
      const available = animalEmojis.filter((e) => !usedEmojis.has(e));
      if (available.length === 0) return "❓"; // Fallback emoji
      const emoji = available[Math.floor(Math.random() * available.length)];
      usedEmojis.add(emoji);
      return emoji;
    };

    const finalMap = new Map<string, string>(existingMap);

    baseFolder.children.forEach((area) => {
      if (area instanceof TFolder) {
        const areaPath = area.name;
        let areaTag = finalMap.get(areaPath.toLowerCase());
        if (!areaTag) {
          const areaEmoji = getRandomEmoji();
          areaTag = `#${areaEmoji}`;
          finalMap.set(areaPath.toLowerCase(), areaTag);
        }

        area.children.forEach((subarea) => {
          if (subarea instanceof TFolder) {
            const subareaPath = `${areaPath}/${subarea.name}`;
            let subareaTag = finalMap.get(subareaPath.toLowerCase());
            if (!subareaTag) {
              const subareaEmoji = getRandomEmoji();
              subareaTag = `${areaTag}/${subareaEmoji}`;
              finalMap.set(subareaPath.toLowerCase(), subareaTag);
            }

            subarea.children.forEach((project) => {
              if (project instanceof TFolder) {
                const projectPath = `${subareaPath}/${project.name}`;
                if (!finalMap.has(projectPath.toLowerCase())) {
                  const projectTag = `${subareaTag}/${project.name}`;
                  finalMap.set(projectPath.toLowerCase(), projectTag);
                }
              }
            });
          }
        });
      }
    });

    const mapLines: string[] = ["# Emoji Tag Map", ""];

    const sortedAreas = [...baseFolder.children].sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    sortedAreas.forEach((area) => {
      if (area instanceof TFolder) {
        const areaPath = area.name;
        const areaTag = finalMap.get(areaPath.toLowerCase());
        if (areaTag) {
          mapLines.push(`- ${areaPath} :: ${areaTag}`);
        }

        const sortedSubAreas = [...area.children].sort((a, b) =>
          a.name.localeCompare(b.name),
        );

        sortedSubAreas.forEach((subarea) => {
          if (subarea instanceof TFolder) {
            const subareaPath = `${areaPath}/${subarea.name}`;
            const subareaTag = finalMap.get(subareaPath.toLowerCase());
            if (subareaTag) {
              mapLines.push(`  - ${subareaPath} :: ${subareaTag}`);
            }

            const sortedProjects = [...subarea.children].sort((a, b) =>
              a.name.localeCompare(b.name),
            );

            sortedProjects.forEach((project) => {
              if (project instanceof TFolder) {
                const projectPath = `${subareaPath}/${project.name}`;
                const projectTag = finalMap.get(projectPath.toLowerCase());
                if (projectTag) {
                  mapLines.push(`    - ${projectPath} :: ${projectTag}`);
                }
              }
            });
          }
        });
      }
    });

    const content = mapLines.join("\n");

    try {
      const existingFile = this.app.vault.getAbstractFileByPath(filePath);
      if (existingFile instanceof TFile) {
        await this.app.vault.modify(existingFile, content);
      } else {
        await this.app.vault.create(filePath, content);
      }
      new Notice(
        "Emoji map generated successfully. Existing tags were preserved.",
      );
    } catch (error) {
      new Notice(`Error generating emoji map: ${error.message}`);
    }
  }
}

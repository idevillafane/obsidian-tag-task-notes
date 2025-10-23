/**
 * Service for building emoji tags from path components
 */
export class EmojiTagBuilder {
  private emojiMap: Map<string, string>;
  private enableEmojiTags: boolean;

  constructor(emojiMap: Map<string, string>, enableEmojiTags: boolean) {
    this.emojiMap = emojiMap;
    this.enableEmojiTags = enableEmojiTags;
  }

  /**
   * Build a tag from path components
   * If emoji tags are enabled and emojis are available, use emojis
   * Otherwise, use plain text
   */
  buildTag(components: string[]): string {
    if (this.enableEmojiTags && this.emojiMap.size > 0) {
      return this.buildEmojiTag(components);
    } else {
      return this.buildPlainTag(components);
    }
  }

  /**
   * Build a plain text tag from components
   * Example: ["Work", "Projects", "Plugin"] -> "#Work/Projects/Plugin"
   */
  private buildPlainTag(components: string[]): string {
    return "#" + components.join("/");
  }

  /**
   * Build an emoji tag from components using the emoji map
   * If a level doesn't have an emoji, use plain text for that level
   * Example: ["Work", "Projects"] -> "#💼/💻" (if mapped)
   */
  private buildEmojiTag(components: string[]): string {
    const tagParts: string[] = [];
    let accumulatedPath = "";

    for (let i = 0; i < components.length; i++) {
      const component = components[i];
      accumulatedPath = i === 0 ? component : `${accumulatedPath}/${component}`;

      const emojiTag = this.emojiMap.get(accumulatedPath.toLowerCase());

      if (emojiTag) {
        // Extract only the last part of the emoji tag
        // Example: "#💼/💻" → "💻"
        const emojiParts = emojiTag.replace(/^#/, "").split("/");
        tagParts.push(emojiParts[emojiParts.length - 1]);
      } else {
        // No emoji available, use plain text component
        tagParts.push(component);
      }
    }

    return "#" + tagParts.join("/");
  }
}

import { Tag } from "./Tag";

export class Replacement {
  fromTag: Tag;
  toTag: Tag;
  inString: (text: string, pos?: number) => string;
  inArray: (tags: string[], skipOdd: boolean, isAlias: boolean) => string[];
  willMergeTags: (tagNames: string[]) => [Tag, Tag] | undefined;

  constructor(fromTag: Tag, toTag: Tag) {
    this.fromTag = fromTag;
    this.toTag = toTag;
    const cache = Object.assign(Object.create(null), {
      [fromTag.tag]: toTag.tag,
      [fromTag.name]: toTag.name,
    });

    this.inString = function (text: string, pos = 0) {
      return (
        text.slice(0, pos) + toTag.tag + text.slice(pos + fromTag.tag.length)
      );
    };

    this.inArray = (
      tags: string[],
      skipOdd: boolean,
      isAlias: boolean,
    ): string[] => {
      return tags.map((t, i) => {
        if (skipOdd && i & 1) return t; // leave odd entries (separators) alone
        if (!t || typeof t !== "string") return t;
        if (isAlias) {
          if (!t.startsWith("#") || !Tag.isTag(t)) return t;
        } else if (/[ ,\n]/.test(t)) {
          return this.inArray(t.split(/([, \n]+)/), true, isAlias).join("");
        }
        if (cache[t]) return cache[t];
        const lc = t.toLowerCase();
        if (cache[lc]) {
          return (cache[t] = cache[lc]);
        } else if (lc.startsWith(fromTag.canonical_prefix)) {
          return (cache[t] = cache[lc] = this.inString(t));
        } else if (("#" + lc).startsWith(fromTag.canonical_prefix)) {
          return (cache[t] = cache[lc] = this.inString("#" + t).slice(1));
        }
        return (cache[t] = cache[lc] = t);
      }) as string[];
    };

    this.willMergeTags = (tagNames: string[]): [Tag, Tag] | undefined => {
      if (fromTag.canonical === toTag.canonical) return;

      const existing = new Set(tagNames.map((s) => s.toLowerCase()));

      for (const tagName of tagNames.filter(this.fromTag.matches)) {
        const changed = this.inString(tagName);
        if (existing.has(changed.toLowerCase()))
          return [new Tag(tagName), new Tag(changed)];
      }
    };
  }
}

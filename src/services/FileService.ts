import { App, Notice } from "obsidian";
import { CST, parseDocument, YAMLMap, YAMLSeq } from "yaml";
import { Replacement } from "../models/Replacement";
import { Tag } from "../models/Tag";

export class FileService {
  app: App;
  filename: string;
  basename: string;
  tagPositions: any[];
  hasFrontMatter: boolean;

  constructor(
    app: App,
    filename: string,
    tagPositions: any[],
    hasFrontMatter: boolean,
  ) {
    this.app = app;
    this.filename = filename;
    this.basename = filename.split("/").pop() || "";
    this.tagPositions = tagPositions;
    this.hasFrontMatter = !!hasFrontMatter;
  }

  async renamed(replace: Replacement): Promise<boolean | undefined> {
    const file = this.app.vault.getAbstractFileByPath(this.filename);
    if (!file) return;
    const original = await this.app.vault.read(file as any);
    let text = original;

    for (const {
      position: { start, end },
      tag,
    } of this.tagPositions) {
      if (text.slice(start.offset, end.offset) !== tag) {
        const msg = `File ${this.filename} has changed; skipping`;
        new Notice(msg);
        console.error(msg);
        console.debug(text.slice(start.offset, end.offset), tag);
        return;
      }
      text = replace.inString(text, start.offset);
    }

    if (this.hasFrontMatter) text = this.replaceInFrontMatter(text, replace);

    if (text !== original) {
      await this.app.vault.modify(file as any, text);
      return true;
    }
    return false;
  }

  replaceInFrontMatter(text: string, replace: Replacement): string {
    const [empty, frontMatter] = text.split(/^---\r?$\n?/m, 2);

    if (
      empty.trim() !== "" ||
      !frontMatter ||
      !frontMatter.trim() ||
      !frontMatter.includes("\n---")
    )
      return text;

    const parsed = parseDocument(frontMatter, { keepSourceTokens: true });
    if (parsed.errors.length) {
      const error = `YAML issue with ${this.filename}: ${parsed.errors[0]}`;
      console.error(error);
      new Notice(error + "; skipping frontmatter");
      return text;
    }

    let changed = false;
    const json = parsed.toJSON();

    function setInNode(node: any, value: any, afterKey = false) {
      CST.setScalarValue(node.srcToken, value, { afterKey });
      changed = true;
      node.value = value;
    }

    function processField(prop: string, isAlias: boolean) {
      const node = parsed.get(prop, true);
      if (!node) return;
      const field = json[prop];
      if (!field || !field.length) return;
      if (typeof field === "string") {
        const parts = field.split(isAlias ? /(^\s+|\s*,\s*|\s+$)/ : /([\s,]+)/);
        const after = replace.inArray(parts, true, isAlias).join("");
        if (field != after) setInNode(node, after, true);
      } else if (Array.isArray(field) && node instanceof YAMLSeq) {
        replace.inArray(field, false, isAlias).forEach((v, i) => {
          if (field[i] !== v) setInNode(node.get(i, true), v);
        });
      }
    }

    if (parsed.contents instanceof YAMLMap) {
      for (const { key } of parsed.contents.items) {
        const prop = (key as any).value;
        if (/^tags?$/i.test(prop)) {
          processField(prop, false);
        } else if (/^alias(es)?$/i.test(prop)) {
          processField(prop, true);
        }
      }
    }
    if (changed && parsed.contents && parsed.contents.srcToken) {
      return text.replace(frontMatter, CST.stringify(parsed.contents.srcToken));
    }
    return text;
  }
}

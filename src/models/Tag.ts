const tagBody =
  /^#[^\u2000-\u206F\u2E00-\u2E7F'!"#$%&()*+,.:;<=>?@^`{|}~\\[\]\\\\\s]+$/;

export class Tag {
  name: string;
  tag: string;
  canonical: string;
  canonical_prefix: string;
  matches: (text: string) => boolean;

  constructor(name: string) {
    const hashed = (this.tag = Tag.toTag(name)),
      canonical = (this.canonical = hashed.toLowerCase()),
      canonical_prefix = (this.canonical_prefix = canonical + "/");
    this.name = hashed.slice(1);
    this.matches = function (text: string) {
      text = text.toLowerCase();
      return text == canonical || text.startsWith(canonical_prefix);
    };
  }

  toString() {
    return this.tag;
  }

  static isTag(s: string) {
    return tagBody.test(s);
  }

  static toTag(name: string) {
    while (name.startsWith("##")) name = name.slice(1);
    return name.startsWith("#") ? name : "#" + name;
  }

  static toName(tag: string) {
    return this.toTag(tag).slice(1);
  }

  static canonical(name: string) {
    return Tag.toTag(name).toLowerCase();
  }
}

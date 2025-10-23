import { Progress } from "../ui/Progress";
import {
  App,
  Notice,
  parseFrontMatterAliases,
  parseFrontMatterTags,
} from "obsidian";
import { Tag } from "../models/Tag";
import { Replacement } from "../models/Replacement";
import { FileService } from "./FileService";
import { TagValidator } from "./tags/TagValidator";
import { ConfirmModal } from "../ui/ConfirmModal";

/**
 * Main service for renaming tags throughout the vault
 * 100% native Obsidian implementation
 *
 * @param app - Obsidian App instance
 * @param tagName - The tag to rename (required, comes from context menu)
 */
export async function renameTag(app: App, tagName: string) {
  // Prompt for the new name
  const newName = await TagValidator.promptForNewName(app, tagName, tagName);
  if (newName === false) return; // cancelled

  if (!newName || newName === tagName) {
    return new Notice("Unchanged or empty tag: No changes made.");
  }

  const oldTag = new Tag(tagName),
    newTag = new Tag(newName),
    replace = new Replacement(oldTag, newTag),
    clashing = replace.willMergeTags(
      allTags(app).reverse(), // find longest clash first
    ),
    shouldAbort =
      clashing && (await shouldAbortDueToClash(app, clashing, oldTag, newTag));
  if (shouldAbort) return;

  const targets = await findTargets(app, oldTag);
  if (!targets) return;

  const progress = new Progress(
    app,
    `Renaming to #${newName}/*`,
    "Processing files...",
  );
  let renamed = 0;
  await progress.forEach(targets, async (target: FileService) => {
    progress.message = "Processing " + target.basename;
    if (await target.renamed(replace)) renamed++;
  });

  return new Notice(
    `Operation ${progress.aborted ? "cancelled" : "complete"}: ${renamed} file(s) updated`,
  );
}

/**
 * Get all tags in the vault
 */
function allTags(app: App): string[] {
  // Use Obsidian's built-in metadata cache API to get all tags efficiently
  // This returns an object where keys are tag names and values are their counts
  return Object.keys((app.metadataCache as any).getTags());
}

/**
 * Find all files that contain the tag
 */
export async function findTargets(
  app: App,
  tag: Tag,
): Promise<FileService[] | undefined> {
  const targets: FileService[] = [];
  const progress = new Progress(
    app,
    `Searching for ${tag}/*`,
    "Matching files...",
  );
  await progress.forEach(
    app.vault.getMarkdownFiles().map((f) => f.path),
    async (filename: string) => {
      let { frontmatter, tags } = app.metadataCache.getCache(filename) || {};
      tags = (tags || [])
        .filter((t: any) => t.tag && tag.matches(t.tag))
        .reverse(); // last positions first
      const fmtags = (parseFrontMatterTags(frontmatter) || []).filter(
        tag.matches,
      );
      const aliasTags = (parseFrontMatterAliases(frontmatter) || [])
        .filter(Tag.isTag)
        .filter(tag.matches);
      if (tags.length || fmtags.length || aliasTags.length)
        targets.push(
          new FileService(
            app,
            filename,
            tags,
            fmtags.length + aliasTags.length > 0,
          ),
        );
    },
  );
  if (!progress.aborted) return targets;
}

/**
 * Ask user for confirmation when tags will be merged
 */
async function shouldAbortDueToClash(
  app: App,
  [origin, clash]: [Tag, Tag],
  oldTag: Tag,
  newTag: Tag,
): Promise<boolean> {
  const contentEl = document.createElement("p");
  contentEl.innerHTML = `Renaming <code>${oldTag}</code> to <code>${newTag}</code> will merge ${
    origin.canonical === oldTag.canonical
      ? `these tags`
      : `multiple tags
                    into existing tags (such as <code>${origin}</code>
                    merging with <code>${clash}</code>)`
  }.<br><br>
            This <b>cannot</b> be undone.  Do you wish to proceed?`;

  const confirmed = await ConfirmModal.confirm(
    app,
    "WARNING: No Undo!",
    contentEl,
    {
      setup: (modal) => {
        if (modal.okButton) {
          modal.okButton.addClass("mod-warning");
        }
      },
    },
  );

  return !confirmed;
}

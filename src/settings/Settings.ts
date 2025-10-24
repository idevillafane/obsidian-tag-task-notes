export type TaskInsertPosition = "end" | "start" | "heading";
export type NoteType = "task-note" | "project-note";

export interface PluginSettings {
  noteFolder: string;
  useTemplate: boolean;
  templatePath: string;
  includeTimestampInTitle: boolean;
  enableContextMenu: boolean;
  enableRibbon: boolean;
  enableArea: boolean;
  enableSubarea: boolean;
  enableProject: boolean;
  enableEmojiTags: boolean;
  emojiMapPath: string;
  // Settings for independent note creation
  taskInsertPosition: TaskInsertPosition;
  taskInsertHeading: string;
  useDailyNoteAsParent: boolean;
  defaultNoteType: NoteType;
  // Date and time customization
  customizeDateTimeFormat: boolean;
  customDateFormat: string;
  customTimeFormat: string;
  skipParentFromDailyNote: boolean;
}

export const DEFAULT_SETTINGS: PluginSettings = {
  noteFolder: "",
  useTemplate: false,
  templatePath: "",
  includeTimestampInTitle: true,
  enableContextMenu: true,
  enableRibbon: true,
  enableArea: true,
  enableSubarea: true,
  enableProject: true,
  enableEmojiTags: false,
  emojiMapPath: "",
  taskInsertPosition: "end",
  taskInsertHeading: "Tasks",
  useDailyNoteAsParent: false,
  defaultNoteType: "task-note",
  // Date and time customization defaults
  customizeDateTimeFormat: false,
  customDateFormat: "DD/MM/YYYY",
  customTimeFormat: "HH:mm",
  skipParentFromDailyNote: false,
};

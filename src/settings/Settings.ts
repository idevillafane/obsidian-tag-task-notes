export type TaskInsertPosition = "end" | "start" | "heading";

export interface PluginSettings {
  noteFolder: string;
  useTemplate: boolean;
  templatePath: string;
  enableCommandPalette: boolean;
  enableHotkey: boolean;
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
}

export const DEFAULT_SETTINGS: PluginSettings = {
  noteFolder: "",
  useTemplate: false,
  templatePath: "",
  enableCommandPalette: true,
  enableHotkey: true,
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
};

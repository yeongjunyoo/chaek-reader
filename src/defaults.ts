import type {
  ReadSettings,
  VoiceSettings,
  SubtitleSettings,
  ThemeName,
} from "./types";
export const readingDefaults: ReadSettings = {
  theme: "original",
  font: "apple",
  size: 19,
  lineHeight: 1.75,
  letterSpacing: 0,
  paragraphSpacing: 0.75,
  spread: true,
  scroll: false,
  brightness: 1,
  alignment: "justify",
  pageTurn: "curl",
  turnDuration: 550,
  fontPresetVersion: 1,
};
export const voiceDefaults: VoiceSettings = {
  engine: "edge",
  voice: "ko-KR-SunHiNeural",
  language: "ko",
  rate: 1,
  pitch: 0,
  volume: 0.8,
  sleep: 0,
  follow: true,
  modelId: "supertonic-3",
  threads: 2,
  quality: "balanced",
  presetVersion: 3,
};
export const subtitleDefaults: SubtitleSettings = {
  size: 30,
  color: "#ffffff",
  activeColor: "#ffaf50",
  background: 0.12,
  lines: 2,
  font: "sans-serif",
  outline: 2,
  align: "center",
  alwaysOnTop: true,
};
export const themes: Record<
  ThemeName,
  { name: string; bg: string; fg: string; font?: string }
> = {
  original: { name: "Original", bg: "#ffffff", fg: "#292723" },
  quiet: { name: "Quiet", bg: "#faf6ee", fg: "#403a32" },
  paper: { name: "Paper", bg: "#f3e8d0", fg: "#493d2a" },
  bold: { name: "Bold", bg: "#fffdf6", fg: "#171717" },
  calm: { name: "Calm", bg: "#e0e1df", fg: "#303333" },
  focus: { name: "Focus", bg: "#171818", fg: "#d9d7d3" },
};
export const fontFamilies: Record<string, string> = {
  apple:
    '"Apple SD Gothic Neo", "Noto Sans KR Variable", "Malgun Gothic", sans-serif',
  sans:
    '"Noto Sans KR Variable", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
  serif:
    '"Noto Serif KR Variable", AppleMyungjo, "Nanum Myeongjo", Batang, serif',
};

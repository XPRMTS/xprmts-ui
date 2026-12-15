import { definePiece } from "../../core/index.ts";
import { audioPlayerTag } from "./markup.ts";
import { seconds, shape } from "./samples.ts";

export const piece = definePiece({
  name: "audio-player", title: "Audio player", version: "1.0.0", linkVersion: 1,
  files: { css: "audio-player.css", module: "audio-player.ts" },
  params: [
    {
      kind: "number", id: "tall", label: "Height", group: "Shape",
      description: "How tall the sound is drawn.",
      drives: { css: "--xpui-audio-player-tall" }, default: 136, min: 88, max: 240, step: 4, unit: "px",
    },
  ],
  presets: [{ id: "low", title: "Low", values: { tall: 96 } }],
  markup: (root) => audioPlayerTag(root, { src: "your-track.mp3", title: "Plain notes", seconds, shape, comment: "Point src at your own file, and give it the seconds and shape that measure.ts prints for it." }),
});

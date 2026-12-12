import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

/** A time field as HTML has it, with its times as "18:30". */
export interface TimeField {
  readonly label: string;
  readonly name: string;
  readonly value?: string;
  readonly min?: string;
  readonly max?: string;
  /** Minutes. */
  readonly step?: number;
  readonly required?: boolean;
  readonly disabled?: boolean;
  readonly readonly?: boolean;
}

/** A label around the browser's own time field, which is all there is without JavaScript. The script puts the piece on it. */
export function timeTag(root: Html, { label, step, ...field }: TimeField): Html {
  const record: Record<string, string> = { type: "time" };
  for (const [name, value] of Object.entries(field)) if (value !== false && value !== undefined && value !== "") record[name] = value === true ? "" : value;
  if (step !== undefined) record["step"] = String(step * 60); // HTML counts it in seconds
  return html`<div ${root}>
  <label class="xpui-time-picker__label"><span class="xpui-time-picker__name">${label}</span> <input class="xpui-time-picker__field" ${attributes(record)}></label>
  <span class="xpui-time-picker__sign" hidden>${needsAttention()}</span>
</div>`;
}

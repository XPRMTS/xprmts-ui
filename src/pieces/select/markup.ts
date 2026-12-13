import { attributes, html, type Html } from "../../core/index.ts";
import { fieldInside, type FieldMarkup } from "../form-field/markup.ts";

export interface SelectMarkup extends Omit<FieldMarkup, "control" | "wrong"> {
  readonly name: string;
  readonly options: readonly string[];
  /** What it says before anything is chosen. Nobody can choose it again. */
  readonly choose?: string;
  readonly chosen?: string;
}

/** The inside of the piece: our field round the browser's own select. The wrapper carries the chevron. */
export const selectInside = ({ name, options, choose = "Choose one", chosen, ...field }: SelectMarkup): Html =>
  fieldInside({
    ...field,
    control: (tie) => html`<select ${tie} name="${name}"><option value="" ${chosen ? "" : html`selected`} disabled hidden>${choose}</option>${options.map(
      (option) => html`<option class="xpui-select__option" ${attributes({ value: option, ...(option === chosen && { selected: "" }) })}>${option}</option>`,
    )}</select><svg class="xpui-select__chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.2l4 4 4-4"/></svg>`,
  });

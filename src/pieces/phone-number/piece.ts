import { definePiece, html } from "../../core/index.ts";
import { countries } from "./countries.ts";
import { phoneInside } from "./markup.ts";
import { defaults } from "./phone-number.ts";

const all = countries();
/** A few to try. The attribute takes every country there is. */
const FEW = ["US", "CA", "GB", "DE", "FR", "ES", "AE", "IN", "JP", "AU", "BR", "ZA"];

export const piece = definePiece({
  name: "phone-number",
  title: "Phone number",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "phone-number.css", module: "phone-number.ts" },
  params: [
    {
      kind: "enum",
      id: "country",
      label: "Country",
      group: "Number",
      description: "The one that stands there from the start. Any country works, by its two letters.",
      drives: { option: "country" },
      default: defaults.country,
      options: FEW.map((iso) => ({ value: iso, label: all.find((one) => one.iso === iso)!.name })),
    },
  ],
  markup: (root, { country }) => html`<div ${root}>${phoneInside({ id: "xpui-phone", name: "phone", country: all.find(({ iso }) => iso === country)! })}</div>`,
});

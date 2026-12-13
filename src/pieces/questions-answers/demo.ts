import type { Demo } from "../../core/demo.ts";
import type { mount } from "./questions-answers.ts";

type QuestionsAnswers = ReturnType<typeof mount>;

export const demo: Demo<QuestionsAnswers> = {
  answer: { none: "Opening an answer asks nothing of the page." },
  play: { none: "An answer opens only when someone asks for it, never by itself." },
  connect: `// it needs nothing to work. This is for a page that wants to know which answers are read
const answers = document.querySelector(".xpui-questions-answers");

answers.addEventListener("xpui-questions-answers-open", ({ detail }) => {
  if (detail.index >= 0) countRead(detail.index); // your own work
});`,
  rest() {},
};

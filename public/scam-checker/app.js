import { analyzeScamInput } from "./analyzer.js";

const form = document.querySelector("#check-form");
const input = document.querySelector("#message");
const result = document.querySelector("#result");
const checkButton = document.querySelector("#check-button");
const clearButton = document.querySelector("#clear-button");

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function render(data) {
  result.replaceChildren();
  result.hidden = false;
  const panel = make("section", "result-card");
  panel.append(make("p", "eyebrow", "LOCAL TEXT CHECK"));
  panel.append(make("h2", "result-title " + data.level, data.headline));
  panel.append(make("p", "result-summary", data.summary));

  const scoreNote = data.level === "empty"
    ? "No text analysed"
    : data.score + "/100 heuristic warning score · not a probability";
  panel.append(make("p", "score-note", scoreNote));

  if (data.urls.length) {
    const urlHeading = make("h3", "", "Links found in the text");
    panel.append(urlHeading);
    const urlList = make("ul", "url-list");
    for (const link of data.urls) {
      const item = make("li");
      item.append(make("code", "", link.raw));
      item.append(make("span", "url-host", link.host));
      urlList.append(item);
    }
    panel.append(urlList);
  }

  if (data.findings.length) {
    panel.append(make("h3", "", "What triggered the warning"));
    const list = make("ul", "finding-list");
    for (const finding of data.findings) {
      const item = make("li", "finding");
      item.append(make("strong", "", finding.title));
      item.append(make("p", "", finding.detail));
      list.append(item);
    }
    panel.append(list);
  } else {
    panel.append(make("p", "no-findings", "No common patterns were detected in the text you pasted. Unknown links remain unverified."));
  }

  panel.append(make("div", "limits-note", "Important: this version analyses text and link structure only. It does not visit websites, query a live phishing or malware database, verify the sender, or certify any link as safe."));
  panel.append(make("h3", "", "What to do next"));
  const actions = make("ol", "action-list");
  [
    "Do not share your M-PESA PIN, bank PIN, password or OTP with someone who contacts you.",
    "Open your provider's official app or type an address you already know. Do not use the message link to sign in.",
    "Call the person or organisation using a separate number you already trust."
  ].forEach((line) => actions.append(make("li", "", line)));
  panel.append(actions);
  result.append(panel);
  panel.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  checkButton.disabled = true;
  try {
    render(analyzeScamInput(input.value));
  } finally {
    checkButton.disabled = false;
  }
});

clearButton.addEventListener("click", () => {
  input.value = "";
  result.hidden = true;
  result.replaceChildren();
  input.focus();
});

render(analyzeScamInput(""));

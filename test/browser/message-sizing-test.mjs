import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const discourseRoot = resolve(process.argv[2] ?? ".");
const coreStyles = join(discourseRoot, "app/assets/stylesheets");
const chatStyles = join(discourseRoot, "plugins/chat/assets/stylesheets");
const require = createRequire(
  join(discourseRoot, "frontend/discourse/package.json")
);
const { chromium } = require("playwright");

function compileStyles(input) {
  return execFileSync(
    process.env.SASS ?? "sass",
    [
      "--stdin",
      "--no-source-map",
      "--load-path",
      coreStyles,
      "--load-path",
      chatStyles,
    ],
    { input, encoding: "utf8" }
  );
}

const coreCss = compileStyles(
  [
    '@use "common/foundation/mixins" as *;',
    '@use "mixins/chat-reaction" as *;',
    ...["chat-message.scss", "chat-message-thread-indicator.scss"].map((file) =>
      readFileSync(join(chatStyles, "common", file), "utf8")
    ),
  ].join("\n")
);
const themeCss = compileStyles(
  readFileSync(
    fileURLToPath(
      new URL("../../stylesheets/chat-message.scss", import.meta.url)
    ),
    "utf8"
  )
);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  await page.setContent(`
    <style>
      :root {
        --space-1: 4px;
        --space-2: 8px;
        --space-4: 16px;
        --space-5: 20px;
        --space-10: 40px;
        --w-chat-bubble-border-width: 1px;
      }
      .chat-message-container { display: grid; }
      .chat-message-text p { margin: 0; }
      .chat-message-text .md-table, .chat-message-text pre code { overflow: auto; }
      .chat-message-text pre code { display: block; }
      ${coreCss}
      ${themeCss}
    </style>
    <div class="chat-channel">
      ${[
        "<p>Short message</p>",
        "<p>Unchanged sibling</p>",
        `<pre><code>${"console.log('long code'); ".repeat(80)}</code></pre>`,
        `<div class="md-table"><table><tr>${"<td>Wide table column</td>".repeat(40)}</tr></table></div>`,
      ]
        .map(
          (content) => `<div class="chat-message-container -user-info-hidden">
            <div class="chat-message">
              <div class="chat-message-left-gutter"></div>
              <div class="chat-message-content">
                <div class="chat-message-text"><div class="chat-cooked">${content}</div></div>
              </div>
            </div>
          </div>`
        )
        .join("")}
    </div>
  `);

  const measurements = await page.evaluate(() => {
    const [edited, sibling, code, table] =
      document.querySelectorAll(".chat-message");
    const width = (el) => Math.round(el.getBoundingClientRect().width);
    const scrolls = (el) =>
      el.clientWidth > 0 && el.scrollWidth > el.clientWidth;
    const before = width(edited);
    const siblingBefore = width(sibling);
    const contentBefore = width(edited.querySelector(".chat-message-content"));
    edited.querySelector("p").firstChild.data = "longword".repeat(90);
    return {
      before,
      contentBefore,
      after: width(edited),
      siblingBefore,
      siblingAfter: width(sibling),
      codeWidth: width(code),
      tableWidth: width(table),
      codeScrolls: scrolls(code.querySelector("code")),
      tableScrolls: scrolls(table.querySelector(".md-table")),
    };
  });

  assert.ok(measurements.contentBefore > 0, "Core text has nonzero width");
  assert.ok(measurements.before < 500, "short bubbles stay compact");
  assert.equal(measurements.after, 500, "an edit grows the bubble to its cap");
  assert.equal(measurements.siblingAfter, measurements.siblingBefore);
  assert.equal(measurements.codeWidth, 500);
  assert.equal(measurements.tableWidth, 500);
  assert.ok(measurements.codeScrolls);
  assert.ok(measurements.tableScrolls);
  console.log("Chat bubble sizes with Core CSS:", measurements);
} finally {
  await browser.close();
}

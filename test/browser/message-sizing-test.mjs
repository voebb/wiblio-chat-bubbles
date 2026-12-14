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
    ...[
      "common/chat-message.scss",
      "common/chat-message-thread-indicator.scss",
      "desktop/chat-message-thread-indicator.scss",
    ].map((file) => readFileSync(join(chatStyles, file), "utf8")),
  ].join("\n")
);
const mobileCss = compileStyles(
  readFileSync(
    join(chatStyles, "mobile/chat-message-thread-indicator.scss"),
    "utf8"
  )
);
const themeCss = compileStyles(
  readFileSync(
    fileURLToPath(
      new URL("../../stylesheets/chat-message.scss", import.meta.url)
    ),
    "utf8"
  )
);

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE,
});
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
      <div class="chat-message-container has-thread-indicator">
        <div class="chat-message">
          <div class="chat-message-avatar"></div>
          <div class="chat-message-content">
            <div class="chat-message-text"><div class="chat-cooked"><p>Thread starter</p></div></div>
          </div>
          <a class="chat-message-thread-indicator" href="#thread">
            <div class="chat-message-thread-indicator__last-reply-avatar"></div>
            <div class="chat-message-thread-indicator__last-reply-info">
              <span class="chat-message-thread-indicator__last-reply-username">Member</span>
              <span class="chat-message-thread-indicator__last-reply-timestamp">1m</span>
            </div>
            <div class="chat-message-thread-indicator__replies-count">3 replies</div>
            <div class="chat-thread-participants"></div>
            <div class="chat-message-thread-indicator__last-reply-excerpt">Recent reply</div>
          </a>
        </div>
      </div>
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

  const inspectThread = () =>
    page.locator(".chat-message-thread-indicator").evaluate((indicator) => {
      const bubble = indicator.closest(".chat-message");
      return {
        width: Math.round(bubble.getBoundingClientRect().width),
        contentWidth: Math.round(
          bubble.querySelector(".chat-message-content").getBoundingClientRect()
            .width
        ),
        grid: getComputedStyle(indicator).gridTemplateAreas,
      };
    });
  const wideGrid =
    '"avatar info replies participants" "avatar excerpt excerpt excerpt"';
  const compactGrid =
    '"avatar info info participants" "excerpt excerpt excerpt replies"';

  const desktop = await inspectThread();
  assert.equal(
    desktop.grid,
    wideGrid,
    "wide desktop thread preview uses the full grid"
  );
  assert.ok(desktop.contentWidth > 100 && desktop.width <= 500);

  await page
    .locator(".chat-channel")
    .evaluate((el) => el.classList.add("chat-drawer"));
  const drawer = await inspectThread();
  assert.equal(
    drawer.grid,
    compactGrid,
    "desktop drawer uses Core’s narrow-container grid"
  );
  assert.ok(drawer.contentWidth > 100 && drawer.width <= 300);

  await page
    .locator(".chat-channel")
    .evaluate((el) => el.classList.remove("chat-drawer"));
  await page.setViewportSize({ width: 412, height: 900 });
  await page.addStyleTag({ content: mobileCss });
  const mobile = await inspectThread();
  assert.equal(
    mobile.grid,
    compactGrid,
    "mobile thread preview uses the compact grid"
  );
  assert.ok(mobile.contentWidth > 100 && mobile.width <= 300);
  console.log("Thread preview sizes and grids:", { desktop, drawer, mobile });
} finally {
  await browser.close();
}

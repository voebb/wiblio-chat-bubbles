import { withPluginApi } from "discourse/lib/plugin-api";
import { syncMessageError } from "../lib/message-error";

let measurementContainer = null;

const hasChatContext = () =>
  document.documentElement?.classList.contains("has-chat") ||
  document.body.classList.contains("zlb-community-lobby");

const ensureMeasurementContainer = () => {
  if (measurementContainer) {
    return measurementContainer;
  }

  measurementContainer = document.createElement("div");
  const style = document.createElement("style");

  measurementContainer.className = "chat-content-measure";
  measurementContainer.style.position = "absolute";
  measurementContainer.style.visibility = "hidden";
  measurementContainer.style.left = "0";
  measurementContainer.style.top = "0";
  measurementContainer.style.width = "auto";
  measurementContainer.style.minWidth = "0";
  measurementContainer.style.maxWidth = "none";
  measurementContainer.style.whiteSpace = "normal";
  measurementContainer.style.pointerEvents = "none";
  measurementContainer.style.zIndex = "-1";

  style.textContent = `
    .chat-content-measure,
    .chat-content-measure * {
      width: auto !important;
      max-width: none !important;
      min-width: 0 !important;
    }

    .chat-content-measure table {
      table-layout: auto !important;
    }

    .chat-content-measure pre,
    .chat-content-measure code {
      white-space: pre !important;
    }
  `;

  measurementContainer.appendChild(style);
  document.body.appendChild(measurementContainer);

  return measurementContainer;
};

const measureUnconstrainedWidth = (element) => {
  if (!(element instanceof HTMLElement)) {
    return 0;
  }

  const wrapper = ensureMeasurementContainer();
  const clone = element.cloneNode(true);

  wrapper.appendChild(clone);
  const width = wrapper.getBoundingClientRect().width;
  wrapper.removeChild(clone);

  return width;
};

const updateGroupChatClass = () => {
  const icon = document.querySelector(".c-navbar .chat-channel-icon");

  if (!icon) {
    return;
  }

  document.body.classList.toggle(
    "has-group-chat",
    !icon.classList.contains("--avatar")
  );
};

const ensureBubbleTail = (message) => {
  if (message.querySelector(":scope > .w-chat-bubble-tail")) {
    return;
  }

  const namespace = "http://www.w3.org/2000/svg";
  const tail = document.createElementNS(namespace, "svg");
  tail.classList.add("w-chat-bubble-tail");
  tail.setAttribute("viewBox", "0 0 14 11");
  tail.setAttribute("aria-hidden", "true");
  tail.setAttribute("focusable", "false");

  const join = document.createElementNS(namespace, "rect");
  join.classList.add("w-chat-bubble-tail__join");
  join.setAttribute("width", "13");
  tail.appendChild(join);

  const fill = document.createElementNS(namespace, "path");
  fill.setAttribute("d", "M0 0C1 4 6 11 14 11C10.5 7 11 4 13 0Z");
  tail.appendChild(fill);

  const outline = document.createElementNS(namespace, "path");
  outline.classList.add("w-chat-bubble-tail__outline");
  outline.setAttribute("d", "M0 0C1 4 6 11 14 11C10.5 7 11 4 13 0");
  outline.setAttribute("vector-effect", "non-scaling-stroke");
  tail.appendChild(outline);

  message.appendChild(tail);
};

const updateChatMessageWidths = () => {
  const maxWidth = document.documentElement.classList.contains(
    "has-drawer-chat"
  )
    ? 300
    : window.innerWidth < 600
      ? 300
      : window.innerWidth < 1000
        ? 400
        : 500;

  document.querySelectorAll(".chat-message").forEach((message) => {
    const content = message.querySelector(".chat-message-content");

    if (!content) {
      return;
    }

    ensureBubbleTail(message);
    syncMessageError(message);

    const contentWidth = measureUnconstrainedWidth(content);
    const messageStyle = getComputedStyle(message);
    const horizontalSpacing =
      parseFloat(messageStyle.paddingLeft) +
      parseFloat(messageStyle.paddingRight) +
      parseFloat(messageStyle.borderLeftWidth) +
      parseFloat(messageStyle.borderRightWidth);
    const naturalWidth = contentWidth + horizontalSpacing;
    const targetWidth = Math.min(Math.ceil(naturalWidth), maxWidth);

    if (naturalWidth <= maxWidth) {
      message.style.width = `${targetWidth}px`;
      message.style.maxWidth = `${maxWidth}px`;
    } else {
      message.style.width = "";
      message.style.maxWidth = `${maxWidth}px`;
    }
  });
};

const runUpdates = () => {
  if (!document.body || !hasChatContext()) {
    return;
  }

  updateGroupChatClass();
  updateChatMessageWidths();
};

const containsRelevantChatNode = (node) =>
  node instanceof HTMLElement &&
  !node.closest(".w-chat-message-error, .chat-content-measure") &&
  (node.matches(
    ".chat-message, .chat-channel-icon, .chat-message-error:not(.w-chat-message-error)"
  ) ||
    node.querySelector(
      ".chat-message, .chat-channel-icon, .chat-message-error:not(.w-chat-message-error)"
    ));

export default {
  name: "update-chat-context",

  initialize() {
    withPluginApi((api) => {
      requestAnimationFrame(runUpdates);

      const observer = new MutationObserver((mutations) => {
        const shouldUpdate = mutations.some((mutation) => {
          const target =
            mutation.target instanceof Element
              ? mutation.target
              : mutation.target.parentElement;

          if (target?.closest(".chat-content-measure, .w-chat-message-error")) {
            return false;
          }

          return (
            target?.closest(".chat-message-error") ||
            [...mutation.addedNodes, ...mutation.removedNodes].some(
              containsRelevantChatNode
            )
          );
        });

        if (shouldUpdate) {
          requestAnimationFrame(runUpdates);
        }
      });

      if (document.body) {
        observer.observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      }

      window.addEventListener("resize", runUpdates, { passive: true });
      api.onPageChange(() => requestAnimationFrame(runUpdates));
    });
  },
};

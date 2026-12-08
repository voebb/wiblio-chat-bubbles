export function syncMessageError(message) {
  const container = message.closest(".chat-message-container");
  if (!container) {
    return;
  }

  const source = message.querySelector(
    ":scope > .chat-message-content > .chat-message-error"
  );
  const existing = container.querySelector(":scope > .w-chat-message-error");

  if (!source) {
    existing?.remove();
    return;
  }

  // Keep Ember's error element in place so its updates and teardown remain valid.
  const error = source.cloneNode(true);
  error.hidden = false;
  error.classList.add("w-chat-message-error");
  source.hidden = true;

  if (existing?.isEqualNode(error)) {
    return;
  }

  error.addEventListener("click", (event) => {
    if (event.target.closest(".chat-message-error__retry-btn")) {
      event.stopPropagation();
      event.preventDefault();
      message
        .querySelector(
          ":scope > .chat-message-content > .chat-message-error .chat-message-error__retry-btn"
        )
        ?.click();
    }
  });

  if (existing) {
    existing.replaceWith(error);
  } else {
    message.after(error);
  }
}

const pendingErrors = new Set();
let errorFrame = null;

function queueMessageError(message) {
  pendingErrors.add(message);
  errorFrame ??= requestAnimationFrame(() => {
    errorFrame = null;
    for (const pendingMessage of pendingErrors) {
      syncMessageError(pendingMessage);
    }
    pendingErrors.clear();
  });
}

export function observeMessageError(message) {
  const content = message?.querySelector(":scope > .chat-message-content");
  if (!content) {
    return;
  }

  const isError = (element) => element?.matches?.(".chat-message-error");
  const observer = new MutationObserver((mutations) => {
    const errorChanged = mutations.some((mutation) => {
      if (mutation.target === content) {
        return [...mutation.addedNodes, ...mutation.removedNodes].some(isError);
      }
      const element =
        mutation.target instanceof Element
          ? mutation.target
          : mutation.target.parentElement;
      return element?.closest(".chat-message-error")?.parentElement === content;
    });
    if (errorChanged) {
      queueMessageError(message);
    }
  });

  observer.observe(content, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      "aria-disabled",
      "aria-label",
      "class",
      "disabled",
      "title",
    ],
  });
  queueMessageError(message);

  return () => {
    observer.disconnect();
    pendingErrors.delete(message);
    if (!pendingErrors.size && errorFrame !== null) {
      cancelAnimationFrame(errorFrame);
      errorFrame = null;
    }
    content
      .querySelector(":scope > .chat-message-error")
      ?.removeAttribute("hidden");
    message
      .closest(".chat-message-container")
      ?.querySelector(":scope > .w-chat-message-error")
      ?.remove();
  };
}

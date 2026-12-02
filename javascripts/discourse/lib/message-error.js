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

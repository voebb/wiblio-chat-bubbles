import { tracked } from "@glimmer/tracking";
import { on } from "@ember/modifier";
import { click, find, render, settled } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "discourse/tests/helpers/component-test";
import DButton from "discourse/ui-kit/d-button";
import { BubbleTail } from "../../discourse/api-initializers/chat-bubbles";
import { syncMessageError } from "../../discourse/lib/message-error";

function nextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
}

class MessageState {
  @tracked error = "network_error";
  @tracked showTail = true;
}

module("Wiblio chat bubbles | Delivery errors", function (hooks) {
  setupRenderingTest(hooks);

  test("retry appears below the bubble and clears after sending", async function (assert) {
    const state = new MessageState();
    let attempts = 0;
    const selectionClicks = [];
    const selectMessage = (event) => selectionClicks.push(event.shiftKey);
    const retry = () => {
      attempts++;
      state.error = null;
    };

    await render(
      <template>
        <div
          class="chat-message-container is-by-current-user"
          {{on "click" selectMessage}}
        >
          <div class="chat-message">
            <div class="chat-message-content">
              <p>Hello</p>
              <BubbleTail />
              {{#if state.error}}
                <div class="chat-message-error">
                  <DButton
                    class="chat-message-error__retry-btn"
                    @action={{retry}}
                    @translatedLabel="Retry"
                  />
                </div>
              {{/if}}
            </div>
          </div>
        </div>
      </template>
    );

    const message = find(".chat-message");
    await nextFrame();

    assert
      .dom(".chat-message + .w-chat-message-error")
      .exists("the visible error row follows the bubble");
    assert
      .dom(".chat-message-content > .chat-message-error")
      .isNotVisible("the original error stays hidden in Ember's message");

    const button = find(".w-chat-message-error button");
    button.focus();
    syncMessageError(message);
    assert.strictEqual(
      find(".w-chat-message-error button"),
      button,
      "synchronizing the same error preserves the focused retry control"
    );

    await click(".chat-message");
    await click(".w-chat-message-error button", { shiftKey: true });
    await nextFrame();

    assert.deepEqual(
      selectionClicks,
      [false],
      "retry does not reach the message selection handler, even with Shift"
    );
    assert.strictEqual(
      attempts,
      1,
      "retry invokes the existing send handler once"
    );
    assert
      .dom(".w-chat-message-error")
      .doesNotExist("the theme row is removed when sending clears the error");
    assert
      .dom(".chat-message-content > .chat-message-error")
      .doesNotExist(
        "Ember removes its original error without DOM ownership errors"
      );
  });

  test("server error text updates without creating duplicate rows", async function (assert) {
    const state = new MessageState();
    state.error = "Message could not be delivered";

    await render(
      <template>
        <div class="chat-message-container">
          <div class="chat-message">
            <div class="chat-message-content">
              {{#if state.showTail}}
                <BubbleTail />
              {{/if}}
              <div class="chat-message-error">{{state.error}}</div>
            </div>
          </div>
        </div>
      </template>
    );

    await nextFrame();
    state.error = "You cannot send messages to this channel";
    await settled();
    await nextFrame();

    assert
      .dom(".w-chat-message-error")
      .exists({ count: 1 }, "only one error row is displayed");
    assert
      .dom(".w-chat-message-error")
      .hasText(state.error, "the row reflects the latest error text");
    assert
      .dom(".w-chat-message-error button")
      .doesNotExist("a server error does not offer retry");

    state.showTail = false;
    await settled();
    state.error = "A later error";
    await settled();
    await nextFrame();

    assert.dom(".w-chat-message-error").doesNotExist();
    assert.dom(".chat-message-error").isVisible().hasText(state.error);
  });
});

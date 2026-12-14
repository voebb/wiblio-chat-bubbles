import { tracked } from "@glimmer/tracking";
import { find, render, settled } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "discourse/tests/helpers/component-test";
import { BubbleTail } from "../../discourse/api-initializers/chat-bubbles";

class MessageState {
  @tracked text = "Hi";
}

module("Wiblio chat bubbles | Message layout", function (hooks) {
  setupRenderingTest(hooks);

  // The theme QUnit runner loads the connectors but omits theme stylesheets.
  test("chat bubbles keep their tail and avoid inline sizing on edits", async function (assert) {
    const state = new MessageState();
    const category = { message: { channel: { isCategoryChannel: true } } };
    const direct = {
      message: { channel: { isDirectMessageChannel: true, chatable: {} } },
    };

    await render(
      <template>
        <div class="chat-message-container">
          <div class="chat-message" data-test-edited>
            <div class="chat-message-content">
              <div class="chat-message-text"><p>{{state.text}}</p></div>
              <BubbleTail @outletArgs={{category}} />
            </div>
          </div>
        </div>
        <div class="chat-message-container">
          <div class="chat-message" data-test-unchanged>
            <div class="chat-message-content">
              <div class="chat-message-text"><p>Hi</p></div>
              <BubbleTail @outletArgs={{direct}} />
            </div>
          </div>
        </div>
      </template>
    );

    const edited = find("[data-test-edited]");
    const unchanged = find("[data-test-unchanged]");
    const tail = edited.querySelector(".w-chat-bubble-tail");
    state.text = "longword".repeat(90);
    await settled();

    assert.dom("[data-test-edited] p").hasText(state.text);
    assert.strictEqual(edited.querySelector(".w-chat-bubble-tail"), tail);
    assert.dom(tail).hasClass("w-chat-group-bubble");
    assert
      .dom(unchanged.querySelector("svg"))
      .doesNotHaveClass("w-chat-group-bubble");
    assert.strictEqual(
      edited.style.width,
      "",
      "the edited message sizes in CSS"
    );
    assert.strictEqual(
      unchanged.style.width,
      "",
      "the other message sizes in CSS"
    );
    assert.dom(".chat-content-measure").doesNotExist();
  });
});

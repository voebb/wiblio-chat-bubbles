import { modifier } from "ember-modifier";
import { withPluginApi } from "discourse/lib/plugin-api";
import dConcatClass from "discourse/ui-kit/helpers/d-concat-class";
import { observeMessageError } from "../lib/message-error";

const watchMessageError = modifier((tail) =>
  observeMessageError(tail.closest(".chat-message"))
);

// Match the channel icon's distinction between a single avatar and a group.
function isGroupChat(channel) {
  return (
    channel?.isCategoryChannel ||
    (channel?.isDirectMessageChannel &&
      channel.chatable?.group &&
      (channel.emoji || channel.chatable.users.length !== 1))
  );
}

export const BubbleTail = <template>
  <svg
    class={{dConcatClass
      "w-chat-bubble-tail"
      (if (isGroupChat @outletArgs.message.channel) "w-chat-group-bubble")
    }}
    viewBox="0 0 14 11"
    aria-hidden="true"
    focusable="false"
    {{watchMessageError}}
  >
    <rect class="w-chat-bubble-tail__join" width="13" />
    <path d="M0 0C1 4 6 11 14 11C10.5 7 11 4 13 0Z" />
    <path
      class="w-chat-bubble-tail__outline"
      d="M0 0C1 4 6 11 14 11C10.5 7 11 4 13 0"
      vector-effect="non-scaling-stroke"
    />
  </svg>
</template>;

export default {
  name: "update-chat-context",

  initialize() {
    withPluginApi((api) => {
      api.renderInOutlet("chat-message-after", BubbleTail);
    });
  },
};

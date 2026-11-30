import type { PluginClientContext } from "@getpaseo/plugin/client";

import { z } from "zod";
import { ChatLinks } from "./client/chat-links";
import { BoardLinks, createIssuePreview } from "./client/issue-preview";
import { GitHubBoard } from "./client/board/github-board";
import { BoardSettingsScreen } from "./client/settings/settings-screen";
import { BoardTimelineCard } from "./client/timeline";
import { BoardTimelineItemSchema } from "./shared/board";
import { BOARD_ITEM_TIMELINE_KIND, BOARD_ITEM_TIMELINE_VERSION } from "./shared/timeline";

export default function contribute(client: PluginClientContext) {
  const { Links, remove } = createIssuePreview(client);
  const reply = z.object({ text: z.string() });
  client.addTimelineTransformer({
    id: "web-links", query: { itemType: "assistant_message" },
    transform({ item, phase }) {
      if (phase !== "complete" || !/https?:\/\//i.test(item.text)) return;
      return { items: [{ type: "plugin", kind: "web-links", version: 1, data: { text: item.text } }] };
    },
  });
  client.addTimelineRenderer({ kind: "web-links", version: 1, schema: reply,
    Component: props => <Links agentId={props.agentId}><ChatLinks {...props} /></Links>,
  });
  client.addSurface("board", props => <BoardLinks {...props}><GitHubBoard {...props} /></BoardLinks>);
  /**
   * Renders the rows `sendToChatHandler` appends. The `kind`/`version` pair has
   * to match what the daemon wrote, which is why both sides import it from
   * `shared/timeline` instead of spelling it twice.
   *
   * Registered unconditionally, including for agents this board never launched:
   * the host only calls it for rows carrying this plugin's id and this kind, and
   * a transcript with no such row simply never reaches it.
   */
  client.addTimelineRenderer({
    kind: BOARD_ITEM_TIMELINE_KIND,
    version: BOARD_ITEM_TIMELINE_VERSION,
    schema: BoardTimelineItemSchema,
    Component: props => <Links agentId={props.agentId}><BoardTimelineCard {...props} /></Links>,
  });
  client.addSidebarItem({
    id: "board",
    title: "GitHub",
    icon: "GitFork",
    surface: "board",
  });
  client.addSettingsScreen({
    id: "board",
    title: "GitHub board",
    icon: "GitFork",
    Component: BoardSettingsScreen,
  });
  client.addCommandCenterItem({
    id: "board-settings",
    title: "GitHub board settings",
    icon: "Settings",
    keywords: ["github", "prompts", "templates", "login"],
    context: "global",
    onSelect(context) {
      context.openSettings("board");
    },
  });
  client.addCommandCenterItem({
    id: "open-board",
    title: "Open GitHub board",
    icon: "GitFork",
    keywords: ["github", "issues", "pull requests", "prs", "discussions"],
    context: "global",
    onSelect(context) {
      context.openSurface("board");
    },
  });

  return remove;
}

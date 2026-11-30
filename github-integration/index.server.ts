import { registerPullRequests } from "./server/pull-request";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { issuePreview } from "./shared/issue-preview";
import type { PluginServerContext } from "@getpaseo/plugin/server";

import { loadBoardHandler } from "./server/board/handler";
import { listLabelsHandler, toggleLabelHandler } from "./server/items/labels";
import { loadCommentsHandler } from "./server/items/comments";
import { approveHandler, mergeHandler } from "./server/items/review";
import { loadItemHandler } from "./server/items/details";
import { loadImageHandler } from "./server/images/images";
import { sendOptionsHandler, sendToChatHandler } from "./server/launch/handler";
import { listProjectsHandler } from "./server/projects/list";
import { loadProjectHandler } from "./server/projects/single";
import {
  legacySettingsTakenHandler,
  saveLoginHandler,
  takeLegacySettingsHandler,
} from "./server/settings/settings";
import {
  approvePullRequest,
  listLabels,
  listProjects,
  loadBoard,
  loadComments,
  loadImage,
  loadItem,
  loadProject,
  legacySettingsTaken,
  mergePullRequest,
  saveLogin,
  takeLegacySettings,
  sendOptions,
  sendToChat,
  toggleLabel,
} from "./shared/board";
import { displaySettings, promptSettings } from "./shared/settings";

export default function contribute(server: PluginServerContext) {
  registerPullRequests(server);
  server.handle(issuePreview, async ({ url }) => {
    const { stdout } = await promisify(execFile)("gh", ["issue", "view", url, "--json", "number,title,body"], { timeout: 15000 });
    return JSON.parse(stdout);
  });
  server.handle(loadBoard, loadBoardHandler);
  server.handle(listProjects, listProjectsHandler);
  server.handle(loadProject, loadProjectHandler);
  server.handle(loadItem, loadItemHandler);
  server.handle(loadComments, loadCommentsHandler);
  server.handle(loadImage, loadImageHandler);
  server.handle(saveLogin, saveLoginHandler);
  server.handle(takeLegacySettings, takeLegacySettingsHandler);
  server.handle(legacySettingsTaken, legacySettingsTakenHandler);
  server.handle(sendOptions, sendOptionsHandler);
  server.handle(sendToChat, sendToChatHandler);
  server.handle(listLabels, listLabelsHandler);
  server.handle(toggleLabel, toggleLabelHandler);
  server.handle(approvePullRequest, approveHandler);
  server.handle(mergePullRequest, mergeHandler);

  // Storage lives on the host; registering the definitions is what makes the
  // client's `useSettings` reads and writes valid for this installation.
  server.registerSettings(displaySettings);
  server.registerSettings(promptSettings);

  // Every handler awaits its own gh subprocess, so there is nothing to release.
  return () => {};
}

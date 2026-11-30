import { realpath, stat } from "node:fs/promises";
import path from "node:path";
import { defineAgentTool, type PluginServerContext } from "@getpaseo/plugin/server";
import { z } from "zod";

const publish = defineAgentTool({
  name: "publish_artifact",
  description: "Make an existing standalone HTML report in your working directory available in Paseo. Include the returned Markdown file link in your reply.",
  input: z.object({ path: z.string().min(1).describe("Absolute or working-directory-relative HTML file path") }),
  async execute(input, { agent }) {
    const root = await realpath(agent.cwd);
    const file = await realpath(path.resolve(root, input.path));
    const relative = path.relative(root, file);
    if (relative.startsWith(".." + path.sep) || path.isAbsolute(relative) ||
        !/\.html?$/i.test(file) || !(await stat(file)).isFile()) {
      throw new Error("Choose an existing HTML file inside the agent working directory.");
    }
    const href = file.split(path.sep).map(s => encodeURIComponent(s).replace(/\(/g, "%28").replace(/\)/g, "%29")).join("/");
    return { text: "[Open HTML artifact](" + href + ")", structuredContent: { path: file } };
  },
});

export default function contribute(server: PluginServerContext) {
  return server.addHook("agent.open.before", async ({ request }) => ({
    ...request, tools: [...request.tools, publish],
  }));
}

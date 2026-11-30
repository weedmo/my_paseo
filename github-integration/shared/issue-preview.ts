import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const issueUrl = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/[1-9]\d*\/?$/i;
export const issuePreview = defineRpc({
  name: "github.issue-preview",
  input: z.object({ url: z.string().max(512).regex(issueUrl) }),
  output: z.object({ title: z.string(), body: z.string(), number: z.number() }),
});

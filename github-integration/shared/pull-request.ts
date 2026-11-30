import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const pullUrl = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/([1-9]\d*)\/?$/i;
const url = z.string().max(512).regex(pullUrl);
const method = z.enum(["MERGE", "SQUASH", "REBASE"]);
export const readPull = defineRpc({
  name: "github.pull-status",
  input: z.object({ url }),
  output: z.object({
    title: z.string(), number: z.number(), state: z.string(), head: z.string(), base: z.string(),
    oid: z.string(), mergeState: z.string(), review: z.string().nullable(), draft: z.boolean(),
    author: z.string().nullable(), additions: z.number(), deletions: z.number(), files: z.number().nullable(),
    reviewers: z.array(z.object({ login: z.string(), state: z.string() })),
    methods: z.array(method), checks: z.array(z.object({ name: z.string(), state: z.string(), link: z.string().nullable() })),
  }),
});
export const mergePull = defineRpc({
  name: "github.pull-merge",
  input: z.object({ url, oid: z.string().regex(/^[a-f0-9]{40}$/), method }),
  output: z.object({ merged: z.boolean() }),
});

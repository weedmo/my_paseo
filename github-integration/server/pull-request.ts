import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { readPull, mergePull, pullUrl } from "../shared/pull-request";

const exec = promisify(execFile);
async function graphql(query: string, variables: string[]) {
  const { stdout } = await exec("gh", ["api", "graphql", "-f", "query=" + query, ...variables], { timeout: 20000, maxBuffer: 4194304 });
  return JSON.parse(stdout).data;
}
function coordinates(url: string) {
  const [, owner, repo, number] = pullUrl.exec(url)!;
  return ["-f", "owner=" + owner, "-f", "repo=" + repo, "-F", "number=" + number];
}
const query = `query($owner:String!, $repo:String!, $number:Int!, $after:String) {
  repository(owner:$owner,name:$repo) {
    viewerPermission mergeCommitAllowed squashMergeAllowed rebaseMergeAllowed
    pullRequest(number:$number) {
      title number state isDraft headRefOid headRefName baseRefName mergeStateStatus reviewDecision
      author { login } additions deletions changedFiles
      latestReviews(last:10) { nodes { author { login } state } }
      commits(last:1) { nodes { commit { statusCheckRollup { contexts(first:100,after:$after) {
        pageInfo { endCursor hasNextPage }
        nodes { ... on CheckRun { detailsUrl name status conclusion checkSuite { workflowRun { workflow { name } } } }
                ... on StatusContext { targetUrl context state } }
      } } } } }
    }
  }
}`;
export function registerPullRequests(server: PluginServerContext) {
  server.handle(readPull, async ({ url }) => {
    const args = coordinates(url);
    const checks: { name: string; state: string; link: string | null }[] = [];
    let cursor = "", oid = "";
    for (;;) {
      const { repository } = await graphql(query, cursor ? [...args, "-f", "after=" + cursor] : args);
      const pr = repository.pullRequest;
      if (!pr) throw new Error("PR을 찾을 수 없습니다.");
      if (oid && oid !== pr.headRefOid) throw new Error("PR이 업데이트되었습니다. 다시 조회하세요.");
      oid = pr.headRefOid;
      const page = pr.commits.nodes[0]?.commit.statusCheckRollup?.contexts;
      for (const check of page?.nodes ?? []) {
        const workflow = check.checkSuite?.workflowRun?.workflow?.name;
        checks.push({ name: workflow ? workflow + " / " + check.name : check.name ?? check.context,
          link: check.detailsUrl ?? check.targetUrl ?? null, state: check.conclusion ?? check.status ?? check.state });
      }
      if (page?.pageInfo.hasNextPage) { cursor = page.pageInfo.endCursor; continue; }
      const methods: ("MERGE" | "SQUASH" | "REBASE")[] = [];
      if (["WRITE", "MAINTAIN", "ADMIN"].includes(repository.viewerPermission)) {
        if (repository.mergeCommitAllowed) methods.push("MERGE");
        if (repository.squashMergeAllowed) methods.push("SQUASH");
        if (repository.rebaseMergeAllowed) methods.push("REBASE");
      }
      return { title: pr.title, number: pr.number, state: pr.state, draft: pr.isDraft, oid,
        author: pr.author?.login ?? null, additions: pr.additions, deletions: pr.deletions, files: pr.changedFiles,
        reviewers: pr.latestReviews.nodes.filter((r: { author: unknown }) => r.author).map((r: { author: { login: string }; state: string }) => ({ login: r.author.login, state: r.state })),
        head: pr.headRefName, base: pr.baseRefName, mergeState: pr.mergeStateStatus, review: pr.reviewDecision, methods, checks };
    }
  });
  server.handle(mergePull, async ({ url, oid, method }) => {
    const data = await graphql(`query($owner:String!,$repo:String!,$number:Int!){
      repository(owner:$owner,name:$repo){pullRequest(number:$number){id}}}`, coordinates(url));
    const result = await graphql(`mutation($id:ID!,$oid:GitObjectID!,$method:PullRequestMergeMethod!){
      mergePullRequest(input:{pullRequestId:$id,expectedHeadOid:$oid,mergeMethod:$method}){pullRequest{merged}}}`,
      ["-f", "id=" + data.repository.pullRequest.id, "-f", "oid=" + oid, "-f", "method=" + method]);
    return { merged: result.mergePullRequest.pullRequest.merged };
  });
}

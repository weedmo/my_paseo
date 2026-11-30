import { installWorkspaceLinkClick } from "./workspace-link-click";
import { pullUrl } from "../shared/pull-request";
import { PullRequest } from "./pull-request";
import React, { createContext, useContext, useCallback, useState, useSyncExternalStore } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useAgent, useRpc, type PluginClientContext, type PluginWorkspacePanelProps } from "@getpaseo/plugin/client";
import { MarkdownBody } from "./detail/markdown";
import { useStyles, type Styles } from "./theme/use-styles";
import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { issuePreview, issueUrl } from "../shared/issue-preview";
import { openExternalUrl as openLink } from "./web";

import { ReplyLink } from "./link-context";

const BoardStyles = createContext<Styles | null>(null);

export function IssueContent({ url, theme }: { url?: string; theme: PluginWorkspacePanelProps["theme"] }) {
    const styles = useContext(BoardStyles);
    const open = useContext(ReplyLink);
    const read = useRpc(issuePreview);
    const result = useQuery({
      queryKey: ["github-integration-issue", url],
      enabled: !!url,
      queryFn: () => read({ url: url! }),
      retry: false,
    });
    const issue = result.data;
    return <ScrollView key={url} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text selectable style={{ color: theme.colors.foreground, fontWeight: "600" }}>
        {issue ? `#${issue.number} · ${issue.title}` : !url ? "대화에서 GitHub 이슈를 선택하세요." :
          result.error ? String(result.error.message) : "이슈를 불러오는 중…"}
      </Text>
      {issue && styles && <MarkdownBody source={issue.body || "본문이 없습니다."} styles={styles} onOpenLink={open} renderImage={({url, alt}) => <Text accessibilityRole="link" style={styles.mdLink} onPress={() => open(url)}>{alt || url}</Text>} />}
    </ScrollView>;
}

function Preview({ url, theme, select, browser }: {
  url: string | undefined; theme: PluginWorkspacePanelProps["theme"]; select: (url: string) => void; browser?: ((url: string) => void) | undefined;
}) {
    if (!url) return <Text style={{ color: theme.colors.foreground }}>대화에서 웹 링크를 선택하세요.</Text>;
    const issue = url.split(/[?#]/, 1)[0] ?? url;
    function action(label: string, press: () => void) {
      return <Pressable accessibilityRole="button" onPress={press} style={{ paddingVertical: 5, paddingHorizontal: 8, backgroundColor: theme.colors.surface1, borderRadius: 5 }}>
        <Text style={{ color: theme.colors.foreground, fontSize: 12 }}>{label}</Text>
      </Pressable>;
    }

    return <View style={{ flex: 1, padding: 12, gap: 10 }}>
      <Text selectable numberOfLines={2} style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>{pullUrl.test(issue) || issueUrl.test(issue) ? issue.split("/").slice(3, 5).join("/") : url}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {browser && action("Paseo에서 열기", () => browser(url))}
      {action("외부 브라우저에서 열기", () => openLink(url))}
      </View>
      {pullUrl.test(issue) && <PullRequest openCheck={select} key={issue} url={issue} color={theme.colors.foreground} />}
      {issueUrl.test(issue) && <IssueContent key={issue} url={issue} theme={theme} />}
    </View>;
  }

export function BoardLinks({ children, ...props }: React.PropsWithChildren<PluginSurfaceProps>) {
  const styles = useStyles(props);
  const { theme } = props;
  const [url, setUrl] = useState<string>();
  return <BoardStyles.Provider value={styles}><ReplyLink.Provider value={href => { if (/^https?:\/\//i.test(href)) setUrl(href); }}>
    <View style={{ flex: 1, flexDirection: "row" }}>
      <View style={{ flex: 1 }}>{children}</View>
      {url && <View style={{ width: "45%", maxWidth: 520, borderLeftWidth: 1, borderColor: theme.colors.border }}>
        <Pressable accessibilityRole="button" onPress={() => setUrl(undefined)} style={{ padding: 8 }}><Text style={{ color: theme.colors.foreground }}>닫기</Text></Pressable>
        <Preview url={url} theme={theme} select={setUrl} />
      </View>}
    </View>
  </ReplyLink.Provider></BoardStyles.Provider>;
}

export function createIssuePreview(client: PluginClientContext) {
  const selected = new Map<string, string>();
  const listeners = new Set<() => void>();
  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }
  function Panel(props: PluginWorkspacePanelProps) {
    const { workspaceId, host, navigation, theme } = props;
    const styles = useStyles(props);
    const select = (link: string) => { if (/^https?:\/\//i.test(link)) choose(workspaceId, link); };
    const url = useSyncExternalStore(subscribe, () => selected.get(workspaceId));
    return <BoardStyles.Provider value={styles}><ReplyLink.Provider value={select}><Preview url={url} theme={theme} select={select} browser={navigation?.openBrowser ? link => navigation.openBrowser!({ url: link, workspaceId, serverId: host.id }) : undefined} /></ReplyLink.Provider></BoardStyles.Provider>;
  }
  function choose(workspaceId: string, link: string) {
    selected.set(workspaceId, link);
    for (const listener of listeners) listener();
  }
  const remove = client.addWorkspacePanel({ id: "github-issue", title: "링크 열기", icon: "Link", locations: ["explorer"], Component: Panel });
  function Links({ agentId, children }: React.PropsWithChildren<{ agentId: string }>) {
    const workspaceId = useAgent(agentId, agent => agent.workspaceId);
    const open = useCallback((href: string) => {
      if (!/^https?:\/\//i.test(href)) return openLink(href);
      if (!workspaceId) return;
      choose(workspaceId, href);
      client.openPanel("github-issue", { workspaceId, location: "explorer" });
    }, [workspaceId]);
    return <ReplyLink.Provider value={open}>{children}</ReplyLink.Provider>;
  }
  const stopClicks = installWorkspaceLinkClick((workspaceId, url) => {
    if (!client.composers({ focused: true }).length) return false;
    choose(workspaceId, url);
    client.openPanel("github-issue", { workspaceId, location: "explorer" });
    return true;
  });
  return { Links, remove: () => { stopClicks(); remove(); } };
}

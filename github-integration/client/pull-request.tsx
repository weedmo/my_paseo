import { ReplyLink } from "./link-context";
import React, { useContext, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useRpc } from "@getpaseo/plugin/client";
import { readPull, mergePull } from "../shared/pull-request";

type Method = "MERGE" | "SQUASH" | "REBASE";
const labels: Record<Method, string> = { MERGE: "Merge commit", SQUASH: "Squash and merge", REBASE: "Rebase and merge" };
const active = new Set(["QUEUED", "PENDING", "IN_PROGRESS", "WAITING", "REQUESTED", "EXPECTED"]);
export function PullRequest({ url, color, openCheck, checksOnly = false }: { url: string; color: string; openCheck?: (url: string) => void; checksOnly?: boolean }) {
  const openLink = useContext(ReplyLink);
  const read = useRpc(readPull), merge = useRpc(mergePull);
  const result = useQuery({ queryKey: ["pull-request-status", url], queryFn: () => read({ url }),
    refetchInterval: query => query.state.data?.state === "OPEN" ? 15000 : false, retry: false });
  const [choice, setChoice] = useState<{ method: Method; oid: string } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const locked = useRef(false);
  const pr = result.data;
  function button(label: string, press: () => void) {
    return <Pressable key={label} accessibilityRole="button" disabled={busy} onPress={press} style={{ paddingVertical: 6, paddingHorizontal: 9, alignSelf: "flex-start", borderRadius: 6, backgroundColor: "rgba(125,135,150,0.14)" }}>
      <Text style={{ color, fontWeight: "600", fontSize: 12 }}>{label}</Text></Pressable>;
  }
  async function confirm() {
    if (!choice || locked.current || pr?.oid !== choice.oid) return;
    locked.current = true;
    setBusy(true);
    try {
      const response = await merge({ url, ...choice });
      setMessage(response.merged ? "병합했습니다." : "GitHub에서 병합을 확인하지 못했습니다.");
    } catch (error) { setMessage(String(error)); }
    finally { setChoice(null); await result.refetch(); locked.current = false; setBusy(false); }
  }
  const checks = pr?.checks ?? [];
  const failures = new Set(["FAILURE", "ERROR", "TIMED_OUT", "ACTION_REQUIRED", "CANCELLED", "STARTUP_FAILURE", "STALE"]);
  const groups = [
    { label: "실패", mark: "×", tint: "#d65c59", rows: checks.filter(c => failures.has(c.state)) },
    { label: "진행·대기", mark: "◷", tint: "#ba8a32", rows: checks.filter(c => active.has(c.state)) },
    { label: "통과", mark: "✓", tint: "#39946d", rows: checks.filter(c => c.state === "SUCCESS") },
    { label: "기타", mark: "–", tint: "#8491a1", rows: checks.filter(c => !active.has(c.state) && !failures.has(c.state) && c.state !== "SUCCESS") },
  ] as const;
  const branchStatus: Record<string, string> = { CLEAN: "병합 가능", BLOCKED: "병합 차단", DIRTY: "충돌 해결 필요", BEHIND: "브랜치 업데이트 필요", UNKNOWN: "상태 확인 중", UNSTABLE: "검사 확인 필요" };
  const reviewStatus: Record<string, string> = { APPROVED: "리뷰 승인", REVIEW_REQUIRED: "리뷰 필요", CHANGES_REQUESTED: "수정 요청" };
  const attention = groups[0].rows.length + groups[1].rows.length;
  const content = <View style={{ gap: 12, padding: 12 }}>
    {result.error && <Text selectable style={{ color }}>{String(result.error)}</Text>}
    {pr ? <>
      {!checksOnly && <>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <View style={{ backgroundColor: pr.state === "MERGED" ? "#8250df" : pr.state === "CLOSED" ? "#cf222e" : pr.draft ? "#59636e" : "#1a7f37", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 16 }}>
            <Text style={{ color: "white", fontSize: 12, fontWeight: "700" }}>{pr.draft ? "Draft" : pr.state === "MERGED" ? "Merged" : pr.state === "CLOSED" ? "Closed" : "Open"}</Text>
          </View>
          <Text style={{ color, opacity: 0.7 }}>Pull request #{pr.number}</Text>
        </View>
        <Text selectable style={{ color, fontSize: 20, lineHeight: 27, fontWeight: "700" }}>{pr.title}</Text>
        <Text selectable style={{ color, fontSize: 13 }}>{pr.author ? "@" + pr.author + "  ·  " : ""}{pr.head} → {pr.base}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9, alignItems: "center" }}>
          <Text style={{ color, opacity: 0.75 }}>{pr.files == null ? "변경 내역" : "변경 파일 " + pr.files + "개"}</Text>
          <Text style={{ color: "#39946d", fontWeight: "700" }}>+{pr.additions}</Text>
          <Text style={{ color: "#d65c59", fontWeight: "700" }}>−{pr.deletions}</Text>
          <Text selectable style={{ color, opacity: 0.65 }}>{pr.oid.slice(0, 7)}</Text>
        </View>
        {!!pr.reviewers?.length && <View style={{ gap: 4 }}><Text style={{ color, fontWeight: "700" }}>최근 리뷰</Text>
          {pr.reviewers.map(r => <Text key={r.login} selectable style={{ color, fontSize: 13 }}>@{r.login}  ·  {reviewStatus[r.state] ?? (r.state === "COMMENTED" ? "의견 남김" : r.state)}</Text>)}
        </View>}
      </>}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ color, fontWeight: "700" }}>CI 검사 · {checks.length}</Text>
        {button("새로고침", () => { void result.refetch(); })}
      </View>
      {checks.length > 0 ? <>
        <View style={{ flexDirection: "row", height: 5, gap: 2, borderRadius: 3, overflow: "hidden" }}>
          {groups.filter(g => g.rows.length).map(g => <View key={g.label} style={{ flex: g.rows.length, backgroundColor: g.tint }} />)}
        </View>
        <Text style={{ color, fontSize: 13 }}>{groups.filter(g => g.rows.length).map(g => g.label + " " + g.rows.length).join("   ·   ")}</Text>
        {groups.map((g, index) => (expanded || index < 2 ? g.rows : []).map((check, i) =>
          <View key={g.label + i} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
            <Text accessibilityLabel={g.label} style={{ color: g.tint, fontWeight: "700" }}>{g.mark}</Text>
            <View style={{ flex: 1 }}><Text selectable style={{ color, fontSize: 13 }}>{check.name}</Text>
              <Text style={{ color, opacity: 0.65, fontSize: 11 }}>{check.state}</Text>
              {check.link && /^https?:\/\//i.test(check.link) && button("실행 상세 보기", () => {
                if (openCheck) openCheck(check.link!); else openLink(check.link!);
              })}</View>
          </View>))}
        {checks.length > attention && button(expanded ? "완료된 검사 접기" : "완료된 검사 " + (checks.length - attention) + "개 보기", () => setExpanded(!expanded))}
      </> : <Text style={{ color, opacity: 0.7 }}>보고된 검사가 없습니다.</Text>}
      {!checksOnly && <View style={{ gap: 4, marginTop: 6 }}>
        <Text style={{ color, fontWeight: "700" }}>병합</Text>
        <Text style={{ color, fontSize: 13 }}>{branchStatus[pr.mergeState] ?? pr.mergeState}{pr.review ? " · " + (reviewStatus[pr.review] ?? pr.review) : ""}</Text>
      </View>}
      {!checksOnly && pr.state === "OPEN" && !pr.draft && !result.error && !["BLOCKED","DIRTY","BEHIND","UNKNOWN"].includes(pr.mergeState) &&
        (choice && choice.oid === pr.oid ? <>
          <Text style={{ color }}>{pr.base}에 {labels[choice.method]} 방식으로 병합할까요? ({pr.oid.slice(0, 7)})</Text>
          {button("병합 확인", () => { void confirm(); })}{button("취소", () => setChoice(null))}
        </> : pr.methods.map(method => button(labels[method], () => { setMessage(""); setChoice({ method, oid: pr.oid }); })))}
    </> : !result.error && <Text style={{ color }}>PR을 불러오는 중…</Text>}
    {!pr && result.error && button("다시 시도", () => { void result.refetch(); })}
    {!!message && <Text selectable style={{ color }}>{message}</Text>}
  </View>;
  return checksOnly ? content : <ScrollView>{content}</ScrollView>;
}

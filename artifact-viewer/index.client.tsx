import { type PluginClientContext, type PluginFilePanelProps, useFileText, useFileUrl } from "@getpaseo/plugin/client";
import { DocumentFrame, Loading } from "@getpaseo/plugin/client/ui";
import { Platform, Text } from "react-native";
import { webPreview } from "./client/web";

function NativeArtifact({ file, theme }: PluginFilePanelProps) {
  const state = useFileUrl(file);
  if (state.status === "loading") return <Loading />;
  if (state.status === "error") return <Text style={{color: theme.colors.statusDanger}}>{state.error.message}</Text>;
  return <DocumentFrame url={state.url} />;
}

function WebArtifact({ file, theme }: PluginFilePanelProps) {
  const state = useFileText(file);
  if (state.status === "loading") return <Loading />;
  if (state.status === "error") return <Text style={{color: theme.colors.statusDanger}}>{state.error.message}</Text>;
  return webPreview(state.text, file.name);
}

export default function contribute(client: PluginClientContext) {
  return client.addFilePanel({
    id: "html", title: "HTML Artifact", icon: "PanelsTopLeft",
    files: { extensions: ["html", "htm"] }, Component: Platform.OS === "web" ? WebArtifact : NativeArtifact,
  });
}

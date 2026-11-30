import { createElement } from "react";
import { Platform } from "react-native";

export function webPreview(html: string, title: string) {
  if (Platform.OS !== "web") return null;
  return createElement("iframe", {
    srcDoc: html, title, sandbox: "allow-scripts", referrerPolicy: "no-referrer",
    style: { flex: 1, width: "100%", height: "100%", border: 0, backgroundColor: "white" },
  });
}

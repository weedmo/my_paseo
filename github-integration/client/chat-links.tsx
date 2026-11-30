import { useContext } from "react";
import { Text } from "react-native";
import type { PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { MarkdownBody } from "./detail/markdown";
import { ReplyLink } from "./link-context";
import { useStyles } from "./theme/use-styles";

export function ChatLinks(props: PluginTimelineItemProps<{ text: string }>) {
  const open = useContext(ReplyLink);
  const styles = useStyles(props);
  return <MarkdownBody source={props.item.data.text} styles={styles} onOpenLink={open}
    renderImage={({ url, alt }) => <Text accessibilityRole="link" style={styles.mdLink} onPress={() => open(url)}>{alt || url}</Text>} />;
}

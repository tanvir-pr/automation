import { useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, ApiError } from "../api";
import type { ChatTurn, ToolInvocation } from "../types";
import { Btn, Field, Msg } from "../ui";
import { colors, radius, space } from "../theme";

const SUGGESTIONS = [
  "আজকের বিক্রি কত?",
  "লো স্টক কী কী?",
  "বাকি SMS খসড়া বানাও",
  "কার কত বাকি?",
];

type Bubble = ChatTurn & { tools?: ToolInvocation[] };

function draftBody(tools?: ToolInvocation[]): string | null {
  const hit = tools?.find((t) => t.name === "draft_customer_message");
  if (!hit?.result_preview) return null;
  try {
    const data = JSON.parse(hit.result_preview) as { body?: string };
    return data.body?.trim() || null;
  } catch {
    return null;
  }
}

export function ChatScreen() {
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState<Bubble[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(textIn?: string) {
    const text = (textIn ?? message).trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    const prior = history.map(({ role, content }) => ({ role, content }));
    const next: Bubble[] = [...history, { role: "user", content: text }];
    setHistory(next);
    try {
      const res = await api.chat(text, prior);
      const reply = (res.reply || "").trim() || "উত্তর পাওয়া যায়নি — আবার চেষ্টা করুন।";
      setHistory([
        ...next,
        {
          role: "assistant",
          content: reply,
          tools: res.tools_used,
        },
      ]);
    } catch (e) {
      const msg =
        e instanceof Error && e.name === "AbortError"
          ? "সময় শেষ — আবার চেষ্টা করুন।"
          : e instanceof ApiError
            ? e.message
            : "Chat failed";
      setError(msg);
      setHistory(history);
      setMessage(text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View
        style={{
          flex: 1,
          paddingTop: Math.max(insets.top, 16) + 8,
          paddingHorizontal: space.lg,
        }}
      >
        <Text style={{ color: colors.accent, fontWeight: "800", fontSize: 12, letterSpacing: 1 }}>
          AI HELPER
        </Text>
        <Text
          style={{
            fontSize: 26,
            fontWeight: "800",
            color: colors.ink,
            letterSpacing: -0.4,
            marginBottom: 8,
          }}
        >
          Ask the shop
        </Text>
        <Msg text={error} />
        <FlatList
          style={{ flex: 1 }}
          data={history}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{ paddingBottom: 12, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={{ paddingTop: 28, alignItems: "center" }}>
              <Text style={{ fontWeight: "700", color: colors.ink }}>
                স্টক, বিক্রি, বাকি বা SMS খসড়া
              </Text>
              <Text style={{ color: colors.muted, marginTop: 6, textAlign: "center" }}>
                নিচের প্রম্পট ট্যাপ করে শুরু করুন
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                  marginTop: 16,
                  justifyContent: "center",
                }}
              >
                {SUGGESTIONS.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => void send(s)}
                    style={{
                      backgroundColor: colors.panel,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: radius.pill,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                    }}
                  >
                    <Text style={{ fontWeight: "700", color: colors.accent, fontSize: 12 }}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const draft = item.role === "assistant" ? draftBody(item.tools) : null;
            return (
              <View
                style={{
                  alignSelf: item.role === "user" ? "flex-end" : "flex-start",
                  backgroundColor: item.role === "user" ? colors.ink : colors.panel,
                  padding: 12,
                  borderRadius: 16,
                  marginBottom: 8,
                  maxWidth: "92%",
                  borderWidth: item.role === "user" ? 0 : 1,
                  borderColor: colors.border,
                }}
              >
                <Text
                  style={{
                    color: item.role === "user" ? "#fff" : colors.ink,
                    lineHeight: 20,
                  }}
                >
                  {item.content}
                </Text>
                {draft && draft !== item.content ? (
                  <View
                    style={{
                      marginTop: 10,
                      padding: 10,
                      borderRadius: 12,
                      backgroundColor: colors.canvas,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "700", color: colors.muted }}>
                      SMS খসড়া
                    </Text>
                    <Text style={{ marginTop: 4, color: colors.ink, lineHeight: 20 }}>{draft}</Text>
                  </View>
                ) : null}
              </View>
            );
          }}
        />
        <Field
          value={message}
          onChangeText={setMessage}
          placeholder="স্টক, বিক্রি, বাকি SMS…"
          onSubmitEditing={() => void send()}
        />
        <Btn label={busy ? "Thinking…" : "Send"} onPress={() => void send()} busy={busy} />
        <View style={{ height: Math.max(insets.bottom, 12) }} />
      </View>
    </KeyboardAvoidingView>
  );
}

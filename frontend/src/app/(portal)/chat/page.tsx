"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Alert, PageHeader } from "@/components/ui";
import { ChatRichReply } from "@/components/ChatRichReply";
import type { ChatTurn } from "@/lib/types";

type ToolUsed = {
  name: string;
  arguments: Record<string, unknown>;
  result_preview: string;
};

type Bubble = ChatTurn & { tools?: ToolUsed[]; ask?: string };

export default function ChatPage() {
  const { t, lang } = useI18n();
  const [history, setHistory] = useState<Bubble[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(
    () => [
      t("chat.s1"),
      t("chat.s2"),
      t("chat.s3"),
      t("chat.s4"),
      t("chat.s5"),
      t("chat.s6"),
      t("chat.s7"),
      t("chat.s8"),
    ],
    [t],
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, busy]);

  async function send(message: string) {
    const text = message.trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");
    const prior = history.map(({ role, content }) => ({ role, content }));
    setHistory((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    try {
      const res = await api.chat(text, prior);
      const reply =
        (res.reply || "").trim() ||
        (lang === "bn"
          ? "উত্তর পাওয়া যায়নি — আবার চেষ্টা করুন।"
          : "No reply received — try again.");
      setHistory((prev) => [
        ...prev,
        {
          role: "assistant",
          content: reply,
          tools: res.tools_used,
          ask: text,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "AbortError"
          ? lang === "bn"
            ? "সময় শেষ — AI দেরি করছে। আবার চেষ্টা করুন।"
            : "Timed out — AI is slow. Try again."
          : err instanceof Error
            ? err.message
            : t("chat.failed");
      setError(msg);
      setHistory((prev) => prev.slice(0, -1));
      setInput(text);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <div className="flex h-[calc(100vh-5.5rem)] flex-col gap-3">
      <PageHeader title={t("chat.title")} subtitle={t("chat.subtitle")} />

      <section className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-3 overflow-y-auto p-3 md:p-4">
          {history.length === 0 ? (
            <div className="empty-hero">
              <strong>{t("chat.empty")}</strong>
              <p className="mt-1 max-w-sm text-sm">
                {lang === "bn"
                  ? "স্টক, বিক্রি বা বাকি — নিচে ট্যাপ করে শুরু করুন।"
                  : "Ask about stock, sales, or dues — or tap a prompt below."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="filter-chip"
                    onClick={() => void send(s)}
                    disabled={busy}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="filter-chip"
                  onClick={() => void send(s)}
                  disabled={busy}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {history.map((m, idx) =>
            m.role === "user" ? (
              <article key={`${m.role}-${idx}`} className="chat-bubble-user text-sm leading-relaxed">
                <p className="whitespace-pre-wrap">{m.content}</p>
              </article>
            ) : (
              <article key={`${m.role}-${idx}`} className="chat-bubble-ai">
                <ChatRichReply content={m.content} tools={m.tools} userQuery={m.ask} />
              </article>
            ),
          )}
          {busy ? (
            <p className="flex items-center gap-2 text-sm text-[var(--muted)]">
              <span className="thinking" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              {t("chat.thinking")}
            </p>
          ) : null}
          <div ref={endRef} />
        </div>

        <form onSubmit={onSubmit} className="chat-composer">
          <input
            className="field"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("chat.placeholder")}
            disabled={busy}
          />
          <button className="btn btn-primary shrink-0" type="submit" disabled={busy || !input.trim()}>
            {t("chat.send")}
          </button>
        </form>
      </section>
      {error ? <Alert>{error}</Alert> : null}
    </div>
  );
}

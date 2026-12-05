"use client";

import { useEffect, useRef, useState } from "react";
import { socket } from "@/lib/socket";
import { useGame } from "@/store/gameStore";

type ChatMsg =
  | {
      id: string;
      seq: number;
      type: "user";
      userId: string;
      nickname: string;
      message: string;
      at: number;
    }
  | { id: string; seq: number; type: "system"; message: string; at: number };

const formatTime = (at: number) =>
  new Date(at).toLocaleTimeString("ko-KR", {
    hour: "numeric",
    minute: "2-digit",
  });
const minuteOf = (at: number) => Math.floor(at / 60000);

function ChatIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

// 안 읽은 사람 수 표시 (읽으면 사라진다)
const pill = {
  minWidth: 16,
  height: 16,
  padding: "0 4px",
  borderRadius: 999,
  background: "#D61F85",
  color: "#fff",
  fontSize: 10,
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
} as const;

export default function ChatBox() {
  const myId = useGame((s) => s.myId);
  const players = useGame((s) => s.room?.players);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [reads, setReads] = useState<Record<string, number>>({}); // 사용자 id -> 읽은 마지막 번호
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const [chatBoxToggle, setChatBoxToggle] = useState(false); // 높이 확대/축소
  const [open, setOpen] = useState(false); // 채팅창 열림/닫힘

  // 서버가 기억하는 대화와 읽음 상태를 받는다 (처음, 재연결할 때)
  useEffect(() => {
    const sync = () =>
      socket.emit(
        "chat:sync",
        (res: {
          ok: boolean;
          messages?: ChatMsg[];
          reads?: Record<string, number>;
        }) => {
          if (!res?.ok) return;
          setMessages(res.messages ?? []);
          setReads(res.reads ?? {});
        },
      );
    const onMsg = (m: ChatMsg) => {
      setMessages((prev) =>
        prev.some((x) => x.seq === m.seq) ? prev : [...prev.slice(-99), m],
      );
      // 보낸 사람은 자기 메시지까지 읽은 것이다 (서버와 같은 규칙)
      if (m.type === "user")
        setReads((r) => ({
          ...r,
          [m.userId]: Math.max(r[m.userId] ?? 0, m.seq),
        }));
    };
    const onRead = (e: { userId: string; upTo: number }) =>
      setReads((r) => ({
        ...r,
        [e.userId]: Math.max(r[e.userId] ?? 0, e.upTo),
      }));

    sync();
    socket.on("connect", sync);
    socket.on("chat:message", onMsg);
    socket.on("chat:read", onRead);
    return () => {
      socket.off("connect", sync);
      socket.off("chat:message", onMsg);
      socket.off("chat:read", onRead);
    };
  }, []);

  const lastSeq = messages.length ? messages[messages.length - 1].seq : 0;

  // 채팅창이 열려 있고 화면이 보이면 "여기까지 읽었다"고 서버에 알린다
  useEffect(() => {
    if (!open || !lastSeq) return;
    const markRead = () => {
      if (document.visibilityState === "visible")
        socket.emit("chat:read", { upTo: lastSeq });
    };
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [open, lastSeq]);

  // 닫혀 있을 때 아이콘에 보이는 안 읽은 메시지 수 (서버의 읽음 기록 기준)
  const myRead = reads[myId ?? ""] ?? 0;
  const unread = messages.filter(
    (m) => m.type === "user" && m.userId !== myId && m.seq > myRead,
  ).length;

  // 이 메시지를 아직 안 읽은 사람 수 (보낸 사람 제외)
  const unreadBy = (m: Extract<ChatMsg, { type: "user" }>) =>
    (players ?? []).filter(
      (p) => p.id !== m.userId && (reads[p.id] ?? 0) < m.seq,
    ).length;

  // 페이지 전체가 아니라 채팅 목록만 맨 아래로 스크롤 (열릴 때도 실행)
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  const send = () => {
    if (!input.trim()) return;
    socket.emit(
      "chat:send",
      { message: input },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) alert(res.error);
      },
    );
    setInput("");
  };

  // 닫힌 상태: 오른쪽 아래에 열기 아이콘만 보인다.
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={
          unread > 0 ? `채팅 열기, 안 읽은 메시지 ${unread}개` : "채팅 열기"
        }
        style={{
          position: "fixed",
          right: 16,
          bottom: 16,
          width: 48,
          height: 48,
          borderRadius: "50%",
          border: "none",
          background: "#fee500",
          color: "#191919",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
          cursor: "pointer",
          zIndex: 50,
        }}
      >
        <ChatIcon />
        {unread > 0 && (
          <span
            style={{
              ...pill,
              position: "absolute",
              top: -4,
              right: -4,
              minWidth: 18,
              height: 18,
              fontSize: 11,
            }}
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      style={{
        position: "relative",
        flex: "none",
        width: "100%",
        maxWidth: 400,
        margin: "0 auto",
        border: "1px solid #e5e5e5",
        height: chatBoxToggle ? "min(450px, 60dvh)" : "150px",
        overflow: "hidden",
        borderRadius: 8,
        background: "#fff",
        fontSize: 13,
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="채팅 닫기"
        style={{
          position: "absolute",
          top: 6,
          right: 14,
          zIndex: 2,
          width: 28,
          height: 28,
          borderRadius: "50%",
          border: "none",
          background: "rgba(0,0,0,0.25)",
          color: "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
      >
        <CloseIcon />
      </button>

      {/* 대화 영역 (누르면 높이 확대/축소) */}
      <div
        ref={listRef}
        style={{
          width: "100%",
          top: 0,
          overflowY: "auto",
          background: "#b2c7d9",
          padding: "12px 10px",
          display: "flex",
          flexDirection: "column",
          gap: 4,
          position: "absolute",
          bottom: 50,
          borderRadius: "9px 9px 0 0",
        }}
        onClick={(e) => {
          setChatBoxToggle(!chatBoxToggle);
          e.stopPropagation();
        }}
      >
        {messages.map((m, i) => {
          if (m.type === "system") {
            return (
              <div key={m.id} style={{ textAlign: "center", margin: "8px 0" }}>
                <span
                  style={{
                    display: "inline-block",
                    background: "rgba(0,0,0,0.22)",
                    color: "#fff",
                    fontSize: 11,
                    padding: "3px 10px",
                    borderRadius: 999,
                  }}
                >
                  {m.message}
                </span>
              </div>
            );
          }

          const mine = m.userId === myId;
          const prev = messages[i - 1];
          const next = messages[i + 1];
          // 같은 사람이 연속으로 보낸 경우 닉네임 생략
          const showName =
            !mine &&
            !(prev && prev.type === "user" && prev.userId === m.userId);
          // 같은 사람이 같은 분에 연속으로 보냈으면 마지막 메시지에만 시각 표시
          const showTime = !(
            next &&
            next.type === "user" &&
            next.userId === m.userId &&
            minuteOf(next.at) === minuteOf(m.at)
          );
          const left = unreadBy(m);

          return (
            <div
              key={m.id}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: mine ? "flex-end" : "flex-start",
                marginTop: showName ? 6 : 0,
              }}
            >
              {showName && (
                <span
                  style={{ fontSize: 11, color: "#444", margin: "0 4px 3px" }}
                >
                  {m.nickname}
                </span>
              )}
              <div
                style={{
                  display: "flex",
                  flexDirection: mine ? "row-reverse" : "row",
                  alignItems: "flex-end",
                  gap: 5,
                  maxWidth: "85%",
                }}
              >
                <div
                  style={{
                    background: mine ? "#fee500" : "#fff",
                    color: "#191919",
                    padding: "7px 10px",
                    borderRadius: 12,
                    borderTopRightRadius: mine && showName !== false ? 4 : 12,
                    borderTopLeftRadius: !mine && showName ? 4 : 12,
                    lineHeight: 1.4,
                    wordBreak: "break-word",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {m.message}
                </div>
                {/* 안 읽은 사람 수(읽으면 사라짐) + 보낸 시각 */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: mine ? "flex-end" : "flex-start",
                    gap: 2,
                    flexShrink: 0,
                  }}
                >
                  {left > 0 && (
                    <span
                      style={pill}
                      aria-label={`${left}명이 아직 읽지 않음`}
                    >
                      {left}
                    </span>
                  )}
                  {showTime && (
                    <span
                      style={{
                        fontSize: 10,
                        color: "#3a3a3a",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatTime(m.at)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 입력 영역 */}
      <div
        style={{
          width: "100%",
          height: 50,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: 8,
          borderRadius: "0 0 9px 9px",
          background: "#fff",
          borderTop: "1px solid #e5e5e5",
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            // 한글 입력 중 Enter가 두 번 전송되는 것을 방지
            if (e.key === "Enter" && !e.nativeEvent.isComposing) send();
          }}
          maxLength={200}
          placeholder="메시지를 입력하세요"
          style={{
            flex: 1,
            padding: "8px 12px",
            borderRadius: 18,
            border: "1px solid #e5e5e5",
            background: "#f5f5f5",
            outline: "none",
            fontSize: 13,
          }}
        />
        <button
          onClick={send}
          disabled={!input.trim()}
          style={{
            padding: "8px 14px",
            borderRadius: 18,
            border: "none",
            background: input.trim() ? "#fee500" : "#f0f0f0",
            color: input.trim() ? "#191919" : "#aaa",
            fontWeight: 600,
            cursor: input.trim() ? "pointer" : "default",
          }}
        >
          전송
        </button>
      </div>
    </div>
  );
}

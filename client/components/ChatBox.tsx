"use client";

import { useEffect, useRef, useState } from "react";
import { socket } from "@/lib/socket";
import { useGame } from "@/store/gameStore";

type ChatMsg =
  | {
      id: string;
      type: "user";
      userId: string;
      nickname: string;
      message: string;
      at: number;
    }
  | { id: string; type: "system"; message: string; at: number };

const formatTime = (at: number) =>
  new Date(at).toLocaleTimeString("ko-KR", {
    hour: "numeric",
    minute: "2-digit",
  });

// 채팅 열기 아이콘 (말풍선)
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

// 채팅 닫기 아이콘 (X)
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

export default function ChatBox() {
  const myId = useGame((s) => s.myId); // 내 메시지 구분용
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const [chatBoxToggle, setChatBoxToggle] = useState(false); // 높이 확대/축소
  const [open, setOpen] = useState(false); // 채팅창 열림/닫힘 (처음엔 닫힘)
  const [unread, setUnread] = useState(0); // 닫혀 있는 동안 도착한 메시지 수
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
    if (open) setUnread(0);
  }, [open]);

  // 닫혀 있어도 이 컴포넌트는 계속 살아 있어서 메시지를 계속 받는다.
  useEffect(() => {
    const onMsg = (m: ChatMsg) => {
      setMessages((prev) => [...prev.slice(-99), m]);
      const mine = m.type === "user" && m.userId === useGame.getState().myId;
      if (!openRef.current && !mine) setUnread((n) => n + 1);
    };
    socket.on("chat:message", onMsg);
    return () => {
      socket.off("chat:message", onMsg);
    };
  }, []);

  // 페이지 전체가 아니라 채팅 목록만 맨 아래로 스크롤 (열릴 때도 실행)
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  const send = () => {
    if (!input.trim()) return;
    console.log("connected?", socket.connected);
    socket
      .timeout(5000)
      .emit(
        "chat:send",
        { message: input },
        (err: Error | null, res?: { ok: boolean; error?: string }) => {
          if (err)
            return console.error(
              "서버 응답 없음 (이벤트 이름 불일치 또는 서버 구버전)",
              err,
            );
          if (!res?.ok) alert(res?.error);
        },
      );
    setInput("");
  };
  // 닫힌 상태: 화면 오른쪽 아래에 열기 아이콘만 보인다.
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="채팅 열기"
        style={{
          position: "absolute",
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
              position: "absolute",
              top: -4,
              right: -4,
              minWidth: 18,
              height: 18,
              padding: "0 5px",
              borderRadius: 9,
              background: "#e5484d",
              color: "#fff",
              fontSize: 11,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
    );
  }

  // 열린 상태
  return (
    <div
      style={{
        position: "relative",
        flex: "none",
        width: "100%",
        maxWidth: 400,
        margin: "0 auto",
        border: "1px solid #e5e5e5",
        // 작은 화면에서 펼쳐도 게임 영역이 사라지지 않게 화면의 60%까지만
        height: chatBoxToggle ? "min(450px, 60dvh)" : "150px",
        overflow: "hidden",
        borderRadius: 8,
        background: "#fff",
        fontSize: 13,
      }}
    >
      {/* 닫기 아이콘 */}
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
          top: 0, // 변경: height 대신 위쪽 고정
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
          // 같은 사람이 연속으로 보낸 경우 닉네임 생략
          const showName =
            !mine &&
            !(prev && prev.type === "user" && prev.userId === m.userId);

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
                <span
                  style={{
                    fontSize: 10,
                    color: "#555",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  {formatTime(m.at)}
                </span>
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

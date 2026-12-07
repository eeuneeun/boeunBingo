"use client";

import StatCard from "@/components/admin/StatCard";
import { DataTable, ErrorText, Panel } from "@/components/admin/ui";
import { adminApi } from "@/lib/adminApi";
import { useAdminData } from "@/lib/useAdminData";

interface Room {
  id: string;
  mode: string;
  visibility: string;
  phase: string;
  picks: number;
  players: { id: string; nickname: string; ready: boolean }[];
}
interface Live {
  onlineUsers: number;
  rooms: Room[];
  playing?: number;
  waiting?: number;
  publicOpen?: number;
}

const PHASE: Record<string, string> = {
  waiting: "대기 중",
  playing: "진행 중",
  finished: "종료",
};

export default function LivePage() {
  const { data, error, reload } = useAdminData<Live>("/admin/live", 5000);

  const close = async (id: string) => {
    if (
      !window.confirm(`방 ${id}을(를) 닫을까요? 플레이어들은 로비로 돌아가요.`)
    )
      return;
    await adminApi(`/admin/live/rooms/${id}/close`, "POST");
    reload();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <h1 className="text-2xl font-bold">실시간</h1>
        <p className="text-xs text-muted">5초마다 갱신</p>
      </div>
      {error && <ErrorText text={error} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="접속 중" value={data.onlineUsers} />
            <StatCard label="진행 중인 방" value={data.playing ?? 0} />
            <StatCard label="대기 중인 방" value={data.waiting ?? 0} />
            <StatCard label="열린 공개 방" value={data.publicOpen ?? 0} />
          </div>
          <Panel title="방 목록" note={`${data.rooms.length}개`}>
            <DataTable
              rows={data.rooms}
              rowKey={(r) => r.id}
              columns={[
                {
                  head: "코드",
                  cell: (r) => <b className="tracking-widest">{r.id}</b>,
                },
                { head: "상태", cell: (r) => PHASE[r.phase] ?? r.phase },
                {
                  head: "모드",
                  cell: (r) => (r.mode === "champions" ? "챔피언" : "숫자"),
                },
                {
                  head: "공개",
                  cell: (r) => (r.visibility === "public" ? "공개" : "비공개"),
                },
                {
                  head: "플레이어",
                  cell: (r) => r.players.map((p) => p.nickname).join(", "),
                },
                { head: "선택", right: true, cell: (r) => r.picks },
                {
                  head: "",
                  right: true,
                  cell: (r) => (
                    <button
                      onClick={() => close(r.id)}
                      className="text-red-600 underline"
                    >
                      닫기
                    </button>
                  ),
                },
              ]}
            />
          </Panel>
        </>
      )}
    </div>
  );
}

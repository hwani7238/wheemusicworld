"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface User {
  id: string;
  email: string;
  nickname: string;
  color: string;
}

interface Room {
  id: string;
  title: string;
  description: string;
  theme: string;
  videoUrl: string;
  hostName: string;
  status: string;
  createdAt: string;
}

const THEMES = [
  { value: "Sahara", name: "EDM Sahara (밤)" },
  { value: "Outdoor", name: "Outdoor Rock Park (낮)" },
  { value: "Oasis", name: "Oasis Neon Lounge (밤)" },
];

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 실시간 공연방 관련 상태
  const [rooms, setRooms] = useState<Room[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomTitle, setRoomTitle] = useState("");
  const [roomDesc, setRoomDesc] = useState("");
  const [roomTheme, setRoomTheme] = useState("Sahara");
  const [roomVideoUrl, setRoomVideoUrl] = useState("");
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // 1. 세션 확인 및 방 목록 페칭
  useEffect(() => {
    async function initData() {
      try {
        // 인증 체크
        const authRes = await fetch("/api/auth/me");
        if (authRes.ok) {
          const authData = await authRes.json();
          if (authData.success && authData.user) {
            setUser(authData.user);
            // 로그인 상태이면 즉시 3D 공용 로비 광장으로 리다이렉트
            window.location.href = "/party?roomId=lobby";
            return;
          }
        }
      } catch (err) {
        console.error("Auth check failed:", err);
      }

      try {
        // 방 목록 로드
        const roomsRes = await fetch("/api/rooms/list");
        if (roomsRes.ok) {
          const roomsData = await roomsRes.json();
          if (roomsData.success && roomsData.rooms) {
            setRooms(roomsData.rooms);
          }
        }
      } catch (err) {
        console.error("Fetch rooms failed:", err);
      } finally {
        setIsLoading(false);
      }
    }
    initData();
  }, []);

  // 방 목록 수동 리프레시 헬퍼
  const refreshRooms = async () => {
    try {
      const res = await fetch("/api/rooms/list");
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.rooms) {
          setRooms(data.rooms);
        }
      }
    } catch (err) {
      console.error("Refresh rooms failed:", err);
    }
  };

  const handleLogout = async () => {
    if (!confirm("정말 로그아웃하시겠습니까?")) return;
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        setUser(null);
        alert("성공적으로 로그아웃되었습니다.");
        refreshRooms();
      }
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  // 방 개설 서브밋 핸들러
  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomTitle || !roomTheme || !roomVideoUrl) {
      setCreateError("제목, 테마, 비디오 스트림 주소는 필수입니다.");
      return;
    }

    setIsCreating(true);
    setCreateError("");

    try {
      const res = await fetch("/api/rooms/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: roomTitle,
          description: roomDesc,
          theme: roomTheme,
          videoUrl: roomVideoUrl,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.roomId) {
        alert("축제 공연방이 생성되었습니다! 입장합니다.");
        // 생성 후 바로 입장 처리
        window.location.href = `/party?roomId=${data.roomId}`;
      } else {
        setCreateError(data.error || "방 생성에 실패했습니다.");
      }
    } catch (err) {
      console.error("Room creation error:", err);
      setCreateError("네트워크 에러가 발생했습니다.");
    } finally {
      setIsCreating(false);
    }
  };

  if (isLoading) {
    return (
      <div
        style={{
          width: "100vw",
          height: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          background: "#06030c",
          color: "var(--neon-cyan)",
          fontFamily: "var(--font-sans)",
          fontSize: "14px",
          letterSpacing: "3px",
        }}
      >
        <div className="glow-cyan" style={{ fontSize: "20px", fontWeight: "bold" }}>
          WHEE MUSIC WORLD
        </div>
      </div>
    );
  }

  return (
    <main
      style={{
        width: "100vw",
        height: "100vh",
        background: "radial-gradient(circle at 30% 30%, #1e1035 0%, #06030c 70%)",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "var(--font-sans)",
      }}
    >
      {/* 힙한 배경 네온 애니메이션 블러 구체 */}
      <div
        style={{
          position: "absolute",
          width: "300px",
          height: "300px",
          borderRadius: "50%",
          background: "var(--neon-pink)",
          opacity: 0.1,
          filter: "blur(80px)",
          top: "10%",
          left: "20%",
          animation: "floatSlow 12s infinite alternate ease-in-out",
        }}
      />
      <div
        style={{
          position: "absolute",
          width: "400px",
          height: "400px",
          borderRadius: "50%",
          background: "var(--neon-cyan)",
          opacity: 0.08,
          filter: "blur(100px)",
          bottom: "15%",
          right: "15%",
          animation: "floatSlow 16s infinite alternate-reverse ease-in-out",
        }}
      />

      {/* 메인 랜딩 레이아웃 - 좌측: 대기실 보드, 우측: 라이브 룸 목록 */}
      <div
        style={{
          display: "flex",
          gap: "30px",
          width: "90%",
          maxWidth: "960px",
          zIndex: 1,
          flexDirection: window.innerWidth < 768 ? "column" : "row",
          alignItems: "stretch",
        }}
      >
        {/* 1) 좌측: 메인 환영 및 컨트롤 패널 */}
        <div
          className="glass"
          style={{
            padding: "40px 30px",
            borderRadius: "16px",
            flex: "1",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: "24px",
            boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.4)",
          }}
        >
          <div>
            <h1
              className="glow-cyan"
              style={{
                fontSize: "28px",
                fontWeight: "900",
                color: "var(--neon-cyan)",
                letterSpacing: "4px",
                textTransform: "uppercase",
                marginBottom: "12px",
              }}
            >
              WHEE MUSIC WORLD
            </h1>
            <p style={{ fontSize: "12px", color: "#aaa", lineHeight: "1.6", wordBreak: "keep-all" }}>
              방구석에서 즐기는 실시간 3D 가상 페스티벌!<br />
              나만의 아바타로 음악을 듣고 야광봉을 흔들며<br />
              사람들과 실시간으로 소통해보세요.
            </p>
          </div>

          {user ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  border: "1px solid var(--glass-border)",
                  borderRadius: "10px",
                  padding: "12px 16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    width: "12px",
                    height: "12px",
                    borderRadius: "50%",
                    backgroundColor: user.color,
                    boxShadow: `0 0 10px ${user.color}`,
                  }}
                />
                <span style={{ fontSize: "13px", fontWeight: "bold", color: "#fff" }}>
                  <span style={{ color: user.color, textShadow: `0 0 4px ${user.color}` }}>{user.nickname}</span>님 환영합니다!
                </span>
              </div>

              {/* 방 만들기 버튼 */}
              <button
                onClick={() => setShowCreateModal(true)}
                style={{
                  width: "100%",
                  padding: "13px",
                  borderRadius: "8px",
                  border: "none",
                  background: "var(--neon-pink)",
                  color: "#fff",
                  fontWeight: "bold",
                  fontSize: "13px",
                  cursor: "pointer",
                  boxShadow: "0 0 12px rgba(255, 0, 122, 0.4)",
                  transition: "transform 0.2s",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.02)")}
                onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
              >
                ➕ CREATE LIVE STAGE
              </button>

              <button
                onClick={handleLogout}
                style={{
                  width: "100%",
                  padding: "11px",
                  borderRadius: "8px",
                  border: "1px solid var(--glass-border)",
                  background: "rgba(255, 255, 255, 0.02)",
                  color: "#ff007a",
                  fontWeight: "bold",
                  fontSize: "11px",
                  cursor: "pointer",
                }}
              >
                LOGOUT
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ fontSize: "11px", color: "#666", marginBottom: "4px" }}>
                로그인하시면 전용 닉네임과 컬러의 야광봉이 지급됩니다.
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <Link href="/login" style={{ textDecoration: "none" }}>
                  <button
                    style={{
                      width: "100%",
                      padding: "12px",
                      borderRadius: "8px",
                      border: "1px solid var(--glass-border)",
                      background: "rgba(0,0,0,0.3)",
                      color: "#fff",
                      fontWeight: "bold",
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    SIGN IN
                  </button>
                </Link>
                <Link href="/signup" style={{ textDecoration: "none" }}>
                  <button
                    style={{
                      width: "100%",
                      padding: "12px",
                      borderRadius: "8px",
                      border: "none",
                      background: "var(--neon-pink)",
                      color: "#fff",
                      fontWeight: "bold",
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    SIGN UP
                  </button>
                </Link>
              </div>

              <Link href="/party?roomId=lobby&guest=true" style={{ textDecoration: "none", marginTop: "8px" }}>
                <button
                  style={{
                    width: "100%",
                    padding: "13px",
                    borderRadius: "8px",
                    border: "1px solid var(--neon-cyan)",
                    background: "rgba(0, 240, 255, 0.1)",
                    color: "var(--neon-cyan)",
                    fontWeight: "bold",
                    fontSize: "13px",
                    cursor: "pointer",
                    boxShadow: "0 0 10px rgba(0, 240, 255, 0.2)",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "var(--neon-cyan)";
                    e.currentTarget.style.color = "#06030c";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "rgba(0, 240, 255, 0.1)";
                    e.currentTarget.style.color = "var(--neon-cyan)";
                  }}
                >
                  ⚡ ENTER AS GUEST
                </button>
              </Link>
            </div>
          )}
        </div>

        {/* 2) 우측: 개설된 실시간 공연방 목록 */}
        <div
          className="glass"
          style={{
            padding: "30px 24px",
            borderRadius: "16px",
            flex: "1.2",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.4)",
            maxHeight: "440px",
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ fontSize: "14px", color: "var(--neon-cyan)", fontWeight: "bold", letterSpacing: "1px" }}>
              LIVE CONCERTS ({rooms.length})
            </h2>
            <button
              onClick={refreshRooms}
              style={{
                background: "transparent",
                border: "none",
                color: "#666",
                fontSize: "11px",
                cursor: "pointer",
                fontWeight: "bold",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--neon-cyan)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "#666")}
            >
              🔄 REFRESH
            </button>
          </div>

          <div
            style={{
              flexGrow: 1,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              paddingRight: "4px",
            }}
          >
            {rooms.length === 0 ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  height: "100%",
                  color: "#555",
                  fontSize: "12px",
                  textAlign: "center",
                  gap: "12px",
                  padding: "40px 0",
                }}
              >
                <div style={{ fontSize: "24px" }}>🎸</div>
                <div>
                  진행 중인 라이브 공연이 없습니다.<br />
                  직접 공연 무대를 만들고 음악을 틀어보세요!
                </div>
              </div>
            ) : (
              rooms.map((room) => (
                <Link
                  key={room.id}
                  href={user ? `/party?roomId=${room.id}` : `/party?roomId=${room.id}&guest=true`}
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <div
                    style={{
                      background: "rgba(0, 0, 0, 0.4)",
                      border: "1px solid var(--glass-border)",
                      borderRadius: "10px",
                      padding: "16px",
                      cursor: "pointer",
                      transition: "all 0.2s ease-in-out",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = "var(--neon-cyan)";
                      e.currentTarget.style.transform = "translateY(-2px)";
                      e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 240, 255, 0.15)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = "var(--glass-border)";
                      e.currentTarget.style.transform = "none";
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <h3 style={{ fontSize: "14px", fontWeight: "bold", color: "#fff", margin: 0 }}>
                        {room.title}
                      </h3>
                      <span
                        style={{
                          fontSize: "9px",
                          fontWeight: "bold",
                          padding: "2px 6px",
                          borderRadius: "4px",
                          background: room.theme === "Sahara" ? "rgba(255, 0, 122, 0.2)" : room.theme === "Outdoor" ? "rgba(0, 240, 255, 0.2)" : "rgba(0, 255, 102, 0.2)",
                          color: room.theme === "Sahara" ? "#ff007a" : room.theme === "Outdoor" ? "#00f0ff" : "#00ff66",
                          border: `1px solid ${room.theme === "Sahara" ? "#ff007a" : room.theme === "Outdoor" ? "#00f0ff" : "#00ff66"}`,
                        }}
                      >
                        {room.theme.toUpperCase()}
                      </span>
                    </div>
                    {room.description && (
                      <p style={{ fontSize: "11px", color: "#aaa", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {room.description}
                      </p>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "10px", color: "#666", marginTop: "4px" }}>
                      <span>🎧 Host: <b style={{ color: "#eee" }}>{room.hostName}</b></span>
                      <span>{new Date(room.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 3) 방 만들기 Glassmorphic 모달 다이얼로그 */}
      {showCreateModal && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "rgba(6, 3, 12, 0.8)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 100,
          }}
        >
          <div
            className="glass"
            style={{
              padding: "32px",
              borderRadius: "16px",
              width: "90%",
              maxWidth: "420px",
              boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.5)",
              display: "flex",
              flexDirection: "column",
              gap: "20px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: "18px", color: "var(--neon-pink)", fontWeight: "bold", letterSpacing: "1px", margin: 0 }}>
                CREATE LIVE STAGE
              </h2>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setCreateError("");
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#aaa",
                  fontSize: "18px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            {createError && (
              <div style={{ fontSize: "11px", color: "var(--neon-pink)", background: "rgba(255,0,122,0.1)", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--neon-pink)", fontWeight: "bold" }}>
                ⚠️ {createError}
              </div>
            )}

            <form onSubmit={handleCreateRoom} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <label style={{ fontSize: "11px", color: "#aaa", fontWeight: "bold" }}>STAGE TITLE</label>
                <input
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="방구석 EDM 페스티벌!"
                  maxLength={25}
                  disabled={isCreating}
                  style={{
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid var(--glass-border)",
                    background: "rgba(0, 0, 0, 0.5)",
                    color: "#fff",
                    fontSize: "12px",
                    outline: "none",
                  }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <label style={{ fontSize: "11px", color: "#aaa", fontWeight: "bold" }}>DESCRIPTION</label>
                <input
                  type="text"
                  value={roomDesc}
                  onChange={(e) => setRoomDesc(e.target.value)}
                  placeholder="다들 들어와서 춤추고 놀아봐요! (선택)"
                  maxLength={50}
                  disabled={isCreating}
                  style={{
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid var(--glass-border)",
                    background: "rgba(0, 0, 0, 0.5)",
                    color: "#fff",
                    fontSize: "12px",
                    outline: "none",
                  }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <label style={{ fontSize: "11px", color: "#aaa", fontWeight: "bold" }}>STAGE THEME</label>
                <select
                  value={roomTheme}
                  onChange={(e) => setRoomTheme(e.target.value)}
                  disabled={isCreating}
                  style={{
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid var(--glass-border)",
                    background: "#0d0a1b",
                    color: "#fff",
                    fontSize: "12px",
                    outline: "none",
                    cursor: "pointer",
                  }}
                >
                  {THEMES.map((theme) => (
                    <option key={theme.value} value={theme.value} style={{ background: "#0d0a1b", color: "#fff" }}>
                      {theme.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <label style={{ fontSize: "11px", color: "#aaa", fontWeight: "bold" }}>VIDEO STREAM URL (MP4)</label>
                <input
                  type="text"
                  value={roomVideoUrl}
                  onChange={(e) => setRoomVideoUrl(e.target.value)}
                  placeholder="예: /videos/synthwave.mp4"
                  disabled={isCreating}
                  style={{
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid var(--glass-border)",
                    background: "rgba(0, 0, 0, 0.5)",
                    color: "#fff",
                    fontSize: "12px",
                    outline: "none",
                  }}
                />
                <span style={{ fontSize: "9px", color: "#666" }}>
                  로비에서 사용 가능한 기본 비디오: <br />
                  - <b>/videos/synthwave.mp4</b> (EDM/신스웨이브)<br />
                  - <b>/videos/rock.mp4</b> (공원 록 콘서트)<br />
                  - <b>/videos/oasis.mp4</b> (오아시스 힙합)
                </span>
              </div>

              <button
                type="submit"
                disabled={isCreating}
                style={{
                  padding: "12px",
                  borderRadius: "8px",
                  border: "none",
                  background: "var(--neon-pink)",
                  color: "#fff",
                  fontWeight: "bold",
                  fontSize: "13px",
                  cursor: isCreating ? "not-allowed" : "pointer",
                  boxShadow: "0 0 10px rgba(255, 0, 122, 0.3)",
                  marginTop: "8px",
                }}
              >
                {isCreating ? "CREATING..." : "START NEW STAGE 🚀"}
              </button>
            </form>
          </div>
        </div>
      )}

      <style jsx global>{`
        @keyframes floatSlow {
          0% { transform: translate(0, 0) scale(1); }
          100% { transform: translate(40px, 30px) scale(1.1); }
        }
      `}</style>
    </main>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { io, Socket } from "socket.io-client";
import VideoController from "@/components/VideoController";

interface Player {
  id: string;
  name: string;
  color: string;
  position: { x: number; y: number; z: number };
  rotation: number;
  isMoving?: boolean;
  room: string;
  chatMessage?: string | null;
}

interface ChatLog {
  id: string;
  name: string;
  color: string;
  message: string;
  timestamp: string;
}

const ROOM_VIDEOS: Record<string, string> = {
  Sahara: "/videos/movie.mp4",
  Outdoor: "/videos/flower.mp4",
  Oasis: "/videos/movie.mp4",
};

// SSR 충돌 방지를 위한 Scene 지연 로드
const Scene = dynamic(() => import("@/components/Scene"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "#090514",
        color: "var(--neon-cyan)",
        fontFamily: "var(--font-sans)",
        fontSize: "16px",
        letterSpacing: "2px",
      }}
      className="glow-cyan"
    >
      LOADING 3D WORLD & SOCKETS...
    </div>
  ),
});

export default function Home() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [videoUrl, setVideoUrl] = useState(ROOM_VIDEOS.Sahara);

  // 멀티플레이 소켓 및 룸 상태
  const [socket, setSocket] = useState<Socket | null>(null);
  const [players, setPlayers] = useState<Record<string, Player>>({});
  const [myPlayerInfo, setMyPlayerInfo] = useState<Player | null>(null);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  
  const [currentRoom, setCurrentRoom] = useState("Lobby");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [localDanceState, setLocalDanceState] = useState<number>(0);

  // 실시간 텍스트 채팅 상태
  const [chatInput, setChatInput] = useState("");
  const [chatLogs, setChatLogs] = useState<ChatLog[]>([]);
  const bubbleTimers = useRef<Record<string, NodeJS.Timeout>>({});
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // 채팅 로그 갱신 시 자동 스크롤
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatLogs]);

  // 1. 소켓 연결 설정 및 리스너 등록
  useEffect(() => {
    const socketInstance: Socket = io("http://localhost:3001", {
      transports: ["websocket"],
      autoConnect: true,
    });

    socketInstance.on("connect", () => {
      console.log("Connected to socket server");
      setConnectionStatus("connected");
    });

    socketInstance.on("disconnect", () => {
      console.log("Disconnected from socket server");
      setConnectionStatus("disconnected");
      setPlayers({});
      setMyPlayerInfo(null);
      setCurrentRoom("Lobby");
      setChatLogs([]);
    });

    // 내 플레이어 정보 수신
    socketInstance.on("myPlayerInfo", (info: Player) => {
      setMyPlayerInfo(info);
      if (info.room) {
        setCurrentRoom(info.room);
      }
    });

    // 방 내 플레이어 리스트 수신
    socketInstance.on("currentPlayers", (currentPlayers: Record<string, Player>) => {
      setPlayers(currentPlayers);
    });

    // 새 플레이어 진입 리스너
    socketInstance.on("newPlayer", (newPlayerInfo: Player) => {
      setPlayers((prev) => ({
        ...prev,
        [newPlayerInfo.id]: newPlayerInfo,
      }));
    });

    // 플레이어 이동 동기화 리스너
    socketInstance.on("playerMoved", (movedPlayer: Player) => {
      setPlayers((prev) => ({
        ...prev,
        [movedPlayer.id]: {
          ...prev[movedPlayer.id],
          ...movedPlayer,
          // 말풍선 상태는 로컬 타이머로 제어하므로 유지
          chatMessage: prev[movedPlayer.id]?.chatMessage || null,
        },
      }));
    });

    // 플레이어가 타 룸으로 떠났을 때 리스너
    socketInstance.on("playerLeftRoom", (leftPlayerId: string) => {
      setPlayers((prev) => {
        const copy = { ...prev };
        delete copy[leftPlayerId];
        return copy;
      });
      // 혹시 해당 유저의 3초 말풍선 타이머가 작동 중이었다면 제거
      if (bubbleTimers.current[leftPlayerId]) {
        clearTimeout(bubbleTimers.current[leftPlayerId]);
        delete bubbleTimers.current[leftPlayerId];
      }
    });

    // 플레이어 접속 끊김 리스너
    socketInstance.on("playerDisconnected", (disconnectedId: string) => {
      setPlayers((prev) => {
        const copy = { ...prev };
        delete copy[disconnectedId];
        return copy;
      });
      if (bubbleTimers.current[disconnectedId]) {
        clearTimeout(bubbleTimers.current[disconnectedId]);
        delete bubbleTimers.current[disconnectedId];
      }
    });

    // 실시간 채팅 중계 수신 리스너
    socketInstance.on("playerChatted", (chatData: { id: string; name: string; color: string; message: string }) => {
      const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      
      // 1. 채팅창 로그 추가 (최대 50개 유지)
      setChatLogs((prev) => [
        ...prev,
        { ...chatData, timestamp: timeStr }
      ].slice(-50));

      // 2. 아바타 메시지 바인딩 (리액트 3D 렌더 상태에 반영)
      setPlayers((prev) => {
        if (prev[chatData.id]) {
          return {
            ...prev,
            [chatData.id]: {
              ...prev[chatData.id],
              chatMessage: chatData.message,
            }
          };
        }
        return prev;
      });

      if (socketInstance.id === chatData.id) {
        setMyPlayerInfo((prev) => prev ? { ...prev, chatMessage: chatData.message } : null);
      }

      // 3. 기존 타이머가 작동 중이었으면 해제 후 3초 재생성
      if (bubbleTimers.current[chatData.id]) {
        clearTimeout(bubbleTimers.current[chatData.id]);
      }

      bubbleTimers.current[chatData.id] = setTimeout(() => {
        // 3초 후 말풍선 텍스트 제거
        setPlayers((prev) => {
          if (prev[chatData.id]) {
            return {
              ...prev,
              [chatData.id]: {
                ...prev[chatData.id],
                chatMessage: null,
              }
            };
          }
          return prev;
        });

        if (socketInstance.id === chatData.id) {
          setMyPlayerInfo((prev) => prev ? { ...prev, chatMessage: null } : null);
        }

        delete bubbleTimers.current[chatData.id];
      }, 3000);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
      // eslint-disable-next-line react-hooks/exhaustive-deps
      Object.values(bubbleTimers.current).forEach(clearTimeout);
    };
  }, []);

  // 2. 포탈 탑승(충돌) 시의 룸 순간이동 처리
  const handlePortalTrigger = (targetRoom: string) => {
    if (!socket || isTransitioning) return;

    setIsTransitioning(true);

    setTimeout(() => {
      const spawnX = (Math.random() - 0.5) * 4;
      const spawnPos = targetRoom === "Lobby" ? { x: spawnX, y: 0, z: 2 } : { x: spawnX, y: 0, z: 5 };
      
      socket.emit("joinRoom", { newRoom: targetRoom, position: spawnPos });
      setCurrentRoom(targetRoom);
      setChatLogs([]); // 방 이동 시 이전 방 채팅 로그 초기화

      if (ROOM_VIDEOS[targetRoom]) {
        setVideoUrl(ROOM_VIDEOS[targetRoom]);
      }
      setIsPlaying(false);

      setTimeout(() => {
        setIsTransitioning(false);
      }, 300);
    }, 500);
  };

  // 재생 상태 변경 핸들러
  const handleTogglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  // 볼륨 변경 핸들러
  const handleVolumeChange = (newVolume: number) => {
    setVolume(newVolume);
  };

  // 비디오 소스 교체 핸들러
  const handleLoadUrl = (newUrl: string) => {
    setVideoUrl(newUrl);
    setIsPlaying(false);
  };

  // 채팅 메시지 전송 핸들러
  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socket || !chatInput.trim()) return;

    socket.emit("chat", chatInput.trim());
    setChatInput("");
  };

  return (
    <main style={{ width: "100vw", height: "100vh", position: "relative", overflow: "hidden" }}>
      {/* 1. 백그라운드 3D 메타버스 씬 */}
      <Scene
        videoUrl={videoUrl}
        volume={volume}
        isPlaying={isPlaying}
        socket={socket}
        players={players}
        myPlayerInfo={myPlayerInfo}
        currentRoom={currentRoom}
        onPortalTrigger={handlePortalTrigger}
        localDanceState={localDanceState}
        setLocalDanceState={setLocalDanceState}
      />

      {/* 2. 힙한 타이틀 및 네트워크 모니터 */}
      <div
        style={{
          position: "absolute",
          top: "24px",
          left: "24px",
          pointerEvents: "none",
          display: "flex",
          flexDirection: "column",
          gap: "6px",
        }}
      >
        <h1
          className="glow-cyan"
          style={{
            fontSize: "24px",
            fontWeight: "800",
            color: "var(--neon-cyan)",
            letterSpacing: "3px",
            textTransform: "uppercase",
          }}
        >
          WHEE MUSIC WORLD
        </h1>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              backgroundColor: connectionStatus === "connected" ? "var(--neon-cyan)" : "var(--neon-pink)",
              boxShadow: connectionStatus === "connected" ? "0 0 8px var(--neon-cyan)" : "0 0 8px var(--neon-pink)",
            }}
          />
          <span
            style={{
              fontSize: "11px",
              fontWeight: "bold",
              color: connectionStatus === "connected" ? "var(--neon-cyan)" : "var(--neon-pink)",
              letterSpacing: "1px",
              textTransform: "uppercase",
            }}
          >
            {connectionStatus === "connected"
              ? `ROOM: ${currentRoom.toUpperCase()} | ${Object.keys(players).length} ONLINE`
              : "SERVER DISCONNECTED"}
          </span>
        </div>
      </div>

      {/* 3. 조작 가이드 안내 패널 */}
      <div
        className="glass"
        style={{
          position: "absolute",
          top: "24px",
          right: "24px",
          padding: "12px 16px",
          fontSize: "12px",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          pointerEvents: "auto",
        }}
      >
        <div style={{ color: "var(--neon-pink)", fontWeight: "bold", letterSpacing: "1px" }}>CONTROLS</div>
        <div style={{ opacity: 0.8, display: "flex", flexDirection: "column", gap: "4px" }}>
          <div>⌨️ <b>W,A,S,D / ↑,↓,←,→</b> : Move</div>
          <div>⌨️ <b>Spacebar</b> : Jump Particle</div>
          <div>⌨️ <b>1, 2, 3</b> : Dance React</div>
          <div>⌨️ <b>0</b> : Stop Dance</div>
          <div>🖱️ <b>Drag</b> : Orbit Camera</div>
        </div>
      </div>

      {/* 4. 실시간 텍스트 채팅창 오버레이 UI (좌측 하단 배치) */}
      {connectionStatus === "connected" && (
        <div
          className="glass"
          style={{
            position: "absolute",
            bottom: "24px",
            left: "24px",
            width: "300px",
            height: "220px",
            padding: "12px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            zIndex: 10,
          }}
        >
          {/* 채팅 로그 메시지 목록 영역 */}
          <div
            style={{
              flexGrow: 1,
              overflowY: "auto",
              paddingRight: "4px",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              fontSize: "12px",
            }}
          >
            {chatLogs.map((log, index) => (
              <div key={index} style={{ wordBreak: "break-word", lineHeight: "1.4" }}>
                <span style={{ color: log.color, fontWeight: "bold", textShadow: `0 0 3px ${log.color}` }}>
                  {log.name}
                </span>
                <span style={{ fontSize: "9px", opacity: 0.4, marginLeft: "4px" }}>{log.timestamp}</span>
                <div style={{ color: "#eee", marginTop: "1px", paddingLeft: "2px" }}>{log.message}</div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* 채팅 입력 폼 */}
          <form onSubmit={handleSendChat} style={{ display: "flex", gap: "6px" }}>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="메시지를 입력하세요 (Enter)"
              maxLength={60}
              style={{
                flexGrow: 1,
                padding: "8px 12px",
                borderRadius: "6px",
                border: "1px solid var(--glass-border)",
                background: "rgba(0, 0, 0, 0.4)",
                color: "#fff",
                fontSize: "12px",
                outline: "none",
                transition: "border-color 0.3s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--neon-cyan)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--glass-border)")}
            />
            <button
              type="submit"
              style={{
                padding: "8px 14px",
                borderRadius: "6px",
                border: "none",
                background: "var(--neon-cyan)",
                color: "#06030c",
                fontWeight: "bold",
                fontSize: "12px",
                cursor: "pointer",
                boxShadow: "0 0 8px rgba(0, 240, 255, 0.3)",
              }}
            >
              SEND
            </button>
          </form>
        </div>
      )}

      {/* 5. 로비 스폰 시의 중앙 안내판 오버레이 */}
      {currentRoom === "Lobby" && (
        <div
          className="glass"
          style={{
            position: "absolute",
            bottom: "24px",
            left: "50%",
            transform: "translateX(-10%)", // 채팅창을 고려해 하단 중앙 살짝 오른쪽 배치
            width: "90%",
            maxWidth: "380px",
            padding: "20px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            zIndex: 9,
          }}
        >
          <h2 style={{ fontSize: "14px", color: "var(--neon-cyan)", fontWeight: "bold", letterSpacing: "1.5px" }}>
            FESTIVAL LOBBY PARK
          </h2>
          <p style={{ fontSize: "11px", opacity: 0.8, lineHeight: "1.5" }}>
            포탈 차원문 안으로 들어서서 원하는 무대로 워프하세요!<br />
            맑은 낮의 잔디밭 공원과 화려한 네온 밤하늘 무대가 공존합니다.<br />
            같은 방에 모인 친구들과 실시간 대화도 나눠 보세요.
          </p>
        </div>
      )}

      {/* 6. 무대 룸 접속 시의 오버레이 컨트롤러 UI */}
      {currentRoom !== "Lobby" && (
        <VideoController
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          volume={volume}
          onChangeVolume={handleVolumeChange}
          currentUrl={videoUrl}
          onLoadUrl={handleLoadUrl}
        />
      )}

      {/* 7. 포탈 워핑 시의 페이드인/아웃 힙한 트랜지션 스크린 */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          backgroundColor: "#06030c",
          opacity: isTransitioning ? 1 : 0,
          pointerEvents: "none",
          transition: "opacity 0.4s ease-in-out",
          zIndex: 9999,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          color: "var(--neon-pink)",
          fontSize: "18px",
          fontWeight: "bold",
          letterSpacing: "4px",
          textShadow: "0 0 10px var(--neon-pink), 0 0 20px rgba(255, 0, 122, 0.3)",
        }}
      >
        WARPING STAGE...
      </div>

      {/* 8. 힙한 Glassmorphic 리액션 버튼 패널 (우측 하단 배치) */}
      {connectionStatus === "connected" && (
        <div
          className="glass"
          style={{
            position: "absolute",
            bottom: "24px",
            right: "24px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            zIndex: 10,
            width: "240px",
          }}
        >
          <div style={{ color: "var(--neon-cyan)", fontWeight: "bold", fontSize: "12px", letterSpacing: "1px" }}>
            REACTIONS & DANCE
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <button
              onClick={() => setLocalDanceState(1)}
              style={{
                padding: "10px",
                borderRadius: "8px",
                border: localDanceState === 1 ? "1.5px solid #ff007a" : "1px solid var(--glass-border)",
                background: localDanceState === 1 ? "rgba(255, 0, 122, 0.25)" : "rgba(0, 0, 0, 0.4)",
                color: localDanceState === 1 ? "#ff007a" : "#fff",
                fontWeight: "bold",
                fontSize: "11px",
                cursor: "pointer",
                boxShadow: localDanceState === 1 ? "0 0 10px rgba(255, 0, 122, 0.4)" : "none",
                textShadow: localDanceState === 1 ? "0 0 5px #ff007a" : "none",
                transition: "all 0.2s ease-in-out",
              }}
            >
              🕺 EDM (1)
            </button>
            <button
              onClick={() => setLocalDanceState(2)}
              style={{
                padding: "10px",
                borderRadius: "8px",
                border: localDanceState === 2 ? "1.5px solid #00f0ff" : "1px solid var(--glass-border)",
                background: localDanceState === 2 ? "rgba(0, 240, 255, 0.25)" : "rgba(0, 0, 0, 0.4)",
                color: localDanceState === 2 ? "#00f0ff" : "#fff",
                fontWeight: "bold",
                fontSize: "11px",
                cursor: "pointer",
                boxShadow: localDanceState === 2 ? "0 0 10px rgba(0, 240, 255, 0.4)" : "none",
                textShadow: localDanceState === 2 ? "0 0 5px #00f0ff" : "none",
                transition: "all 0.2s ease-in-out",
              }}
            >
              💃 TWIST (2)
            </button>
            <button
              onClick={() => setLocalDanceState(3)}
              style={{
                padding: "10px",
                borderRadius: "8px",
                border: localDanceState === 3 ? "1.5px solid #bd00ff" : "1px solid var(--glass-border)",
                background: localDanceState === 3 ? "rgba(189, 0, 255, 0.25)" : "rgba(0, 0, 0, 0.4)",
                color: localDanceState === 3 ? "#bd00ff" : "#fff",
                fontWeight: "bold",
                fontSize: "11px",
                cursor: "pointer",
                boxShadow: localDanceState === 3 ? "0 0 10px rgba(189, 0, 255, 0.4)" : "none",
                textShadow: localDanceState === 3 ? "0 0 5px #bd00ff" : "none",
                transition: "all 0.2s ease-in-out",
              }}
            >
              ✨ WAVE (3)
            </button>
            <button
              onClick={() => setLocalDanceState(0)}
              style={{
                padding: "10px",
                borderRadius: "8px",
                border: localDanceState === 0 ? "1px solid rgba(255,255,255,0.4)" : "1px solid var(--glass-border)",
                background: "rgba(0, 0, 0, 0.5)",
                color: localDanceState === 0 ? "#fff" : "#aaa",
                fontWeight: "bold",
                fontSize: "11px",
                cursor: "pointer",
                transition: "all 0.2s ease-in-out",
              }}
            >
              🛑 STOP (0)
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

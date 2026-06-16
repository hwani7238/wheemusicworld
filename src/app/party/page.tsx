"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { io, Socket } from "socket.io-client";
import VideoController from "@/components/VideoController";
import type { Room as LKRoom } from "livekit-client";

interface Player {
  id: string;
  name: string;
  color: string;
  position: { x: number; y: number; z: number };
  rotation: number;
  isMoving?: boolean;
  room: string;
  chatMessage?: string | null;
  danceState?: number;
}

interface Room {
  id: string;
  title: string;
  description: string;
  theme: string;
  videoUrl: string;
  hostId: string;
  hostName: string;
  status: string;
  createdAt: string;
}

interface ChatLog {
  id: string;
  name: string;
  color: string;
  message: string;
  timestamp: string;
}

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

export default function PartyPage() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [videoUrl, setVideoUrl] = useState("");

  // LiveKit 실시간 영상 스트림 및 송출 상태
  const [liveVideoElement, setLiveVideoElement] = useState<HTMLVideoElement | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isScreenShareActive, setIsScreenShareActive] = useState(false);
  const livekitRoomRef = useRef<LKRoom | null>(null);
  const [livekitError, setLivekitError] = useState<string | null>(null);

  // 실시간 화면/소리 녹화 상태
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 친구 시스템 관련 상태
  const [friends, setFriends] = useState<any[]>([]);
  const [showFriendsPanel, setShowFriendsPanel] = useState(false);
  const [friendRequestModal, setFriendRequestModal] = useState<{ requesterUserId: string; requesterName: string } | null>(null);

  // 로비 내 실시간 라이브 룸 리스트 및 개설 모달용 상태
  const [rooms, setRooms] = useState<any[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomTitle, setRoomTitle] = useState("");
  const [roomDesc, setRoomDesc] = useState("");
  const [roomTheme, setRoomTheme] = useState("Sahara");
  const [roomVideoUrl, setRoomVideoUrl] = useState("");
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // 멀티플레이 소켓 및 룸 상태
  const [socket, setSocket] = useState<Socket | null>(null);
  const [players, setPlayers] = useState<Record<string, Player>>({});
  const [myPlayerInfo, setMyPlayerInfo] = useState<Player | null>(null);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  
  const [currentRoom, setCurrentRoom] = useState("Lobby");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [localDanceState, setLocalDanceState] = useState<number>(0);

  // 실시간 인증 상태 및 회원 프로필, 방 정보
  const [userProfile, setUserProfile] = useState<{ id: string; nickname: string; color: string } | null>(null);
  const [roomInfo, setRoomInfo] = useState<Room | null>(null);
  const [showEnded, setShowEnded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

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

  // 1. 유저 인증 상태 확인 & 동적 방 정보 페칭 & Auth Guard
  useEffect(() => {
    async function initConcert() {
      // 1) 룸 ID 쿼리 검사
      const params = new URLSearchParams(window.location.search);
      const roomId = params.get("roomId");

      if (!roomId) {
        alert("지정된 공연방 ID가 없습니다. 메인 대기실로 이동합니다.");
        window.location.href = "/";
        return;
      }

      let profileData = null;

      // 2) 내 인증 세션 조회
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.user) {
            profileData = {
              id: data.user.id,
              nickname: data.user.nickname,
              color: data.user.color,
            };
          }
        }
      } catch (error) {
        console.error("Auth me check failed:", error);
      }

      // 비회원이면 게스트 체크
      const isGuest = params.get("guest") === "true";
      if (!profileData) {
        if (isGuest) {
          const tempId = Math.random().toString(36).substring(2, 6).toUpperCase();
          const NEON_COLORS = ["#ff007a", "#00f0ff", "#bd00ff", "#00ff66", "#ff9900"];
          const randomColor = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];

          profileData = {
            id: `guest_${tempId}`,
            nickname: `GUEST_${tempId}`,
            color: randomColor,
          };
        } else {
          alert("로그인 정보가 없거나 세션이 만료되었습니다. 메인 대기실로 이동합니다.");
          window.location.href = "/";
          return;
        }
      }

      setUserProfile(profileData);

      // 3) 개설된 방 상세 정보 조회
      try {
        const res = await fetch(`/api/rooms/list?roomId=${roomId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.room) {
            setRoomInfo(data.room);
            setVideoUrl(data.room.videoUrl);
            setCurrentRoom(data.room.theme);
            
            // 이미 종료된 공연방인 경우
            if (data.room.status === "ended") {
              setShowEnded(true);
            }
            setIsLoading(false);
          } else {
            alert("공연방 정보를 찾을 수 없습니다.");
            window.location.href = "/";
          }
        } else {
          alert("존재하지 않거나 폭파된 공연방입니다.");
          window.location.href = "/";
        }
      } catch (error) {
        console.error("Fetch room details failed:", error);
        alert("서버 연결에 실패하여 메인 대기실로 퇴장합니다.");
        window.location.href = "/";
      }
    }

    initConcert();
  }, []);

  // 2. 소켓 연결 및 리스너 등록 (회원 정보와 룸 정보가 완전히 로딩된 후 연동)
  useEffect(() => {
    if (isLoading || !userProfile || !roomInfo) return;

    const socketInstance: Socket = io("http://localhost:3001", {
      transports: ["websocket"],
      autoConnect: true,
      query: {
        nickname: userProfile.nickname,
        color: userProfile.color,
        roomId: roomInfo.id, // 소켓 핸드셰이크에 룸 ID 주입
        userId: userProfile.id, // 유저 고유 ID 추가 전달
      },
    });

    socketInstance.on("connect", () => {
      console.log(`Connected to room: ${roomInfo.id}`);
      setConnectionStatus("connected");
      // 친구 목록 실시간 상태 요청
      socketInstance.emit("getFriendsStatus");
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
          chatMessage: prev[movedPlayer.id]?.chatMessage || null,
        },
      }));
    });

    // 플레이어가 퇴장했을 때 리스너
    socketInstance.on("playerLeftRoom", (leftPlayerId: string) => {
      setPlayers((prev) => {
        const copy = { ...prev };
        delete copy[leftPlayerId];
        return copy;
      });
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
      
      setChatLogs((prev) => [
        ...prev,
        { ...chatData, timestamp: timeStr }
      ].slice(-50));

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

      if (bubbleTimers.current[chatData.id]) {
        clearTimeout(bubbleTimers.current[chatData.id]);
      }

      bubbleTimers.current[chatData.id] = setTimeout(() => {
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

    // 방장의 공연 종료 방송 수신 (비디오 정지 및 오프 스크린 마스킹)
    socketInstance.on("showEnded", () => {
      setShowEnded(true);
      setIsPlaying(false);
    });

    // 친구 목록 및 실시간 상태 수신
    socketInstance.on("friendsStatus", (statusList: any[]) => {
      setFriends(statusList);
    });

    // 친구의 실시간 접속/룸 상태 변경 브로드캐스트 수신
    socketInstance.on("friendStatusChanged", (data: { userId: string; online: boolean; room: string; roomTitle: string; nickname?: string }) => {
      setFriends((prev) =>
        prev.map((f) => (f.userId === data.userId ? { ...f, ...data } : f))
      );
    });

    // 실시간 친구 추가 요청 수신
    socketInstance.on("friendRequestReceived", (data: { requesterUserId: string; requesterName: string }) => {
      setFriendRequestModal(data);
    });

    // 친구 요청 승인 알림 수신
    socketInstance.on("friendRequestAccepted", ({ friendUserId }: { friendUserId: string }) => {
      socketInstance.emit("getFriendsStatus");
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
      // eslint-disable-next-line react-hooks/exhaustive-deps
      Object.values(bubbleTimers.current).forEach(clearTimeout);
    };
  }, [isLoading, userProfile, roomInfo]);

  // LiveKit 실시간 WebRTC 스트림 구독 및 연결
  useEffect(() => {
    const rInfo = roomInfo;
    const uProfile = userProfile;
    if (isLoading || !uProfile || !rInfo) return;

    if (process.env.NEXT_PUBLIC_DISABLE_LIVEKIT === "true") {
      console.log("LiveKit connection skipped: NEXT_PUBLIC_DISABLE_LIVEKIT is enabled.");
      setLivekitError("DISABLED");
      return;
    }

    let activeRoom: any = null;

    async function connectLiveKit(roomId: string, nickname: string) {
      try {
        const tokenRes = await fetch(
          `/api/livekit/token?room=${roomId}&username=${nickname}`
        );
        if (!tokenRes.ok) {
          throw new Error("LiveKit 토큰 발급에 실패했습니다.");
        }
        const tokenData = await tokenRes.json();
        if (!tokenData.success || !tokenData.token) {
          throw new Error(tokenData.error || "Token generation failed");
        }

        const { Room: LKRoom, RoomEvent, Track } = await import("livekit-client");
        
        const room = new LKRoom({
          adaptiveStream: true,
          dynacast: true,
        });
        
        livekitRoomRef.current = room;
        activeRoom = room;

        room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
          if (track.kind === Track.Kind.Video) {
            const el = track.attach() as HTMLVideoElement;
            setLiveVideoElement(el);
          }
          if (track.kind === Track.Kind.Audio) {
            track.attach();
          }
        });

        room.on(RoomEvent.TrackUnsubscribed, (track, publication, participant) => {
          if (track.kind === Track.Kind.Video) {
            track.detach();
            setLiveVideoElement(null);
          }
          if (track.kind === Track.Kind.Audio) {
            track.detach();
          }
        });

        room.on(RoomEvent.TrackUnpublished, (publication, participant) => {
          if (publication.kind === Track.Kind.Video) {
            setLiveVideoElement(null);
          }
        });

        const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL || "ws://localhost:7880";
        console.log("Connecting to LiveKit at:", livekitUrl);

        await room.connect(livekitUrl, tokenData.token);
        console.log("Connected to LiveKit Room:", room.name);
        setLivekitError(null);

        // 이미 퍼블리시 중인 다른 참가자의 비디오 트랙 수집
        room.remoteParticipants.forEach((participant) => {
          participant.videoTrackPublications.forEach((pub) => {
            if (pub.track && pub.isSubscribed) {
              const el = pub.track.attach() as HTMLVideoElement;
              setLiveVideoElement(el);
            }
          });
        });

      } catch (err) {
        console.error("LiveKit connection error:", err);
        setLivekitError((err as Error).message || "시그널 서버 연결 실패");
        livekitRoomRef.current = null;
      }
    }

    connectLiveKit(rInfo.id, uProfile.nickname);

    return () => {
      if (activeRoom) {
        activeRoom.disconnect();
        livekitRoomRef.current = null;
      }
      setLiveVideoElement(null);
    };
  }, [isLoading, userProfile, roomInfo]);

  // 웹캠 & 마이크 송출 토글 핸들러
  const toggleCamera = async () => {
    const room = livekitRoomRef.current;
    if (livekitError === "DISABLED") {
      alert("현재 LiveKit 기능이 비활성화되어 있어 실시간 웹캠 송출을 시작할 수 없습니다.\n캠 송출을 사용하려면 .env.local 파일에서 NEXT_PUBLIC_DISABLE_LIVEKIT=true 설정을 제거해 주세요.");
      return;
    }
    if (!room || livekitError || room.state !== "connected") {
      alert("LiveKit 클라우드가 오프라인이므로 실시간 웹캠 송출을 시작할 수 없습니다.\n로컬 LiveKit 서버 기동 여부 혹은 .env.local 설정을 점검해 주세요.");
      return;
    }

    try {
      if (isCameraActive) {
        await room.localParticipant.setCameraEnabled(false);
        await room.localParticipant.setMicrophoneEnabled(false);
        setIsCameraActive(false);
        if (!isScreenShareActive) {
          setLiveVideoElement(null);
        }
      } else {
        if (isScreenShareActive) {
          await room.localParticipant.setScreenShareEnabled(false);
          setIsScreenShareActive(false);
        }
        
        // 로컬 비디오 재생을 정지해 WebRTC 스트림이 3D 전광판에 나오도록 유도
        setIsPlaying(false);

        const publication = await room.localParticipant.setCameraEnabled(true);
        await room.localParticipant.setMicrophoneEnabled(true);
        setIsCameraActive(true);

        if (publication && publication.track) {
          const el = publication.track.attach() as HTMLVideoElement;
          setLiveVideoElement(el);
        }
      }
    } catch (err) {
      console.error("웹캠 송출 토글 오류:", err);
      alert("웹캠/마이크에 접근할 수 없습니다: " + (err as Error).message);
    }
  };

  // 화면 공유 송출 토글 핸들러
  const toggleScreenShare = async () => {
    const room = livekitRoomRef.current;
    if (livekitError === "DISABLED") {
      alert("현재 LiveKit 기능이 비활성화되어 있어 실시간 화면 공유 송출을 시작할 수 없습니다.\n화면 공유를 사용하려면 .env.local 파일에서 NEXT_PUBLIC_DISABLE_LIVEKIT=true 설정을 제거해 주세요.");
      return;
    }
    if (!room || livekitError || room.state !== "connected") {
      alert("LiveKit 클라우드가 오프라인이므로 실시간 화면 공유 송출을 시작할 수 없습니다.\n로컬 LiveKit 서버 기동 여부 혹은 .env.local 설정을 점검해 주세요.");
      return;
    }

    try {
      if (isScreenShareActive) {
        await room.localParticipant.setScreenShareEnabled(false);
        setIsScreenShareActive(false);
        if (!isCameraActive) {
          setLiveVideoElement(null);
        }
      } else {
        if (isCameraActive) {
          await room.localParticipant.setCameraEnabled(false);
          await room.localParticipant.setMicrophoneEnabled(false);
          setIsCameraActive(false);
        }

        // 로컬 비디오 재생을 정지해 WebRTC 스트림이 3D 전광판에 나오도록 유도
        setIsPlaying(false);

        const publication = await room.localParticipant.setScreenShareEnabled(true);
        setIsScreenShareActive(true);

        if (publication && publication.track) {
          const el = publication.track.attach() as HTMLVideoElement;
          setLiveVideoElement(el);
        }
      }
    } catch (err) {
      console.error("화면 공유 송출 토글 오류:", err);
      alert("화면 공유를 시작할 수 없습니다: " + (err as Error).message);
    }
  };

  // 실시간 공연 화면 & 사운드 녹화 기능 연동
  const startRecording = async () => {
    try {
      const canvas = document.querySelector("canvas");
      if (!canvas) {
        alert("3D 메타버스 화면을 찾을 수 없습니다.");
        return;
      }

      const canvasStream = (canvas as any).captureStream ? (canvas as any).captureStream(30) : null;
      if (!canvasStream) {
        alert("이 브라우저에서는 Canvas 스트림 캡처를 지원하지 않습니다.");
        return;
      }

      const videoTrack = canvasStream.getVideoTracks()[0];
      if (!videoTrack) {
        alert("비디오 트랙을 캡처하지 못했습니다.");
        return;
      }

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioContextClass();
      audioContextRef.current = audioCtx;
      const dest = audioCtx.createMediaStreamDestination();

      let hasAudioSources = false;

      if (livekitRoomRef.current && !livekitError && livekitRoomRef.current.state === "connected") {
        const room = livekitRoomRef.current;
        
        // 1. 원격 참가자 오디오 트랙들을 믹싱에 연동
        room.remoteParticipants.forEach((participant) => {
          participant.audioTrackPublications.forEach((pub) => {
            if (pub.track && pub.track.mediaStream) {
              try {
                const source = audioCtx.createMediaStreamSource(pub.track.mediaStream);
                source.connect(dest);
                hasAudioSources = true;
              } catch (err) {
                console.warn("원격 오디오 트랙 믹싱 실패:", err);
              }
            }
          });
        });

        // 2. 로컬 참가자 오디오 트랙 연동 (방장의 마이크 등)
        room.localParticipant.audioTrackPublications.forEach((pub) => {
          if (pub.track && pub.track.mediaStream) {
            try {
              const source = audioCtx.createMediaStreamSource(pub.track.mediaStream);
              source.connect(dest);
              hasAudioSources = true;
            } catch (err) {
              console.warn("로컬 오디오 트랙 믹싱 실패:", err);
            }
          }
        });
      }

      // 비디오 트랙과 믹싱된 오디오 스트림 결합
      const combinedStream = new MediaStream();
      combinedStream.addTrack(videoTrack);

      if (hasAudioSources) {
        const audioTracks = dest.stream.getAudioTracks();
        if (audioTracks.length > 0) {
          combinedStream.addTrack(audioTracks[0]);
        }
      }

      // 미디어 레코더 설정
      let options = { mimeType: "video/webm;codecs=vp9,opus" };
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = { mimeType: "video/webm;codecs=vp8,opus" };
      }
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = { mimeType: "video/webm" };
      }
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = { mimeType: "" };
      }

      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(combinedStream, options);
      mediaRecorderRef.current = recorder;
      recordStreamRef.current = combinedStream;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: chunks[0]?.type || "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = url;
        a.download = `Room_Concert_REC_${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
        }, 100);

        if (audioCtx.state !== "closed") {
          audioCtx.close();
        }
      };

      recorder.start(1000);
      setIsRecording(true);
      setRecordingTime(0);

      recordingTimerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

    } catch (error) {
      console.error("녹화 시작 실패:", error);
      alert("녹화 시작 중 에러가 발생했습니다: " + (error as Error).message);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setIsRecording(false);
  };

  const formatTime = (seconds: number) => {
    const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
    const ss = String(seconds % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  };

  // 녹화 중 이탈 방지를 위한 클린업 효과
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close();
      }
    };
  }, []);

  const handlePortalTrigger = (targetRoom: string) => {
    if (targetRoom === "Lobby") {
      if (confirm("공연장에서 퇴장하여 로비 광장으로 복귀하시겠습니까?")) {
        if (socket) {
          socket.emit("joinRoom", { newRoom: "lobby", position: { x: 0, y: 0, z: 5 } });
        }
        window.location.href = "/party?roomId=lobby";
      }
      return;
    }

    if (!socket || isTransitioning) return;
    setIsTransitioning(true);

    setTimeout(() => {
      const spawnX = (Math.random() - 0.5) * 4;
      const spawnPos = { x: spawnX, y: 0, z: 5 };
      
      socket.emit("joinRoom", { newRoom: targetRoom, position: spawnPos });
      setCurrentRoom(targetRoom);
      setChatLogs([]);

      setTimeout(() => {
        setIsTransitioning(false);
      }, 300);
    }, 500);
  };

  // 실시간 라이브 룸 목록 패칭 (로비 내 노출용)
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
      console.error("Refresh rooms failed in party:", err);
    }
  };

  // 로비 룸 진입 시 라이브 공연 목록 실시간 갱신 루프 (5초 주기)
  useEffect(() => {
    if (isLoading || !roomInfo) return;
    
    if (roomInfo.id === "lobby" || currentRoom === "Lobby") {
      refreshRooms();
      const interval = setInterval(refreshRooms, 5000);
      return () => clearInterval(interval);
    }
  }, [isLoading, currentRoom, roomInfo]);

  // 아바타 클릭 시 친구 신청 소켓 전송 핸들러
  const handleOnClickAvatar = (targetUserId: string, name: string) => {
    if (!userProfile) return;
    if (userProfile.id.startsWith("guest_")) {
      alert("게스트 유저는 친구 추가 기능을 사용할 수 없습니다. 가입 후 로그인해 주세요!");
      return;
    }
    if (targetUserId.startsWith("guest_")) {
      alert("게스트 유저는 친구로 등록할 수 없습니다.");
      return;
    }
    if (targetUserId === userProfile.id) {
      alert("자기 자신은 친구로 추가할 수 없습니다.");
      return;
    }
    
    const isFriend = friends.some((f) => f.userId === targetUserId);
    if (isFriend) {
      alert("이미 등록된 친구입니다.");
      return;
    }

    if (confirm(`'${name}'님에게 친구 추가 신청을 보내시겠습니까?`)) {
      if (socket) {
        socket.emit("sendFriendRequest", { targetUserId });
        alert("친구 신청을 보냈습니다.");
      }
    }
  };

  // 친구 신청 수락
  const handleAcceptFriend = (requesterUserId: string) => {
    if (socket) {
      socket.emit("acceptFriendRequest", { requesterUserId });
      setFriendRequestModal(null);
    }
  };

  // 콘서트 방송 무대 개설 핸들러 (로비 내에서 개설)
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
        alert("축제 공연방이 성공적으로 생성되었습니다! 입장합니다.");
        setShowCreateModal(false);
        if (socket) {
          socket.emit("joinRoom", { newRoom: data.roomId, position: { x: 0, y: 0, z: 5 } });
        }
        window.location.href = `/party?roomId=${data.roomId}`;
      } else {
        setCreateError(data.error || "방 생성에 실패했습니다.");
      }
    } catch (err) {
      console.error("Room creation error in party:", err);
      setCreateError("네트워크 에러가 발생했습니다.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleTogglePlay = () => {
    if (showEnded) return;
    setIsPlaying(!isPlaying);
  };

  const handleVolumeChange = (newVolume: number) => {
    setVolume(newVolume);
  };

  const handleLoadUrl = (newUrl: string) => {
    if (showEnded) return;
    setVideoUrl(newUrl);
    setIsPlaying(false);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socket || !chatInput.trim()) return;

    socket.emit("chat", chatInput.trim());
    setChatInput("");
  };

  // 방장 전용: 공연을 강제로 종료하는 핸들러
  const handleEndShow = async () => {
    if (!roomInfo || showEnded) return;
    if (
      !confirm(
        "정말 이 라이브 공연을 종료하시겠습니까?\n종료 후에는 비디오가 꺼지고 신규 가입 관람객의 유입이 차단되나, 이미 방에 있는 유저들은 남아 애프터 파티를 즐길 수 있습니다."
      )
    )
      return;

    try {
      const res = await fetch("/api/rooms/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: roomInfo.id }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        // 소켓을 통해 방 전체에 공연 종료 방송 전파
        if (socket) {
          socket.emit("endShow", { roomId: roomInfo.id });
        }
        setShowEnded(true);
        setIsPlaying(false);
        alert("공연이 정상적으로 종료되었습니다. 애프터 파티가 시작됩니다.");
      } else {
        alert(data.error || "공연 종료 처리에 실패했습니다.");
      }
    } catch (err) {
      console.error("End show request failed:", err);
      alert("네트워크 통신 중 에러가 발생했습니다.");
    }
  };

  // 3. 로딩 상태 스크린
  if (isLoading || !userProfile || !roomInfo) {
    return (
      <div
        style={{
          width: "100vw",
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          background: "#090514",
          color: "var(--neon-cyan)",
          fontFamily: "var(--font-sans)",
          fontSize: "14px",
          letterSpacing: "3px",
          gap: "12px",
        }}
      >
        <div className="glow-cyan" style={{ fontSize: "20px", fontWeight: "bold" }}>
          CONNECTING PARTY...
        </div>
        <div style={{ opacity: 0.6, fontSize: "11px" }}>FETCHING DYNAMIC STAGE CONFIG</div>
      </div>
    );
  }

  const isHost = userProfile.id === roomInfo.hostId;

  return (
    <main style={{ width: "100vw", height: "100vh", position: "relative", overflow: "hidden" }}>
      {/* LiveKit 연결 실패 경고 배너 */}
      {livekitError && livekitError !== "DISABLED" && (
        <div
          className="glass"
          style={{
            position: "absolute",
            top: "24px",
            left: "50%",
            transform: "translateX(-50%)",
            padding: "12px 20px",
            borderRadius: "8px",
            border: "1.5px solid var(--neon-pink)",
            background: "rgba(20, 5, 12, 0.9)",
            color: "#fff",
            fontSize: "12px",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            gap: "12px",
            boxShadow: "0 0 20px rgba(255, 0, 122, 0.4)",
            pointerEvents: "auto",
            maxWidth: "600px",
          }}
        >
          <span style={{ fontSize: "16px", textShadow: "0 0 8px var(--neon-pink)", color: "var(--neon-pink)" }}>⚠️</span>
          <div style={{ flex: 1, lineHeight: "1.4" }}>
            <strong style={{ color: "var(--neon-pink)" }}>LiveKit Offline:</strong> {livekitError}
            <br />
            실시간 캠/화면 공유 스트리밍이 비활성화되었습니다. (3D 멀티플레이어 채팅/댄스/친구 기능 및 로컬 음악 비디오는 정상 작동합니다.)
            <br />
            <span style={{ fontSize: "10px", opacity: 0.7 }}>
              로컬 LiveKit 서버가 켜져 있는지 확인하고 <code>.env.local</code> 설정을 점검해 주세요.
            </span>
          </div>
          <button
            onClick={() => setLivekitError(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "#aaa",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "14px",
              padding: "4px",
              transition: "color 0.2s",
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = "#fff"}
            onMouseLeave={(e) => e.currentTarget.style.color = "#aaa"}
          >
            ✕
          </button>
        </div>
      )}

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
        showEnded={showEnded}
        liveVideoElement={liveVideoElement}
        onClickAvatar={handleOnClickAvatar}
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
          {roomInfo.title}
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
              ? `THEME: ${roomInfo.theme.toUpperCase()} | ${Object.keys(players).length} ONLINE`
              : "SERVER DISCONNECTED"}
          </span>

          {/* LiveKit 연결 상태 표시 */}
          <div
            style={{
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              backgroundColor: livekitError === "DISABLED"
                ? "rgba(128, 128, 128, 0.8)"
                : livekitError
                  ? "var(--neon-pink)"
                  : "var(--neon-cyan)",
              boxShadow: livekitError === "DISABLED"
                ? "0 0 6px rgba(128, 128, 128, 0.5)"
                : livekitError
                  ? "0 0 6px var(--neon-pink)"
                  : "0 0 6px var(--neon-cyan)",
              marginLeft: "12px",
            }}
          />
          <span
            style={{
              fontSize: "11px",
              fontWeight: "bold",
              color: livekitError === "DISABLED"
                ? "#888"
                : livekitError
                  ? "var(--neon-pink)"
                  : "var(--neon-cyan)",
              letterSpacing: "1px",
              textTransform: "uppercase",
              opacity: 0.8,
            }}
          >
            {livekitError === "DISABLED"
              ? "LIVEKIT: DISABLED"
              : livekitError
                ? "LIVEKIT: OFFLINE"
                : "LIVEKIT: CONNECTED"}
          </span>

          {/* 호스트 전용 공연 종료 버튼 또는 일반 퇴장 버튼 */}
          {isHost && !showEnded ? (
            <button
              onClick={handleEndShow}
              style={{
                padding: "5px 12px",
                borderRadius: "4px",
                border: "1px solid var(--neon-pink)",
                background: "rgba(255, 0, 122, 0.25)",
                color: "#fff",
                fontSize: "9px",
                fontWeight: "bold",
                cursor: "pointer",
                marginLeft: "12px",
                pointerEvents: "auto",
                boxShadow: "0 0 10px rgba(255, 0, 122, 0.4)",
                textShadow: "0 0 4px #ff007a",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.05)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
            >
              🛑 END SHOW
            </button>
          ) : (
            <button
              onClick={() => {
                if (confirm("공연장에서 퇴장하여 대기실로 복귀하시겠습니까?")) {
                  window.location.href = "/";
                }
              }}
              style={{
                padding: "4px 10px",
                borderRadius: "4px",
                border: "1px solid var(--neon-pink)",
                background: "rgba(255, 0, 122, 0.15)",
                color: "var(--neon-pink)",
                fontSize: "9px",
                fontWeight: "bold",
                cursor: "pointer",
                marginLeft: "12px",
                pointerEvents: "auto",
                boxShadow: "0 0 8px rgba(255, 0, 122, 0.2)",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "var(--neon-pink)";
                e.currentTarget.style.color = "#06030c";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(255, 0, 122, 0.15)";
                e.currentTarget.style.color = "var(--neon-pink)";
              }}
            >
              LEAVE
            </button>
          )}

          {/* 공연 종료 후 안내 뱃지 */}
          {showEnded && (
            <span
              style={{
                padding: "3px 8px",
                borderRadius: "4px",
                background: "rgba(189, 0, 255, 0.2)",
                color: "#bd00ff",
                border: "1px solid #bd00ff",
                fontSize: "9px",
                fontWeight: "bold",
                marginLeft: "10px",
                boxShadow: "0 0 8px rgba(189, 0, 255, 0.3)",
              }}
            >
              🎉 AFTER PARTY ACTIVE
            </span>
          )}
        </div>
      </div>

      {/* 실시간 화면 & 오디오 레코더 (REC) 버튼 */}
      {connectionStatus === "connected" && (
        <div
          style={{
            position: "absolute",
            top: "100px",
            left: "24px",
            zIndex: 10,
            pointerEvents: "auto",
          }}
        >
          <button
            onClick={isRecording ? stopRecording : startRecording}
            className={isRecording ? "pulse-pink-anim" : ""}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 16px",
              borderRadius: "8px",
              border: isRecording ? "1.5px solid var(--neon-pink)" : "1px solid var(--glass-border)",
              background: isRecording ? "rgba(255, 0, 122, 0.25)" : "rgba(0, 0, 0, 0.6)",
              color: isRecording ? "#ff007a" : "#fff",
              fontWeight: "bold",
              fontSize: "12px",
              cursor: "pointer",
              boxShadow: isRecording ? "0 0 15px var(--neon-pink)" : "0 0 8px rgba(0, 0, 0, 0.3)",
              textShadow: isRecording ? "0 0 5px #ff007a" : "none",
              transition: "all 0.3s ease",
            }}
          >
            <span
              className={isRecording ? "blink-anim" : ""}
              style={{
                width: "10px",
                height: "10px",
                borderRadius: "50%",
                backgroundColor: isRecording ? "#ff007a" : "#888",
                boxShadow: isRecording ? "0 0 8px #ff007a" : "none",
              }}
            />
            {isRecording ? `REC ${formatTime(recordingTime)}` : "🔴 REC SHOW"}
          </button>
        </div>
      )}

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

      {/* 친구 목록 토글 버튼 (조작 가이드 패널 바로 왼쪽에 배치) */}
      {connectionStatus === "connected" && (
        <div
          style={{
            position: "absolute",
            top: "24px",
            right: "280px",
            zIndex: 10,
            pointerEvents: "auto",
          }}
        >
          <button
            onClick={() => {
              setShowFriendsPanel(!showFriendsPanel);
              if (!showFriendsPanel && socket) {
                socket.emit("getFriendsStatus");
              }
            }}
            style={{
              padding: "10px 16px",
              borderRadius: "8px",
              border: "1px solid var(--glass-border)",
              background: "rgba(0, 0, 0, 0.6)",
              color: "var(--neon-cyan)",
              fontWeight: "bold",
              fontSize: "12px",
              cursor: "pointer",
              boxShadow: "0 0 10px rgba(0, 240, 255, 0.2)",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              transition: "all 0.2s",
            }}
          >
            👥 FRIENDS
            {friends.filter(f => f.online).length > 0 && (
              <span
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "50%",
                  backgroundColor: "var(--neon-cyan)",
                  boxShadow: "0 0 6px var(--neon-cyan)",
                }}
              />
            )}
          </button>
        </div>
      )}

      {/* 친구 목록 슬라이드-아웃 패널 */}
      {showFriendsPanel && (
        <div
          className="glass"
          style={{
            position: "absolute",
            top: "80px",
            right: "280px",
            width: "300px",
            maxHeight: "400px",
            padding: "20px",
            zIndex: 100,
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            pointerEvents: "auto",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontSize: "14px", color: "var(--neon-cyan)", fontWeight: "bold", letterSpacing: "1px", margin: 0 }}>
              MY FRIENDS
            </h3>
            <button
              onClick={() => setShowFriendsPanel(false)}
              style={{ background: "transparent", border: "none", color: "#aaa", cursor: "pointer", fontSize: "14px" }}
            >
              ✕
            </button>
          </div>
          <div style={{ flexGrow: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px", paddingRight: "4px" }}>
            {friends.length === 0 ? (
              <div style={{ fontSize: "11px", color: "#666", textAlign: "center", padding: "20px 0" }}>
                등록된 친구가 없습니다.<br />3D 씬 내의 아바타를 클릭해 친구를 맺어 보세요!
              </div>
            ) : (
              friends.map((friend) => (
                <div
                  key={friend.userId}
                  style={{
                    background: "rgba(0, 0, 0, 0.4)",
                    border: "1px solid var(--glass-border)",
                    borderRadius: "8px",
                    padding: "10px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                    <span style={{ fontSize: "12px", fontWeight: "bold", color: "#fff" }}>
                      {friend.nickname}
                    </span>
                    <span style={{ fontSize: "9px", color: friend.online ? "var(--neon-cyan)" : "#666", display: "flex", alignItems: "center", gap: "4px" }}>
                      <span style={{ width: "6px", height: "6px", borderRadius: "50%", backgroundColor: friend.online ? "var(--neon-cyan)" : "#666" }} />
                      {friend.online ? `ONLINE | ${friend.roomTitle || "Lobby"}` : "OFFLINE"}
                    </span>
                  </div>
                  {friend.online && friend.room && friend.room !== roomInfo.id && (
                    <button
                      onClick={() => {
                        // 친구 룸으로 강제 워프
                        if (socket) {
                          socket.emit("joinRoom", { newRoom: friend.room, position: { x: 0, y: 0, z: 5 } });
                        }
                        window.location.href = `/party?roomId=${friend.room}`;
                      }}
                      style={{
                        padding: "4px 8px",
                        borderRadius: "4px",
                        border: "none",
                        background: "var(--neon-pink)",
                        color: "#fff",
                        fontSize: "9px",
                        fontWeight: "bold",
                        cursor: "pointer",
                        boxShadow: "0 0 6px rgba(255, 0, 122, 0.4)",
                      }}
                    >
                      🌀 WARP
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 친구 신청 수락 팝업 모달 */}
      {friendRequestModal && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "rgba(6, 3, 12, 0.7)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 99999,
            pointerEvents: "auto",
          }}
        >
          <div
            className="glass"
            style={{
              padding: "24px",
              borderRadius: "16px",
              width: "90%",
              maxWidth: "340px",
              boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.5)",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
            }}
          >
            <h3 style={{ fontSize: "16px", color: "var(--neon-cyan)", fontWeight: "bold", margin: 0 }}>
              🤝 FRIEND REQUEST
            </h3>
            <p style={{ fontSize: "12px", color: "#eee", margin: 0 }}>
              <b>{friendRequestModal.requesterName}</b>님이 친구 신청을 보냈습니다. 친구를 맺으시겠습니까?
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <button
                onClick={() => setFriendRequestModal(null)}
                style={{
                  padding: "10px",
                  borderRadius: "6px",
                  border: "1px solid var(--glass-border)",
                  background: "rgba(255,255,255,0.05)",
                  color: "#aaa",
                  fontSize: "12px",
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                DECLINE
              </button>
              <button
                onClick={() => handleAcceptFriend(friendRequestModal.requesterUserId)}
                style={{
                  padding: "10px",
                  borderRadius: "6px",
                  border: "none",
                  background: "var(--neon-cyan)",
                  color: "#06030c",
                  fontSize: "12px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  boxShadow: "0 0 10px rgba(0, 240, 255, 0.3)",
                }}
              >
                ACCEPT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D 로비 전용 오버레이 UI */}
      {roomInfo.id === "lobby" && (
        <>
          {/* 좌측 패널: 방 개설 버튼 */}
          {!userProfile.id.startsWith("guest_") && (
            <div
              style={{
                position: "absolute",
                top: "160px",
                left: "24px",
                zIndex: 10,
                pointerEvents: "auto",
              }}
            >
              <button
                onClick={() => setShowCreateModal(true)}
                style={{
                  padding: "12px 20px",
                  borderRadius: "8px",
                  border: "none",
                  background: "var(--neon-pink)",
                  color: "#fff",
                  fontWeight: "bold",
                  fontSize: "13px",
                  cursor: "pointer",
                  boxShadow: "0 0 15px rgba(255, 0, 122, 0.5)",
                  transition: "transform 0.2s",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.05)")}
                onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
              >
                ➕ CREATE LIVE STAGE
              </button>
            </div>
          )}

          {/* 우측 패널: 라이브 중인 무대 목록 */}
          <div
            className="glass"
            style={{
              position: "absolute",
              top: "210px",
              left: "24px",
              width: "280px",
              maxHeight: "350px",
              padding: "16px",
              zIndex: 10,
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              pointerEvents: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "12px", color: "var(--neon-cyan)", fontWeight: "bold", letterSpacing: "1px", margin: 0 }}>
                LIVE CONCERTS ({rooms.length})
              </h3>
              <button
                onClick={refreshRooms}
                style={{ background: "transparent", border: "none", color: "#666", fontSize: "10px", cursor: "pointer", fontWeight: "bold" }}
              >
                🔄 REFRESH
              </button>
            </div>
            <div style={{ flexGrow: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px", paddingRight: "4px" }}>
              {rooms.length === 0 ? (
                <div style={{ fontSize: "10px", color: "#666", textAlign: "center", padding: "20px 0" }}>
                  진행 중인 라이브 공연이 없습니다.<br />직접 무대를 개설해보세요!
                </div>
              ) : (
                rooms.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => {
                      if (socket) {
                        socket.emit("joinRoom", { newRoom: r.id, position: { x: 0, y: 0, z: 5 } });
                      }
                      window.location.href = `/party?roomId=${r.id}`;
                    }}
                    style={{
                      background: "rgba(0, 0, 0, 0.4)",
                      border: "1px solid var(--glass-border)",
                      borderRadius: "8px",
                      padding: "10px",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = "var(--neon-cyan)";
                      e.currentTarget.style.transform = "translateY(-1px)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = "var(--glass-border)";
                      e.currentTarget.style.transform = "none";
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "11px", fontWeight: "bold", color: "#fff" }}>{r.title}</span>
                      <span style={{ fontSize: "8px", padding: "1px 4px", borderRadius: "3px", background: "rgba(0,240,255,0.1)", color: "var(--neon-cyan)", border: "1px solid var(--neon-cyan)" }}>
                        {r.theme}
                      </span>
                    </div>
                    <div style={{ fontSize: "9px", color: "#888", marginTop: "4px" }}>
                      Host: {r.hostName}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* 방송방 개설 모달 다이얼로그 */}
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
            zIndex: 99999,
            pointerEvents: "auto",
          }}
        >
          <div
            className="glass"
            style={{
              padding: "24px",
              borderRadius: "16px",
              width: "90%",
              maxWidth: "380px",
              boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.5)",
              display: "flex",
              flexDirection: "column",
              gap: "16px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "16px", color: "var(--neon-pink)", fontWeight: "bold", letterSpacing: "1px", margin: 0 }}>
                CREATE LIVE STAGE
              </h3>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setCreateError("");
                }}
                style={{ background: "transparent", border: "none", color: "#aaa", fontSize: "16px", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            {createError && (
              <div style={{ fontSize: "10px", color: "var(--neon-pink)", background: "rgba(255,0,122,0.1)", padding: "6px 10px", borderRadius: "6px", border: "1px solid var(--neon-pink)", fontWeight: "bold" }}>
                ⚠️ {createError}
              </div>
            )}

            <form onSubmit={handleCreateRoom} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "10px", color: "#aaa", fontWeight: "bold" }}>STAGE TITLE</label>
                <input
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="방구석 EDM 페스티벌!"
                  maxLength={25}
                  disabled={isCreating}
                  style={{ padding: "8px", borderRadius: "6px", border: "1px solid var(--glass-border)", background: "rgba(0, 0, 0, 0.5)", color: "#fff", fontSize: "11px", outline: "none" }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "10px", color: "#aaa", fontWeight: "bold" }}>DESCRIPTION</label>
                <input
                  type="text"
                  value={roomDesc}
                  onChange={(e) => setRoomDesc(e.target.value)}
                  placeholder="다들 들어와서 춤추고 놀아봐요! (선택)"
                  maxLength={50}
                  disabled={isCreating}
                  style={{ padding: "8px", borderRadius: "6px", border: "1px solid var(--glass-border)", background: "rgba(0, 0, 0, 0.5)", color: "#fff", fontSize: "11px", outline: "none" }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "10px", color: "#aaa", fontWeight: "bold" }}>STAGE THEME</label>
                <select
                  value={roomTheme}
                  onChange={(e) => setRoomTheme(e.target.value)}
                  disabled={isCreating}
                  style={{ padding: "8px", borderRadius: "6px", border: "1px solid var(--glass-border)", background: "#0d0a1b", color: "#fff", fontSize: "11px", outline: "none", cursor: "pointer" }}
                >
                  <option value="Sahara">EDM Sahara (밤)</option>
                  <option value="Outdoor">Outdoor Rock Park (낮)</option>
                  <option value="Oasis">Oasis Neon Lounge (밤)</option>
                </select>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label style={{ fontSize: "10px", color: "#aaa", fontWeight: "bold" }}>VIDEO STREAM URL (MP4)</label>
                <input
                  type="text"
                  value={roomVideoUrl}
                  onChange={(e) => setRoomVideoUrl(e.target.value)}
                  placeholder="예: /videos/synthwave.mp4"
                  disabled={isCreating}
                  style={{ padding: "8px", borderRadius: "6px", border: "1px solid var(--glass-border)", background: "rgba(0, 0, 0, 0.5)", color: "#fff", fontSize: "11px", outline: "none" }}
                />
              </div>

              <button
                type="submit"
                disabled={isCreating}
                style={{
                  padding: "10px",
                  borderRadius: "6px",
                  border: "none",
                  background: "var(--neon-pink)",
                  color: "#fff",
                  fontWeight: "bold",
                  fontSize: "12px",
                  cursor: isCreating ? "not-allowed" : "pointer",
                  boxShadow: "0 0 10px rgba(255, 0, 122, 0.3)",
                  marginTop: "6px",
                }}
              >
                {isCreating ? "CREATING..." : "START NEW STAGE 🚀"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 호스트 전용 실시간 웹캠 및 화면공유 송출 패널 */}
      {isHost && currentRoom !== "Lobby" && !showEnded && (
        <div
          className="glass"
          style={{
            position: "absolute",
            top: "210px",
            right: "24px",
            width: "240px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            zIndex: 10,
            pointerEvents: "auto",
          }}
        >
          <div style={{ color: "var(--neon-pink)", fontWeight: "bold", fontSize: "12px", letterSpacing: "1px" }}>
            🎥 BROADCAST LIVE
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <button
              onClick={toggleCamera}
              style={{
                padding: "10px",
                borderRadius: "8px",
                border: isCameraActive ? "1.5px solid var(--neon-cyan)" : "1px solid var(--glass-border)",
                background: isCameraActive ? "rgba(0, 240, 255, 0.25)" : "rgba(0, 0, 0, 0.4)",
                color: isCameraActive ? "var(--neon-cyan)" : "#fff",
                fontWeight: "bold",
                fontSize: "11px",
                cursor: "pointer",
                boxShadow: isCameraActive ? "0 0 10px rgba(0, 240, 255, 0.4)" : "none",
                transition: "all 0.2s ease-in-out",
              }}
            >
              {isCameraActive ? "🛑 STOP WEBCAM" : "📹 START WEBCAM"}
            </button>
            <button
              onClick={toggleScreenShare}
              style={{
                padding: "10px",
                borderRadius: "8px",
                border: isScreenShareActive ? "1.5px solid var(--neon-cyan)" : "1px solid var(--glass-border)",
                background: isScreenShareActive ? "rgba(0, 240, 255, 0.25)" : "rgba(0, 0, 0, 0.4)",
                color: isScreenShareActive ? "var(--neon-cyan)" : "#fff",
                fontWeight: "bold",
                fontSize: "11px",
                cursor: "pointer",
                boxShadow: isScreenShareActive ? "0 0 10px rgba(0, 240, 255, 0.4)" : "none",
                transition: "all 0.2s ease-in-out",
              }}
            >
              {isScreenShareActive ? "🛑 STOP SCREEN" : "🖥️ SHARE SCREEN"}
            </button>
          </div>
        </div>
      )}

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

      {/* 5. 로비 스폰 시의 중앙 안내판 오버레이 (동적 룸 이름 노출) */}
      {currentRoom === "Lobby" && (
        <div
          className="glass"
          style={{
            position: "absolute",
            bottom: "24px",
            left: "50%",
            transform: "translateX(-10%)", 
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
            WELCOME TO {roomInfo.title.toUpperCase()}
          </h2>
          <p style={{ fontSize: "11px", opacity: 0.8, lineHeight: "1.5" }}>
            {roomInfo.description || "이방에서 호스트가 트는 음악을 감상하고 같이 춤을 춰보세요!"}<br />
            무대 옆의 포탈을 타거나 헤더의 <b>LEAVE</b> 버튼을 통해 대기실로 나갈 수 있습니다.
          </p>
        </div>
      )}

      {/* 6. 무대 룸 접속 시의 오버레이 컨트롤러 UI (공연 종료가 아닐 때만 노출) */}
      {currentRoom !== "Lobby" && !showEnded && (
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

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
    methods: ["GET", "POST"],
  },
});

const PORT = process.env.PORT || 3001;

// 접속한 유저 정보를 담을 딕셔너리
const players = {};

// 아바타에 매핑할 힙한 네온 컬러들
const NEON_COLORS = [
  "#ff007a", // 네온 핑크
  "#00f0ff", // 네온 사이안
  "#bd00ff", // 네온 퍼플
  "#00ff66", // 네온 그린
  "#ff9900", // 네온 오렌지
];

io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id}`);

  // 1. 신규 유저 아바타 초기화 (기본 스폰 룸은 "Lobby", 랜덤 위치 및 색상)
  const randomColor = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
  const spawnX = (Math.random() - 0.5) * 5; // -2.5 ~ 2.5
  const spawnZ = 4 + Math.random() * 4;     // 4 ~ 8 (로비 스폰 구역)
  
  players[socket.id] = {
    id: socket.id,
    name: `GUEST_${socket.id.substring(0, 4).toUpperCase()}`,
    color: randomColor,
    position: { x: spawnX, y: 0, z: spawnZ },
    rotation: 0,
    room: "Lobby",
    isMoving: false,
    danceState: 0,
  };

  // 2. 소켓 서버의 기본 "Lobby" 룸에 입장 처리
  socket.join("Lobby");

  // 3. 로비 룸에 있는 플레이어 리스트만 골라냄
  const getRoomPlayers = (roomName) => {
    const roomPlayers = {};
    Object.keys(players).forEach((id) => {
      if (players[id].room === roomName) {
        roomPlayers[id] = players[id];
      }
    });
    return roomPlayers;
  };

  // 4. 신규 접속자 본인에게 정보 전송
  socket.emit("currentPlayers", getRoomPlayers("Lobby"));
  socket.emit("myPlayerInfo", players[socket.id]);

  // 5. 로비에 속한 다른 유저들에게 신규 유저 접속 알림
  socket.to("Lobby").emit("newPlayer", players[socket.id]);

  // 6. 룸 전환(joinRoom) 이벤트 핸들러
  socket.on("joinRoom", ({ newRoom, position }) => {
    const oldRoom = players[socket.id] ? players[socket.id].room : "Lobby";
    if (oldRoom === newRoom) return;

    console.log(`User ${socket.id} shifting room: ${oldRoom} -> ${newRoom}`);

    // 이전 소켓 룸 퇴장 및 기존 룸 유저들에게 퇴장 브로드캐스트
    socket.leave(oldRoom);
    socket.to(oldRoom).emit("playerLeftRoom", socket.id);

    // 새 소켓 룸 입장 및 플레이어 정보 갱신
    socket.join(newRoom);
    if (players[socket.id]) {
      players[socket.id].room = newRoom;
      players[socket.id].position = position;
      players[socket.id].isMoving = false;
    }

    // 새 룸에 속한 다른 유저들에게 새로운 유저 입장 알림
    socket.to(newRoom).emit("newPlayer", players[socket.id]);

    // 본인에게 새 룸의 플레이어 정보 및 아바타 스폰 갱신 데이터 전송
    socket.emit("currentPlayers", getRoomPlayers(newRoom));
    socket.emit("myPlayerInfo", players[socket.id]);
  });

  // 7. 유저 움직임 수신 및 동일 룸 중계 최적화
  socket.on("move", (movementData) => {
    if (players[socket.id]) {
      players[socket.id].position = movementData.position;
      players[socket.id].rotation = movementData.rotation;
      players[socket.id].isMoving = movementData.isMoving;
      players[socket.id].danceState = movementData.danceState !== undefined ? movementData.danceState : 0;
      
      const currentRoom = players[socket.id].room;
      socket.to(currentRoom).emit("playerMoved", players[socket.id]);
    }
  });

  // 8. 유저 점프 수신 및 동일 룸 중계 최적화
  socket.on("jump", () => {
    if (players[socket.id]) {
      const currentRoom = players[socket.id].room;
      socket.to(currentRoom).emit("playerJumped", {
        id: socket.id,
        position: players[socket.id].position,
      });
    }
  });

  // 9. 실시간 텍스트 채팅 수신 및 동일 룸 중계
  socket.on("chat", (message) => {
    if (players[socket.id]) {
      const currentRoom = players[socket.id].room;
      // 발신자를 포함한 해당 룸 전체 유저에게 메시지 방송
      io.to(currentRoom).emit("playerChatted", {
        id: socket.id,
        name: players[socket.id].name,
        color: players[socket.id].color,
        message: message,
      });
    }
  });

  // 10. 유저 접속 해제 처리
  socket.on("disconnect", () => {
    console.log(`User disconnected: ${socket.id}`);
    delete players[socket.id];
    
    // 전체에 퇴장을 알려 플레이어 리스트에서 말소
    io.emit("playerDisconnected", socket.id);
  });
});

app.get("/status", (req, res) => {
  res.json({
    status: "online",
    activePlayers: Object.keys(players).length,
    rooms: {
      Lobby: Object.values(players).filter(p => p.room === "Lobby").length,
      Sahara: Object.values(players).filter(p => p.room === "Sahara").length,
      Outdoor: Object.values(players).filter(p => p.room === "Outdoor").length,
      Oasis: Object.values(players).filter(p => p.room === "Oasis").length,
    }
  });
});

server.listen(PORT, () => {
  console.log(`Whee Music World Socket Server is running on port ${PORT}`);
});

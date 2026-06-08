const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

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

const ROOMS_DB_PATH = path.join(__dirname, "../src/data/rooms.json");
const FRIENDS_DB_PATH = path.join(__dirname, "../src/data/friends.json");

// 친구 데이터베이스 파일 조작 헬퍼
const readFriends = () => {
  try {
    if (!fs.existsSync(FRIENDS_DB_PATH)) {
      const dir = path.dirname(FRIENDS_DB_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(FRIENDS_DB_PATH, JSON.stringify([]), "utf8");
      return [];
    }
    const data = fs.readFileSync(FRIENDS_DB_PATH, "utf8");
    return JSON.parse(data || "[]");
  } catch (err) {
    console.error("Read friends failed:", err);
    return [];
  }
};

const writeFriends = (friends) => {
  try {
    const dir = path.dirname(FRIENDS_DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(FRIENDS_DB_PATH, JSON.stringify(friends, null, 2), "utf8");
  } catch (err) {
    console.error("Write friends failed:", err);
  }
};

const getFriendsList = (userId) => {
  const friends = readFriends();
  const list = [];
  friends.forEach((f) => {
    if (f.user1 === userId) {
      list.push(f.user2);
    } else if (f.user2 === userId) {
      list.push(f.user1);
    }
  });
  return list;
};

// 친구들에게 내 실시간 룸/로그인 상태 전파
const broadcastFriendStatus = (userId, status) => {
  const friendIds = getFriendsList(userId);
  friendIds.forEach((friendId) => {
    const friendPlayer = Object.values(players).find((p) => p.userId === friendId);
    if (friendPlayer) {
      io.to(friendPlayer.id).emit("friendStatusChanged", {
        userId,
        ...status,
      });
    }
  });
};

// 공연이 끝난 빈 방을 청소하는 헬퍼 함수
const cleanupEndedRoom = (roomId) => {
  if (["Lobby", "Sahara", "Outdoor", "Oasis", "lobby"].includes(roomId)) return;
  if (!roomId || !roomId.startsWith("room_")) return;

  // 방에 남아있는 플레이어 카운트
  const count = Object.values(players).filter((p) => p.room === roomId).length;
  
  if (count === 0) {
    try {
      if (fs.existsSync(ROOMS_DB_PATH)) {
        const data = fs.readFileSync(ROOMS_DB_PATH, "utf8");
        let rooms = JSON.parse(data || "[]");
        
        const room = rooms.find((r) => r.id === roomId);
        if (room && room.status === "ended") {
          console.log(`Cleaning up empty ended room: ${roomId}`);
          rooms = rooms.filter((r) => r.id !== roomId);
          fs.writeFileSync(ROOMS_DB_PATH, JSON.stringify(rooms, null, 2), "utf8");
        }
      }
    } catch (err) {
      console.error(`Failed to clean up room ${roomId}:`, err);
    }
  }
};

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

  // 1. 신규 유저 아바타 초기화 (클라이언트가 보낸 커스텀 닉네임/컬러/유저ID 혹은 기본 스폰 룸은 "lobby", 랜덤 위치 및 색상)
  const customName = socket.handshake.query.nickname;
  const customColor = socket.handshake.query.color;
  const customRoomId = socket.handshake.query.roomId;
  const customUserId = socket.handshake.query.userId;
  
  const randomColor = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
  const spawnX = (Math.random() - 0.5) * 5; // -2.5 ~ 2.5
  const spawnZ = 4 + Math.random() * 4;     // 4 ~ 8 (로비 스폰 구역)
  
  const roomToJoin = customRoomId || "lobby";

  players[socket.id] = {
    id: socket.id,
    userId: customUserId || `guest_${socket.id.substring(0, 4)}`,
    name: customName || `GUEST_${socket.id.substring(0, 4).toUpperCase()}`,
    color: customColor || randomColor,
    position: { x: spawnX, y: 0, z: spawnZ },
    rotation: 0,
    room: roomToJoin,
    isMoving: false,
    danceState: 0,
  };

  // 2. 소켓 서버의 지정된 룸에 입장 처리
  socket.join(roomToJoin);

  // 3. 지정 룸에 있는 플레이어 리스트만 골라냄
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
  socket.emit("currentPlayers", getRoomPlayers(roomToJoin));
  socket.emit("myPlayerInfo", players[socket.id]);

  // 5. 지정 룸에 속한 다른 유저들에게 신규 유저 접속 알림
  socket.to(roomToJoin).emit("newPlayer", players[socket.id]);

  // 5.5. 내 모든 친구들에게 로그인 및 위치 브로드캐스트
  if (players[socket.id] && players[socket.id].userId) {
    broadcastFriendStatus(players[socket.id].userId, { online: true, room: roomToJoin });
  }

  // 6. 룸 전환(joinRoom) 이벤트 핸들러
  socket.on("joinRoom", ({ newRoom, position }) => {
    const oldRoom = players[socket.id] ? players[socket.id].room : "lobby";
    if (oldRoom === newRoom) return;

    console.log(`User ${socket.id} shifting room: ${oldRoom} -> ${newRoom}`);

    // 이전 소켓 룸 퇴장 및 기존 룸 유저들에게 퇴장 브로드캐스트
    socket.leave(oldRoom);
    socket.to(oldRoom).emit("playerLeftRoom", socket.id);
    
    // 이전 방이 동적 룸일 때 애프터파티 인원 0명 청소
    cleanupEndedRoom(oldRoom);

    // 새 소켓 룸 입장 및 플레이어 정보 갱신
    socket.join(newRoom);
    if (players[socket.id]) {
      players[socket.id].room = newRoom;
      players[socket.id].position = position;
      players[socket.id].isMoving = false;
      
      // 친구들에게 내 상태 변경 전파
      broadcastFriendStatus(players[socket.id].userId, { online: true, room: newRoom });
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

  // 9.5. 공연자가 공연 종료를 소켓에 전파 (비디오 텍스처 오프 지시)
  socket.on("endShow", ({ roomId }) => {
    io.to(roomId).emit("showEnded");
  });

  // 친구 관련 소켓 이벤트 등록
  
  // 친구 목록 및 상태 조회
  socket.on("getFriendsStatus", () => {
    if (!players[socket.id]) return;
    const myUserId = players[socket.id].userId;
    const friendIds = getFriendsList(myUserId);
    
    const statusList = friendIds.map((friendId) => {
      const activeFriend = Object.values(players).find((p) => p.userId === friendId);
      
      let roomTitle = "";
      if (activeFriend && activeFriend.room) {
        try {
          if (fs.existsSync(ROOMS_DB_PATH)) {
            const roomsData = fs.readFileSync(ROOMS_DB_PATH, "utf8");
            const rooms = JSON.parse(roomsData || "[]");
            const roomObj = rooms.find((r) => r.id === activeFriend.room);
            if (roomObj) {
              roomTitle = roomObj.title;
            } else if (activeFriend.room === "lobby") {
              roomTitle = "LOBBY SQUARE";
            }
          }
        } catch (e) {
          console.error("Failed to read room title for friend:", e);
        }
      }

      return {
        userId: friendId,
        online: !!activeFriend,
        room: activeFriend ? activeFriend.room : "",
        roomTitle: activeFriend ? roomTitle : "",
        nickname: activeFriend ? activeFriend.name : friendId,
      };
    });

    socket.emit("friendsStatus", statusList);
  });

  // 친구 요청 전송
  socket.on("sendFriendRequest", ({ targetUserId }) => {
    if (!players[socket.id]) return;
    const myPlayer = players[socket.id];
    
    console.log(`Friend request from ${myPlayer.name} to ${targetUserId}`);

    const targetPlayer = Object.values(players).find((p) => p.userId === targetUserId);
    if (targetPlayer) {
      io.to(targetPlayer.id).emit("friendRequestReceived", {
        requesterUserId: myPlayer.userId,
        requesterName: myPlayer.name,
      });
    } else {
      socket.emit("friendRequestFailed", { message: "해당 유저가 오프라인 상태이거나 존재하지 않습니다." });
    }
  });

  // 친구 요청 수락
  socket.on("acceptFriendRequest", ({ requesterUserId }) => {
    if (!players[socket.id]) return;
    const myPlayer = players[socket.id];
    
    console.log(`Friend request accepted between ${myPlayer.userId} and ${requesterUserId}`);

    const friends = readFriends();
    const alreadyFriends = friends.some(
      (f) =>
        (f.user1 === myPlayer.userId && f.user2 === requesterUserId) ||
        (f.user1 === requesterUserId && f.user2 === myPlayer.userId)
    );

    if (!alreadyFriends) {
      friends.push({ user1: myPlayer.userId, user2: requesterUserId });
      writeFriends(friends);
    }

    const requesterPlayer = Object.values(players).find((p) => p.userId === requesterUserId);
    
    socket.emit("friendRequestAccepted", { friendUserId: requesterUserId });
    if (requesterPlayer) {
      io.to(requesterPlayer.id).emit("friendRequestAccepted", { friendUserId: myPlayer.userId });
    }

    // 양측 친구 목록 즉시 갱신 유도
    setTimeout(() => {
      socket.emit("getFriendsStatus");
      if (requesterPlayer) {
        io.to(requesterPlayer.id).emit("getFriendsStatus");
      }
    }, 100);
  });

  // 10. 유저 접속 해제 처리
  socket.on("disconnect", () => {
    console.log(`User disconnected: ${socket.id}`);
    
    const playerInfo = players[socket.id];
    const userRoom = playerInfo ? playerInfo.room : null;
    const uId = playerInfo ? playerInfo.userId : null;
    
    delete players[socket.id];
    
    // 전체에 퇴장을 알려 플레이어 리스트에서 말소
    io.emit("playerDisconnected", socket.id);
    
    // 퇴장한 방이 동적 룸일 때 애프터파티 인원 0명 청소
    if (userRoom) {
      cleanupEndedRoom(userRoom);
    }

    // 내 모든 친구들에게 오프라인 상태 전파
    if (uId) {
      broadcastFriendStatus(uId, { online: false, room: "" });
    }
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

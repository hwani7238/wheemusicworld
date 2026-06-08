import crypto from "crypto";
import fs from "fs";
import path from "path";

// 32바이트 암호화 키 생성 (환경 변수 또는 고정 솔트 기반)
const SECRET = process.env.SESSION_SECRET || "whee-music-world-super-party-secret-key-!!!";
const KEY = crypto.scryptSync(SECRET, "whee-salt", 32);

const DB_PATH = path.join(process.cwd(), "src/data/users.json");

/**
 * 비밀번호를 PBKDF2 방식으로 해싱
 */
export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return { hash, salt };
}

/**
 * 비밀번호 일치 검사
 */
export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const checkHash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return hash === checkHash;
}

/**
 * 세션 토큰 암호화 (24시간 유효)
 */
export function encryptToken(payload: any): string {
  const data = {
    ...payload,
    exp: Date.now() + 24 * 60 * 60 * 1000, // 24시간
  };
  const text = JSON.stringify(data);
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", KEY, iv);
  
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  
  return `${iv.toString("hex")}:${encrypted}`;
}

/**
 * 세션 토큰 복호화 및 만료 시간 확인
 */
export function decryptToken(token: string): any | null {
  try {
    const parts = token.split(":");
    if (parts.length !== 2) return null;
    
    const iv = Buffer.from(parts[0], "hex");
    const encryptedText = parts[1];
    
    const decipher = crypto.createDecipheriv("aes-256-cbc", KEY, iv);
    let decrypted = decipher.update(encryptedText, "hex", "utf8");
    decrypted += decipher.final("utf8");
    
    const payload = JSON.parse(decrypted);
    
    // 만료 시간 검증
    if (payload.exp && payload.exp < Date.now()) {
      return null;
    }
    
    return payload;
  } catch (error) {
    console.error("Token decryption failed:", error);
    return null;
  }
}

/**
 * JSON 파일 기반 로컬 유저 데이터베이스 읽기
 */
export function readUsers(): any[] {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const dir = path.dirname(DB_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(DB_PATH, JSON.stringify([]), "utf8");
      return [];
    }
    const data = fs.readFileSync(DB_PATH, "utf8");
    return JSON.parse(data || "[]");
  } catch (error) {
    console.error("Failed to read users database:", error);
    return [];
  }
}

/**
 * JSON 파일 기반 로컬 유저 데이터베이스 쓰기
 */
export function writeUsers(users: any[]): void {
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(users, null, 2), "utf8");
  } catch (error) {
    console.error("Failed to write users database:", error);
  }
}

const ROOMS_DB_PATH = path.join(process.cwd(), "src/data/rooms.json");
const FRIENDS_DB_PATH = path.join(process.cwd(), "src/data/friends.json");

/**
 * JSON 파일 기반 로컬 방 데이터베이스 읽기
 */
export function readRooms(): any[] {
  try {
    if (!fs.existsSync(ROOMS_DB_PATH)) {
      const dir = path.dirname(ROOMS_DB_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(ROOMS_DB_PATH, JSON.stringify([]), "utf8");
    }
    const data = fs.readFileSync(ROOMS_DB_PATH, "utf8");
    const rooms = JSON.parse(data || "[]");
    
    // 공용 3D 로비 방(lobby) 강제 보장 및 주입
    const hasLobby = rooms.some((r: any) => r.id === "lobby");
    if (!hasLobby) {
      const lobbyRoom = {
        id: "lobby",
        title: "LOBBY SQUARE",
        description: "아바타 공용 로비 광장입니다. 여기서 사람들과 대화하고 공연 무대를 개설해 보세요!",
        theme: "Lobby",
        videoUrl: "",
        hostId: "system",
        hostName: "SYSTEM",
        status: "active",
        createdAt: new Date().toISOString(),
      };
      rooms.unshift(lobbyRoom);
      fs.writeFileSync(ROOMS_DB_PATH, JSON.stringify(rooms, null, 2), "utf8");
    }
    return rooms;
  } catch (error) {
    console.error("Failed to read rooms database:", error);
    return [];
  }
}

/**
 * JSON 파일 기반 로컬 방 데이터베이스 쓰기
 */
export function writeRooms(rooms: any[]): void {
  try {
    const dir = path.dirname(ROOMS_DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    // lobby 방이 배열에 없으면 unshift로 강제 보장 후 쓰기
    const hasLobby = rooms.some((r: any) => r.id === "lobby");
    if (!hasLobby) {
      const lobbyRoom = {
        id: "lobby",
        title: "LOBBY SQUARE",
        description: "아바타 공용 로비 광장입니다. 여기서 사람들과 대화하고 공연 무대를 개설해 보세요!",
        theme: "Lobby",
        videoUrl: "",
        hostId: "system",
        hostName: "SYSTEM",
        status: "active",
        createdAt: new Date().toISOString(),
      };
      rooms.unshift(lobbyRoom);
    }
    fs.writeFileSync(ROOMS_DB_PATH, JSON.stringify(rooms, null, 2), "utf8");
  } catch (error) {
    console.error("Failed to write rooms database:", error);
  }
}

/**
 * JSON 파일 기반 로컬 친구 데이터베이스 읽기
 */
export function readFriends(): any[] {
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
  } catch (error) {
    console.error("Failed to read friends database:", error);
    return [];
  }
}

/**
 * JSON 파일 기반 로컬 친구 데이터베이스 쓰기
 */
export function writeFriends(friends: any[]): void {
  try {
    const dir = path.dirname(FRIENDS_DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(FRIENDS_DB_PATH, JSON.stringify(friends, null, 2), "utf8");
  } catch (error) {
    console.error("Failed to write friends database:", error);
  }
}

/**
 * 친구 관계 추가 (양방향 대칭 등록)
 */
export function addFriendRelation(user1: string, user2: string): boolean {
  if (user1 === user2) return false;
  try {
    const friends = readFriends();
    const alreadyFriends = friends.some(
      (f: any) =>
        (f.user1 === user1 && f.user2 === user2) ||
        (f.user1 === user2 && f.user2 === user1)
    );
    if (alreadyFriends) return true;

    friends.push({ user1, user2 });
    writeFriends(friends);
    return true;
  } catch (error) {
    console.error("Failed to add friend relation:", error);
    return false;
  }
}

/**
 * 두 사용자가 친구인지 여부 확인
 */
export function areFriends(user1: string, user2: string): boolean {
  if (user1 === user2) return false;
  try {
    const friends = readFriends();
    return friends.some(
      (f: any) =>
        (f.user1 === user1 && f.user2 === user2) ||
        (f.user1 === user2 && f.user2 === user1)
    );
  } catch (error) {
    console.error("Failed to check friend relation:", error);
    return false;
  }
}

/**
 * 해당 유저의 모든 친구 ID 목록 반환
 */
export function getFriends(userId: string): string[] {
  try {
    const friends = readFriends();
    const list: string[] = [];
    friends.forEach((f: any) => {
      if (f.user1 === userId) {
        list.push(f.user2);
      } else if (f.user2 === userId) {
        list.push(f.user1);
      }
    });
    return list;
  } catch (error) {
    console.error("Failed to get friends list:", error);
    return [];
  }
}

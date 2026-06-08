import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decryptToken, readRooms, writeRooms } from "@/utils/auth";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "방을 개설하려면 로그인이 필요합니다." },
        { status: 401 }
      );
    }

    const decoded = decryptToken(token);
    if (!decoded) {
      return NextResponse.json(
        { error: "세션이 만료되었거나 유효하지 않습니다." },
        { status: 401 }
      );
    }

    const { title, description, theme, videoUrl } = await request.json();

    if (!title || !theme || !videoUrl) {
      return NextResponse.json(
        { error: "방 제목, 테마, 비디오 URL은 필수 항목입니다." },
        { status: 400 }
      );
    }

    // 테마 형식 확인
    const validThemes = ["Sahara", "Outdoor", "Oasis"];
    if (!validThemes.includes(theme)) {
      return NextResponse.json(
        { error: "올바르지 않은 테마 양식입니다. (Sahara, Outdoor, Oasis 중 선택)" },
        { status: 400 }
      );
    }

    const rooms = readRooms();

    // 유니크한 룸 ID 해시 생성
    const roomId = "room_" + Math.random().toString(36).substring(2, 11) + Date.now().toString(36);

    const newRoom = {
      id: roomId,
      title,
      description: description || "",
      theme,
      videoUrl,
      hostId: decoded.userId,
      hostName: decoded.nickname,
      status: "active", // active (공연 중), ended (공연 종료)
      participantsCount: 0,
      createdAt: new Date().toISOString(),
    };

    rooms.push(newRoom);
    writeRooms(rooms);

    return NextResponse.json({
      success: true,
      message: "공연방이 성공적으로 개설되었습니다.",
      roomId,
    });
  } catch (error) {
    console.error("Create room API error:", error);
    return NextResponse.json(
      { error: "방 개설 도중 서버 내부 에러가 발생했습니다." },
      { status: 500 }
    );
  }
}

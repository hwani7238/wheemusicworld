import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decryptToken, readRooms, writeRooms } from "@/utils/auth";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "로그인이 필요합니다." },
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

    const { roomId } = await request.json();
    if (!roomId) {
      return NextResponse.json(
        { error: "방 ID가 필요합니다." },
        { status: 400 }
      );
    }

    if (roomId === "lobby") {
      return NextResponse.json(
        { error: "공용 로비 광장은 종료할 수 없습니다." },
        { status: 400 }
      );
    }

    const rooms = readRooms();
    const roomIndex = rooms.findIndex((r) => r.id === roomId);

    if (roomIndex === -1) {
      return NextResponse.json(
        { error: "해당 공연방을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const room = rooms[roomIndex];

    // 방장(Host) 여부 확인
    if (room.hostId !== decoded.userId) {
      return NextResponse.json(
        { error: "해당 공연을 종료할 권한이 없습니다. (개설자 아님)" },
        { status: 403 }
      );
    }

    // 공연 종료로 변경 (대기실 목록에서 감춤, 기존 관객은 잔류 허용)
    room.status = "ended";
    writeRooms(rooms);

    return NextResponse.json({
      success: true,
      message: "공연이 정상적으로 종료되었습니다. 애프터 파티가 유지됩니다.",
    });
  } catch (error) {
    console.error("End room API error:", error);
    return NextResponse.json(
      { error: "공연 종료 처리 도중 서버 에러가 발생했습니다." },
      { status: 500 }
    );
  }
}

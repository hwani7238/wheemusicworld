import { NextResponse } from "next/server";
import { readRooms } from "@/utils/auth";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get("roomId");

    const rooms = readRooms();

    // 1. 특정 방 정보 상세 조회
    if (roomId) {
      const room = rooms.find((r) => r.id === roomId);
      if (!room) {
        return NextResponse.json(
          { error: "해당 공연방을 찾을 수 없습니다." },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, room });
    }

    // 2. 전체 활성화된(status === "active") 공연방 목록 조회
    const activeRooms = rooms.filter((r) => r.status === "active" && r.id !== "lobby");
    
    return NextResponse.json({
      success: true,
      rooms: activeRooms,
    });
  } catch (error) {
    console.error("List/Detail rooms API error:", error);
    return NextResponse.json(
      { error: "방 정보를 불러오는 중 에러가 발생했습니다." },
      { status: 500 }
    );
  }
}

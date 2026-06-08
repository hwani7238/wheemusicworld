import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const room = searchParams.get("room");
    const username = searchParams.get("username");

    if (!room || !username) {
      return NextResponse.json(
        { error: "room과 username 파라미터는 필수입니다." },
        { status: 400 }
      );
    }

    // LiveKit 인증용 API 키 및 Secret (환경 변수 또는 기본 개발용 키)
    const apiKey = process.env.LIVEKIT_API_KEY || "devkey";
    const apiSecret = process.env.LIVEKIT_API_SECRET || "secret";

    // 엑세스 토큰 빌드
    const at = new AccessToken(apiKey, apiSecret, {
      identity: username,
    });

    // 룸 참여 및 비디오/오디오 송수신 권한 부여
    at.addGrant({
      roomJoin: true,
      room: room,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const token = await at.toJwt();

    return NextResponse.json({
      success: true,
      token,
    });
  } catch (error) {
    console.error("LiveKit token generation failed:", error);
    return NextResponse.json(
      { error: "라이브킷 토큰 발급 중 서버 에러가 발생했습니다." },
      { status: 500 }
    );
  }
}

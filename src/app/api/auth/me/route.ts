import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decryptToken } from "@/utils/auth";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "로그인되어 있지 않습니다." },
        { status: 401 }
      );
    }

    // 토큰 복호화 및 유효성 확인
    const decoded = decryptToken(token);
    if (!decoded) {
      return NextResponse.json(
        { error: "세션이 만료되었거나 유효하지 않습니다." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      user: {
        id: decoded.userId,
        email: decoded.email,
        nickname: decoded.nickname,
        color: decoded.color,
      },
    });
  } catch (error) {
    console.error("Me API error:", error);
    return NextResponse.json(
      { error: "인증 정보를 가져오는 중 에러가 발생했습니다." },
      { status: 500 }
    );
  }
}

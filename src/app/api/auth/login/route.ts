import { NextResponse } from "next/server";
import { readUsers, verifyPassword, encryptToken } from "@/utils/auth";

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "이메일과 비밀번호를 입력해 주세요." },
        { status: 400 }
      );
    }

    const users = readUsers();
    const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());

    if (!user) {
      return NextResponse.json(
        { error: "등록되지 않은 이메일이거나 비밀번호가 틀렸습니다." },
        { status: 401 }
      );
    }

    // 비밀번호 검증
    const isValid = verifyPassword(password, user.passwordHash, user.passwordSalt);
    if (!isValid) {
      return NextResponse.json(
        { error: "등록되지 않은 이메일이거나 비밀번호가 틀렸습니다." },
        { status: 401 }
      );
    }

    // 세션 정보 암호화
    const payload = {
      userId: user.id,
      email: user.email,
      nickname: user.nickname,
      color: user.color,
    };
    const token = encryptToken(payload);

    // 응답 구성 및 HttpOnly 쿠키 바인딩
    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        color: user.color,
      },
    });

    response.cookies.set("session_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60, // 24시간
    });

    return response;
  } catch (error) {
    console.error("Login API error:", error);
    return NextResponse.json(
      { error: "로그인 도중 서버 내부 에러가 발생했습니다." },
      { status: 500 }
    );
  }
}

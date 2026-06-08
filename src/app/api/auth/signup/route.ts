import { NextResponse } from "next/server";
import { readUsers, writeUsers, hashPassword } from "@/utils/auth";

export async function POST(request: Request) {
  try {
    const { email, password, nickname, color } = await request.json();

    // 입력 유효성 검사
    if (!email || !password || !nickname || !color) {
      return NextResponse.json(
        { error: "모든 필드를 입력해 주세요." },
        { status: 400 }
      );
    }

    // 간단한 이메일 형식 체크
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "유효한 이메일 형식이 아닙니다." },
        { status: 400 }
      );
    }

    if (password.length < 4) {
      return NextResponse.json(
        { error: "비밀번호는 최소 4자 이상이어야 합니다." },
        { status: 400 }
      );
    }

    const users = readUsers();

    // 이메일 중복 확인
    const emailExists = users.some(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    if (emailExists) {
      return NextResponse.json(
        { error: "이미 등록된 이메일 주소입니다." },
        { status: 400 }
      );
    }

    // 닉네임 중복 확인 (인게임 고유 네임 식별 보장)
    const nicknameExists = users.some(
      (u) => u.nickname.toLowerCase() === nickname.toLowerCase()
    );
    if (nicknameExists) {
      return NextResponse.json(
        { error: "이미 사용 중인 닉네임입니다." },
        { status: 400 }
      );
    }

    // 비밀번호 해싱 및 유저 객체 빌드
    const { hash, salt } = hashPassword(password);
    const userId = Math.random().toString(36).substring(2, 11) + Date.now().toString(36);

    const newUser = {
      id: userId,
      email: email.toLowerCase(),
      nickname,
      color,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    writeUsers(users);

    return NextResponse.json({
      success: true,
      message: "회원가입이 성공적으로 완료되었습니다.",
    });
  } catch (error) {
    console.error("Signup API error:", error);
    return NextResponse.json(
      { error: "회원가입 도중 서버 내부 에러가 발생했습니다." },
      { status: 500 }
    );
  }
}

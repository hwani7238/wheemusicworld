# 🎸 '방구석 코첼라' (whee-music-world)

이 프로젝트는 3D 멀티플레이어 공용 로비 광장 및 콘서트 무대, 그리고 실시간 친구 소셜 네트워크를 포함하는 Next.js 16 (Turbopack) 기반의 가상 3D 뮤직 페스티벌 플랫폼입니다.

---

## 🚀 기동 가이드 (Getting Started)

이 프로젝트가 완전하게 작동하려면 **Next.js 앱 서버**, **Socket.io 멀티플레이어 서버**, 그리고 **LiveKit WebRTC 미디어 서버**가 실행되어야 합니다.

### 1. 환경 변수 설정
프로젝트 루트 폴더에 `.env.local` 파일을 생성하여 다음과 같이 환경 변수를 채워 줍니다 (또는 `.env.local.example` 파일을 복사해 사용하세요):
```env
NEXT_PUBLIC_LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
```

### 2. Socket.io 서버 실행 (멀티플레이 & 실시간 친구 동기화)
포트 `3001`에서 구동되는 멀티플레이 전용 소켓 서버를 기동합니다:
```bash
node server/index.js
```

### 3. LiveKit WebRTC 미디어 서버 실행 (선택 사항 - 실시간 스트리밍 기능)
실시간 웹캠 송출 및 화면 공유 기능을 이용하려면 로컬에서 LiveKit 서버를 구동해야 합니다. Docker를 사용해 가장 간편하게 기동할 수 있습니다:
```bash
docker run --rm \
  -p 7880:7880 \
  -p 7881:7881 \
  -p 7882:7882/udp \
  livekit/livekit-server \
  --dev \
  --key-file devkey
```
> **💡 Graceful Fallback 안내**: LiveKit 서버가 기동되어 있지 않은 상태이거나 오류(`ConnectionError: could not establish signal connection: Failed to fetch`)가 발생하더라도, 3D 공용 로비 진입, 아바타 이동/댄스/채팅, 실시간 친구 추가/수락, 친구 룸으로의 순간이동(`🌀 WARP`), 로컬 비디오 공연 감상 등 핵심 기능은 모두 정상 작동합니다.

### 4. Next.js 개발 서버 실행
```bash
npm run dev
```
기동 후 브라우저에서 [http://localhost:3000](http://localhost:3000)으로 접속해 3D 로비 광장에 로그인 또는 게스트 모드로 즉각 진입할 수 있습니다.

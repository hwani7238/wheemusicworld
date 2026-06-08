"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars, Sky } from "@react-three/drei";
import { Suspense, useRef, useState, useEffect } from "react";
import * as THREE from "three";
import Stage from "./Stage";
import Avatar from "./Avatar";
import ParticleEffect from "./ParticleEffect";
import Portal from "./Portal";
import DecoTree from "./DecoTree";
import { useKeyboard } from "@/hooks/useKeyboard";

interface Player {
  id: string;
  userId?: string;
  name: string;
  color: string;
  position: { x: number; y: number; z: number };
  rotation: number;
  isMoving?: boolean;
  room: string;
  chatMessage?: string | null;
  danceState?: number;
}

interface SceneProps {
  videoUrl: string;
  volume: number;
  isPlaying: boolean;
  socket: any;
  players: Record<string, Player>;
  myPlayerInfo: Player | null;
  currentRoom: string;
  onPortalTrigger: (targetRoom: string) => void;
  localDanceState: number;
  setLocalDanceState: (val: number) => void;
  showEnded?: boolean;
  liveVideoElement?: HTMLVideoElement | null;
  onClickAvatar?: (userId: string, name: string) => void;
}

const PORTAL_SPOTS: Record<string, { targetRoom: string; x: number; z: number }[]> = {
  Lobby: [
    { targetRoom: "Sahara", x: -4, z: -2 },
    { targetRoom: "Outdoor", x: 0, z: -4 },
    { targetRoom: "Oasis", x: 4, z: -2 },
  ],
  Sahara: [{ targetRoom: "Lobby", x: 0, z: 8 }],
  Outdoor: [{ targetRoom: "Lobby", x: 0, z: 8 }],
  Oasis: [{ targetRoom: "Lobby", x: 0, z: 8 }],
};

// 배경 로우폴리 산
function BackgroundMountain({ position, scale, color }: { position: [number, number, number]; scale: [number, number, number]; color: string }) {
  return (
    <mesh position={position} scale={scale} castShadow receiveShadow>
      <coneGeometry args={[1, 2, 4]} />
      <meshStandardMaterial color={color} flatShading roughness={0.8} metalness={0.1} />
    </mesh>
  );
}

// 오아시스 야자수 데코
function DecoPalmTree({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.12, 0.18, 2.4, 8]} />
        <meshStandardMaterial color="#362925" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 2.4, 0]}>
        <boxGeometry args={[1.5, 0.15, 0.4]} />
        <meshStandardMaterial color="#00ff66" roughness={0.7} flatShading />
      </mesh>
      <mesh position={[0, 2.4, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[1.5, 0.15, 0.4]} />
        <meshStandardMaterial color="#00ff66" roughness={0.7} flatShading />
      </mesh>
      <mesh position={[0, 2.4, 0]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[1.2, 0.15, 0.35]} />
        <meshStandardMaterial color="#00e55b" roughness={0.7} flatShading />
      </mesh>
      <mesh position={[0, 2.4, 0]} rotation={[0, -Math.PI / 4, 0]}>
        <boxGeometry args={[1.2, 0.15, 0.35]} />
        <meshStandardMaterial color="#00e55b" roughness={0.7} flatShading />
      </mesh>
    </group>
  );
}

// 로비 중앙 회전 조형물
function LobbyMonument() {
  const crystalRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const time = state.clock.getElapsedTime();
    if (crystalRef.current) {
      crystalRef.current.rotation.y = time * 0.8;
      crystalRef.current.rotation.x = time * 0.4;
      crystalRef.current.position.y = 1.6 + Math.sin(time * 2.0) * 0.12;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[2, 0.4, 2]} />
        <meshStandardMaterial color="#110d24" roughness={0.6} metalness={0.4} flatShading />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[1.6, 0.2, 1.6]} />
        <meshStandardMaterial color="#bd00ff" emissive="#bd00ff" emissiveIntensity={0.2} />
      </mesh>
      <mesh ref={crystalRef} position={[0, 1.6, 0]} castShadow>
        <octahedronGeometry args={[0.5]} />
        <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={0.6} roughness={0.1} metalness={0.9} />
      </mesh>
    </group>
  );
}

// 로컬 플레이어 물리 컨트롤러
interface LocalControllerProps {
  socket: any;
  myPlayerInfo: Player | null;
  onLocalJump: (pos: [number, number, number], color: string) => void;
  currentRoom: string;
  onPortalTrigger: (targetRoom: string) => void;
  localDanceState: number;
  setLocalDanceState: (val: number) => void;
}

function LocalController({
  socket,
  myPlayerInfo,
  onLocalJump,
  currentRoom,
  onPortalTrigger,
  localDanceState,
  setLocalDanceState,
}: LocalControllerProps) {
  const keyboard = useKeyboard();
  
  const pos = useRef(new THREE.Vector3(0, 0, 5));
  const vel = useRef(new THREE.Vector3(0, 0, 0));
  const rotY = useRef(0);
  const isGrounded = useRef(true);
  const myAvatarRef = useRef<THREE.Group>(null);
  
  const hasTriggeredPortal = useRef(false);

  useEffect(() => {
    if (myPlayerInfo) {
      pos.current.set(myPlayerInfo.position.x, myPlayerInfo.position.y, myPlayerInfo.position.z);
      rotY.current = myPlayerInfo.rotation;
      vel.current.set(0, 0, 0);
      isGrounded.current = true;
      hasTriggeredPortal.current = false;
    }
  }, [myPlayerInfo?.room, myPlayerInfo?.id]);

  useFrame((state, delta) => {
    if (!myPlayerInfo || !myAvatarRef.current) return;

    const dt = Math.min(delta, 0.1);
    
    // 1. 방향 입력 계산
    let moveX = 0;
    let moveZ = 0;
    const speed = 4.0;

    if (keyboard.forward) moveZ -= 1;
    if (keyboard.backward) moveZ += 1;
    if (keyboard.left) moveX -= 1;
    if (keyboard.right) moveX += 1;

    let isMoving = false;
    
    if (moveX !== 0 || moveZ !== 0) {
      const length = Math.sqrt(moveX * moveX + moveZ * moveZ);
      const dx = (moveX / length) * speed;
      const dz = (moveZ / length) * speed;

      pos.current.x += dx * dt;
      pos.current.z += dz * dt;
      
      rotY.current = Math.atan2(dx, dz);
      isMoving = true;
    }

    // 1.5. 단축키 감지 및 이동 시 댄스 리셋
    if (keyboard.digit1) {
      setLocalDanceState(1);
    } else if (keyboard.digit2) {
      setLocalDanceState(2);
    } else if (keyboard.digit3) {
      setLocalDanceState(3);
    } else if (keyboard.digit0) {
      setLocalDanceState(0);
    }

    if (isMoving && localDanceState !== 0) {
      setLocalDanceState(0);
    }

    // 2. 맵 경계 제한
    pos.current.x = Math.max(-12, Math.min(12, pos.current.x));
    pos.current.z = Math.max(-1, Math.min(14, pos.current.z));

    // 3. 중력 및 점프 연산
    const gravity = 14.0;
    if (isGrounded.current) {
      vel.current.y = 0;
      pos.current.y = 0;

      if (keyboard.jump) {
        vel.current.y = 5.5;
        isGrounded.current = false;
        
        if (socket) {
          socket.emit("jump");
        }
        onLocalJump([pos.current.x, pos.current.y, pos.current.z], myPlayerInfo.color);
      }
    } else {
      vel.current.y -= gravity * dt;
      pos.current.y += vel.current.y * dt;

      if (pos.current.y <= 0) {
        pos.current.y = 0;
        vel.current.y = 0;
        isGrounded.current = true;
      }
    }

    // 4. 로컬 아바타 3D Mesh 위치 동기화
    myAvatarRef.current.position.copy(pos.current);
    myAvatarRef.current.rotation.y = rotY.current;

    // 5. 실시간 포탈 충돌 체크
    if (!hasTriggeredPortal.current) {
      const spots = PORTAL_SPOTS[currentRoom] || [];
      for (const portal of spots) {
        const dist = Math.sqrt(
          Math.pow(pos.current.x - portal.x, 2) + Math.pow(pos.current.z - portal.z, 2)
        );
        if (dist <= 1.1) {
          hasTriggeredPortal.current = true;
          onPortalTrigger(portal.targetRoom);
          break;
        }
      }
    }

    // 6. 소켓 서버에 내 움직임 전송 (danceState 포함)
    if (socket) {
      socket.emit("move", {
        position: { x: pos.current.x, y: pos.current.y, z: pos.current.z },
        rotation: rotY.current,
        isMoving: isMoving,
        danceState: localDanceState,
      });
    }
  });

  if (!myPlayerInfo) return null;

  return (
    <group ref={myAvatarRef}>
      <Avatar
        color={myPlayerInfo.color}
        isMoving={keyboard.forward || keyboard.backward || keyboard.left || keyboard.right}
        name={`${myPlayerInfo.name} (YOU)`}
        chatMessage={myPlayerInfo.chatMessage}
        danceState={localDanceState}
      />
    </group>
  );
}

export default function Scene({
  videoUrl,
  volume,
  isPlaying,
  socket,
  players,
  myPlayerInfo,
  currentRoom,
  onPortalTrigger,
  localDanceState,
  setLocalDanceState,
  showEnded = false,
  liveVideoElement = null,
  onClickAvatar,
}: SceneProps) {
  interface JumpEffect {
    id: number;
    position: [number, number, number];
    color: string;
  }
  const [particleEffects, setParticleEffects] = useState<JumpEffect[]>([]);

  // 낮/밤 상태 판정
  const isDaytime = currentRoom === "Lobby" || currentRoom === "Outdoor";

  const triggerJumpEffect = (pos: [number, number, number], color: string) => {
    setParticleEffects((prev) => [
      ...prev,
      { id: Date.now() + Math.random(), position: pos, color },
    ]);
  };

  useEffect(() => {
    if (!socket) return;

    const handlePlayerJumped = (data: { id: string; position: { x: number; y: number; z: number } }) => {
      const remotePlayer = players[data.id];
      if (remotePlayer && data.id !== socket.id) {
        triggerJumpEffect([data.position.x, data.position.y, data.position.z], remotePlayer.color);
      }
    };

    socket.on("playerJumped", handlePlayerJumped);
    return () => {
      socket.off("playerJumped", handlePlayerJumped);
    };
  }, [socket, players]);

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <Canvas
        shadows
        camera={{ position: [0, 4, 11], fov: 60 }}
        gl={{ antialias: true }}
      >
        {/* 낮과 밤에 따라 배경색과 안개, 하늘 분기 렌더링 */}
        {isDaytime ? (
          <>
            <color attach="background" args={["#a0e2f8"]} />
            <fog attach="fog" args={["#a0e2f8", 15, 35]} />
            <Sky sunPosition={[100, 30, 100]} inclination={0} azimuth={0.25} />
          </>
        ) : (
          <>
            <color attach="background" args={["#06030c"]} />
            <fog attach="fog" args={["#06030c", 10, 30]} />
            <Stars radius={100} depth={50} count={3000} factor={4} saturation={0.5} fade speed={1} />
          </>
        )}

        {/* 조명도 낮/밤에 따라 밝기 조절 */}
        {isDaytime ? (
          <>
            <ambientLight intensity={0.65} />
            <directionalLight
              castShadow
              position={[8, 20, 8]}
              intensity={0.9}
              shadow-mapSize-width={1024}
              shadow-mapSize-height={1024}
            />
          </>
        ) : (
          <>
            <ambientLight intensity={0.2} />
            <directionalLight
              castShadow
              position={[5, 15, 5]}
              intensity={0.6}
              shadow-mapSize-width={1024}
              shadow-mapSize-height={1024}
            />
          </>
        )}

        {/* 룸별 조명 상세 */}
        {currentRoom === "Lobby" && (
          <>
            <pointLight position={[0, 4, 0]} color="#bd00ff" intensity={1.5} distance={10} />
            <pointLight position={[-4, 3, -2]} color="#ff007a" intensity={1.2} distance={8} />
            <pointLight position={[4, 3, -2]} color="#00ff66" intensity={1.2} distance={8} />
          </>
        )}
        {currentRoom === "Sahara" && (
          <>
            <pointLight position={[-6, 4, -2]} color="#ff007a" intensity={3.5} distance={15} />
            <pointLight position={[6, 4, -2]} color="#bd00ff" intensity={3.5} distance={15} />
            <spotLight position={[0, 8, 2]} angle={0.6} penumbra={0.5} intensity={2.5} color="#ff007a" castShadow />
          </>
        )}
        {currentRoom === "Outdoor" && (
          <>
            {/* 낮은 전반적으로 밝으므로 포인트 조명 강도를 약간 낮춰 입체감만 부여 */}
            <pointLight position={[-6, 4, -2]} color="#00f0ff" intensity={2.0} distance={15} />
            <pointLight position={[6, 4, -2]} color="#0066ff" intensity={2.0} distance={15} />
          </>
        )}
        {currentRoom === "Oasis" && (
          <>
            <pointLight position={[-6, 4, -2]} color="#00ff66" intensity={3.5} distance={15} />
            <pointLight position={[6, 4, -2]} color="#ff9900" intensity={3.5} distance={15} />
            <spotLight position={[0, 8, 2]} angle={0.6} penumbra={0.5} intensity={2.5} color="#00ff66" castShadow />
          </>
        )}

        <Suspense fallback={null}>
          {/* 지면 (낮에는 푸르른 야외 잔디밭, 밤에는 다크 플로어) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
            <planeGeometry args={[100, 100]} />
            <meshStandardMaterial
              color={isDaytime ? "#487e4c" : "#0b0816"}
              roughness={isDaytime ? 0.98 : 0.95}
              flatShading
            />
          </mesh>
          
          {/* 지면 격자 색상 */}
          {currentRoom === "Lobby" && <gridHelper args={[60, 60, "#3d7e43", "#3a6d3c"]} position={[0, 0, 0]} />}
          {currentRoom === "Sahara" && <gridHelper args={[60, 60, "#ff007a", "#220815"]} position={[0, 0, 0]} />}
          {currentRoom === "Outdoor" && <gridHelper args={[60, 60, "#386b3d", "#36603a"]} position={[0, 0, 0]} />}
          {currentRoom === "Oasis" && <gridHelper args={[60, 60, "#00ff66", "#071c11"]} position={[0, 0, 0]} />}

          {/* ==================== 씬 오브젝트 조건부 렌더링 ==================== */}

          {/* 1) 로비 광장 씬 (낮 / 야외 공원) */}
          {currentRoom === "Lobby" && (
            <>
              <LobbyMonument />
              <Portal position={[-4, 0, -2]} color="#ff007a" label="SAHARA STAGE" targetRoom="Sahara" />
              <Portal position={[0, 0, -4]} color="#00f0ff" label="OUTDOOR STAGE" targetRoom="Outdoor" />
              <Portal position={[4, 0, -2]} color="#00ff66" label="OASIS STAGE" targetRoom="Oasis" />
              
              {/* 로비 외곽 복셀 나무 숲 배치 */}
              <DecoTree position={[-8, 0, -7]} type="oak" />
              <DecoTree position={[8, 0, -7]} type="oak" />
              <DecoTree position={[-6, 0, -11]} type="pine" />
              <DecoTree position={[6, 0, -11]} type="pine" />
              <DecoTree position={[-10, 0, 1]} type="oak" />
              <DecoTree position={[10, 0, 1]} type="oak" />
              <DecoTree position={[0, 0, -13]} type="pine" />

              <BackgroundMountain position={[-20, 0, -22]} scale={[12, 18, 12]} color="#365e3a" />
              <BackgroundMountain position={[20, 0, -25]} scale={[14, 22, 14]} color="#315535" />
            </>
          )}

          {/* 2) Sahara 무대 씬 (밤 / EDM 사막) */}
          {currentRoom === "Sahara" && (
            <>
              <Stage position={[0, 0, -3]} videoUrl={videoUrl} isPlaying={isPlaying} volume={volume} showEnded={showEnded} liveVideoElement={liveVideoElement} />
              <Portal position={[0, 0, 8]} color="#bd00ff" label="RETURN TO LOBBY" targetRoom="Lobby" />
              <BackgroundMountain position={[-15, 0, -15]} scale={[8, 12, 8]} color="#170617" />
              <BackgroundMountain position={[15, 0, -18]} scale={[10, 15, 10]} color="#1a071f" />
            </>
          )}

          {/* 3) Outdoor 무대 씬 (낮 / 야외공원 록 콘서트) */}
          {currentRoom === "Outdoor" && (
            <>
              <Stage position={[0, 0, -3]} videoUrl={videoUrl} isPlaying={isPlaying} volume={volume} showEnded={showEnded} liveVideoElement={liveVideoElement} />
              <Portal position={[0, 0, 8]} color="#0077ff" label="RETURN TO LOBBY" targetRoom="Lobby" />
              
              {/* 공원 록 무대 외곽 복셀 나무 배치 */}
              <DecoTree position={[-9, 0, -5]} type="pine" />
              <DecoTree position={[9, 0, -5]} type="pine" />
              <DecoTree position={[-8, 0, 1]} type="oak" />
              <DecoTree position={[8, 0, 1]} type="oak" />
              <DecoTree position={[-6, 0, 6]} type="oak" />
              <DecoTree position={[6, 0, 6]} type="oak" />
              <DecoTree position={[-11, 0, -9]} type="pine" />
              <DecoTree position={[11, 0, -9]} type="pine" />

              <BackgroundMountain position={[-20, 0, -22]} scale={[12, 18, 12]} color="#365e3a" />
              <BackgroundMountain position={[20, 0, -25]} scale={[14, 22, 14]} color="#315535" />
            </>
          )}

          {/* 4) Oasis 무대 씬 (밤 / 트로피컬 네온 라운지) */}
          {currentRoom === "Oasis" && (
            <>
              <Stage position={[0, 0, -3]} videoUrl={videoUrl} isPlaying={isPlaying} volume={volume} showEnded={showEnded} liveVideoElement={liveVideoElement} />
              <Portal position={[0, 0, 8]} color="#00ff66" label="RETURN TO LOBBY" targetRoom="Lobby" />
              <DecoPalmTree position={[-8, 0, -2]} />
              <DecoPalmTree position={[8, 0, -2]} />
              <DecoPalmTree position={[-6, 0, 5]} />
              <DecoPalmTree position={[6, 0, 5]} />
              <BackgroundMountain position={[-15, 0, -15]} scale={[8, 12, 8]} color="#06170f" />
              <BackgroundMountain position={[15, 0, -18]} scale={[10, 15, 10]} color="#081e13" />
            </>
          )}

          {/* ================================================================= */}

          {/* 내 캐릭터 제어 */}
          <LocalController
            socket={socket}
            myPlayerInfo={myPlayerInfo}
            onLocalJump={triggerJumpEffect}
            currentRoom={currentRoom}
            onPortalTrigger={onPortalTrigger}
            localDanceState={localDanceState}
            setLocalDanceState={setLocalDanceState}
          />

          {/* 다른 플레이어 아바타 렌더링 (말풍선 프롭 chatMessage 탑재) */}
          {Object.values(players).map((p) => {
            if (myPlayerInfo && p.id === myPlayerInfo.id) return null;
            if (p.room !== currentRoom) return null;
            
            return (
              <Avatar
                key={p.id}
                color={p.color}
                isMoving={!!p.isMoving}
                name={p.name}
                position={[p.position.x, p.position.y, p.position.z]}
                rotationY={p.rotation}
                chatMessage={p.chatMessage}
                danceState={p.danceState || 0}
                userId={p.userId}
                onClickAvatar={onClickAvatar}
              />
            );
          })}

          {/* 점프 파티클 */}
          {particleEffects.map((effect) => (
            <ParticleEffect
              key={effect.id}
              position={effect.position}
              color={effect.color}
              onComplete={() => {
                setParticleEffects((prev) => prev.filter((e) => e.id !== effect.id));
              }}
            />
          ))}
        </Suspense>

        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          maxPolarAngle={Math.PI / 2 - 0.05}
          minDistance={3}
          maxDistance={22}
        />
      </Canvas>
    </div>
  );
}

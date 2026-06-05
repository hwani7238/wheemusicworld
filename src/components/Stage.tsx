"use client";

import { useEffect } from "react";
import { useVideoTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";

interface StageProps {
  position: [number, number, number];
  videoUrl: string;
  isPlaying: boolean;
  volume: number;
}

export default function Stage({ position, videoUrl, isPlaying, volume }: StageProps) {
  // Drei의 useVideoTexture를 사용해 텍스처를 안전하게 상시 로딩합니다.
  const texture = useVideoTexture(videoUrl, {
    unsuspend: "loadedmetadata",
    muted: false,
    loop: true,
    playsInline: true,
    crossOrigin: "anonymous",
  });

  // 비디오 재생 및 일시정지 상태 제어
  useEffect(() => {
    if (!texture || !texture.image) return;
    const video = texture.image as HTMLVideoElement;

    if (isPlaying) {
      video.play().catch((err) => {
        console.warn("Video playback was interrupted or failed", err);
      });
    } else {
      video.pause();
    }
  }, [texture, isPlaying]);

  // 비디오 볼륨 제어
  useEffect(() => {
    if (!texture || !texture.image) return;
    const video = texture.image as HTMLVideoElement;
    video.volume = volume;
  }, [texture, volume]);

  // 매 프레임마다 비디오 텍스처 업데이트 플래그를 강제 활성화해 WebGL 프레임 누락을 방지합니다.
  useFrame(() => {
    if (texture) {
      texture.needsUpdate = true;
    }
  });

  return (
    <group position={position}>
      {/* 1. 메인 무대 바닥 (복셀 스타일) */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[12, 0.4, 6]} />
        <meshStandardMaterial color="#140f28" roughness={0.6} metalness={0.4} flatShading />
      </mesh>

      {/* 2. 무대 뒷벽 백드롭 */}
      <mesh position={[0, 2, -2.8]} castShadow>
        <boxGeometry args={[12, 4, 0.4]} />
        <meshStandardMaterial color="#0b0818" roughness={0.8} />
      </mesh>

      {/* 3. 대형 비디오 전광판 프레임 (외곽 베젤) */}
      <mesh position={[0, 2.5, -2.5]}>
        <boxGeometry args={[8.4, 3.4, 0.2]} />
        <meshStandardMaterial color="#1c1c28" roughness={0.5} />
      </mesh>

      {/* 4. 실제 비디오 스크린 (동적 재바인딩 에러를 막기 위해 상시 texture 매핑) */}
      <mesh position={[0, 2.5, -2.39]}>
        <planeGeometry args={[8, 3]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>

      {/* 5. 비디오 미재생 시 스크린을 덮어 가리는 블랙 오버레이 판 및 로고 심볼 */}
      {(!texture || !isPlaying) && (
        <group position={[0, 0, 0]}>
          {/* 가림막 블랙 메쉬 */}
          <mesh position={[0, 2.5, -2.38]}>
            <planeGeometry args={[8.02, 3.02]} />
            <meshBasicMaterial color="#000000" />
          </mesh>

          {/* 로고 장식 */}
          <group position={[0, 2.5, -2.35]}>
            {/* 네온 사이안 원 */}
            <mesh>
              <ringGeometry args={[0.8, 0.83, 32]} />
              <meshBasicMaterial color="#00f0ff" toneMapped={false} />
            </mesh>
            {/* 네온 마젠타 안쪽 마름모 */}
            <mesh rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.5, 0.5, 0.01]} />
              <meshBasicMaterial color="#ff007a" toneMapped={false} />
            </mesh>
            {/* 하단 네온 퍼플 장식 바 */}
            <mesh position={[0, -0.9, 0]}>
              <planeGeometry args={[2, 0.08]} />
              <meshBasicMaterial color="#bd00ff" toneMapped={false} />
            </mesh>
          </group>
        </group>
      )}

      {/* 6. 좌우 대형 스피커 타워 (복셀 스타일) */}
      {/* 왼쪽 스피커 */}
      <group position={[-5.3, 1.8, -1.5]}>
        <mesh castShadow>
          <boxGeometry args={[1.2, 3.2, 1.2]} />
          <meshStandardMaterial color="#1c1635" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.9, 0.61]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 0.05, 16]} />
          <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.61]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 0.05, 16]} />
          <meshStandardMaterial color="#bd00ff" emissive="#bd00ff" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.9, 0.61]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 0.05, 16]} />
          <meshStandardMaterial color="#ff007a" emissive="#ff007a" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
      </group>

      {/* 오른쪽 스피커 */}
      <group position={[5.3, 1.8, -1.5]}>
        <mesh castShadow>
          <boxGeometry args={[1.2, 3.2, 1.2]} />
          <meshStandardMaterial color="#1c1635" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.9, 0.61]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 0.05, 16]} />
          <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.61]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 0.05, 16]} />
          <meshStandardMaterial color="#bd00ff" emissive="#bd00ff" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.9, 0.61]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 0.05, 16]} />
          <meshStandardMaterial color="#ff007a" emissive="#ff007a" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
      </group>

      {/* 7. 천장 조명 트러스 (로우폴리 프레임) */}
      <mesh position={[0, 4.4, -0.5]}>
        <boxGeometry args={[12.5, 0.2, 0.2]} />
        <meshStandardMaterial color="#2c2838" />
      </mesh>
      <mesh position={[-3, 4.25, -0.5]}>
        <boxGeometry args={[0.4, 0.15, 0.4]} />
        <meshStandardMaterial color="#ff007a" emissive="#ff007a" emissiveIntensity={1} />
      </mesh>
      <mesh position={[0, 4.25, -0.5]}>
        <boxGeometry args={[0.4, 0.15, 0.4]} />
        <meshStandardMaterial color="#bd00ff" emissive="#bd00ff" emissiveIntensity={1} />
      </mesh>
      <mesh position={[3, 4.25, -0.5]}>
        <boxGeometry args={[0.4, 0.15, 0.4]} />
        <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={1} />
      </mesh>
    </group>
  );
}

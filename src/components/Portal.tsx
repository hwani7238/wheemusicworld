"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";

interface PortalProps {
  position: [number, number, number];
  color: string;
  label: string;
  targetRoom: string;
}

export default function Portal({ position, color, label, targetRoom }: PortalProps) {
  const ringRef1 = useRef<THREE.Mesh>(null);
  const ringRef2 = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const elapsed = state.clock.getElapsedTime();
    // 차원문 회전 시각 효과
    if (ringRef1.current) {
      ringRef1.current.rotation.z = elapsed * 1.5;
    }
    if (ringRef2.current) {
      ringRef2.current.rotation.y = elapsed * 1.0;
      ringRef2.current.rotation.x = elapsed * 0.5;
    }
  });

  return (
    <group position={position}>
      {/* 포탈 명칭 라벨 */}
      <Html position={[0, 2.4, 0]} center distanceFactor={8} zIndexRange={[100, 0]}>
        <div
          style={{
            background: "rgba(9, 5, 20, 0.85)",
            border: `2px dashed ${color}`,
            borderRadius: "8px",
            padding: "5px 12px",
            fontSize: "10px",
            fontWeight: "bold",
            color: "#fff",
            textShadow: `0 0 5px ${color}`,
            textAlign: "center",
            whiteSpace: "nowrap",
            boxShadow: `0 0 15px rgba(0, 0, 0, 0.8)`,
            pointerEvents: "none",
          }}
        >
          <div style={{ color, letterSpacing: "1px", marginBottom: "1px" }}>{label}</div>
          <div style={{ fontSize: "8px", opacity: 0.6 }}>STEP IN TO ENTER</div>
        </div>
      </Html>

      {/* 1. 좌우 복셀 돌기둥 */}
      <mesh position={[-1.0, 1, 0]} castShadow>
        <boxGeometry args={[0.25, 2, 0.25]} />
        <meshStandardMaterial color="#1a142e" roughness={0.8} />
      </mesh>
      <mesh position={[1.0, 1, 0]} castShadow>
        <boxGeometry args={[0.25, 2, 0.25]} />
        <meshStandardMaterial color="#1a142e" roughness={0.8} />
      </mesh>

      {/* 2. 가로 대들보 */}
      <mesh position={[0, 2.1, 0]} castShadow>
        <boxGeometry args={[2.25, 0.25, 0.25]} />
        <meshStandardMaterial color="#1a142e" roughness={0.8} />
      </mesh>

      {/* 3. 회전하는 외부 차원막 네온 링 */}
      <mesh ref={ringRef1} position={[0, 1, 0]}>
        <torusGeometry args={[0.8, 0.03, 8, 32]} />
        <meshBasicMaterial color={color} toneMapped={false} transparent opacity={0.8} />
      </mesh>

      {/* 4. 회전하는 내부 링 */}
      <mesh ref={ringRef2} position={[0, 1, 0]}>
        <torusGeometry args={[0.62, 0.02, 8, 24]} />
        <meshBasicMaterial color={color} toneMapped={false} transparent opacity={0.5} />
      </mesh>

      {/* 5. 몽환적 실린더 게이트 통로 */}
      <mesh position={[0, 1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 0.08, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.15} toneMapped={false} />
      </mesh>
    </group>
  );
}

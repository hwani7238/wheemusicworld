"use client";

import React from "react";

interface DecoTreeProps {
  position: [number, number, number];
  type?: "pine" | "oak";
}

export default function DecoTree({ position, type = "oak" }: DecoTreeProps) {
  return (
    <group position={position}>
      {/* 1. 나무 몸통/기둥 (갈색) */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <boxGeometry args={[0.25, 1.8, 0.25]} />
        <meshStandardMaterial color="#423021" roughness={0.9} flatShading />
      </mesh>

      {/* 2. 나무 잎사귀 (초록색 복셀 조합) */}
      {type === "pine" ? (
        // 침엽수 (소나무 / 3층 피라미드 레이어)
        <group position={[0, 1.8, 0]}>
          {/* 1층 하단 잎 */}
          <mesh position={[0, 0.3, 0]} castShadow>
            <boxGeometry args={[1.4, 0.4, 1.4]} />
            <meshStandardMaterial color="#22421f" roughness={0.7} flatShading />
          </mesh>
          {/* 2층 중간 잎 */}
          <mesh position={[0, 0.7, 0]} castShadow>
            <boxGeometry args={[1.0, 0.4, 1.0]} />
            <meshStandardMaterial color="#295225" roughness={0.7} flatShading />
          </mesh>
          {/* 3층 상단 잎 */}
          <mesh position={[0, 1.1, 0]} castShadow>
            <boxGeometry args={[0.6, 0.4, 0.6]} />
            <meshStandardMaterial color="#305e2b" roughness={0.7} flatShading />
          </mesh>
        </group>
      ) : (
        // 활엽수 (오크나무 / 둥글둥글한 큐브 조합)
        <group position={[0, 1.8, 0]}>
          {/* 메인 중앙 잎 */}
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[1.1, 1.0, 1.1]} />
            <meshStandardMaterial color="#355c27" roughness={0.8} flatShading />
          </mesh>
          {/* 비대칭적 복셀 장식 잎들 */}
          <mesh position={[-0.4, 0.4, 0.4]} castShadow>
            <boxGeometry args={[0.6, 0.6, 0.6]} />
            <meshStandardMaterial color="#3a632c" roughness={0.8} flatShading />
          </mesh>
          <mesh position={[0.4, 0.6, -0.4]} castShadow>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
            <meshStandardMaterial color="#315724" roughness={0.8} flatShading />
          </mesh>
          <mesh position={[0, 1.0, 0]} castShadow>
            <boxGeometry args={[0.7, 0.4, 0.7]} />
            <meshStandardMaterial color="#406d31" roughness={0.8} flatShading />
          </mesh>
        </group>
      )}
    </group>
  );
}

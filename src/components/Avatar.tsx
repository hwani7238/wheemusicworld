"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";

interface AvatarProps {
  color: string;
  isMoving: boolean;
  name: string;
  position?: [number, number, number];
  rotationY?: number;
  chatMessage?: string | null;
  danceState?: number;
  userId?: string;
  onClickAvatar?: (userId: string, name: string) => void;
}

export default function Avatar({
  color,
  isMoving,
  name,
  position = [0, 0, 0],
  rotationY = 0,
  chatMessage,
  danceState = 0,
  userId = "",
  onClickAvatar,
}: AvatarProps) {
  const headRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const time = state.clock.getElapsedTime();

    // 기본 타겟 값들 (danceState = 0 이며 멈춰있을 때)
    let headRotX = 0, headRotY = 0, headRotZ = 0;
    let bodyRotX = 0, bodyRotY = 0, bodyRotZ = 0;
    let bodyPosY = 0.85, bodyPosX = 0;
    
    let leftArmRotX = 0, leftArmRotY = 0, leftArmRotZ = 0;
    let rightArmRotX = 0, rightArmRotY = 0, rightArmRotZ = 0;
    let leftLegRotX = 0, leftLegRotY = 0, leftLegRotZ = 0;
    let rightLegRotX = 0, rightLegRotY = 0, rightLegRotZ = 0;

    if (isMoving) {
      // 걷기 애니메이션 (움직임이 우선임)
      const speed = 14;
      const angle = Math.sin(time * speed) * 0.5;
      leftArmRotX = angle;
      rightArmRotX = -angle;
      leftLegRotX = -angle;
      rightLegRotX = angle;
    } else if (danceState === 1) {
      // 1. EDM Headbang
      const speed = 20;
      headRotX = Math.sin(time * speed) * 0.4;
      bodyPosY = 0.85 + Math.abs(Math.sin(time * speed)) * 0.06;
      rightArmRotX = -Math.PI / 3 + Math.sin(time * speed) * 0.3;
      leftArmRotX = -Math.PI / 4 + Math.sin(time * speed) * 0.2;
    } else if (danceState === 2) {
      // 2. Twist Dance
      const speed = 10;
      bodyRotY = Math.sin(time * speed) * 0.4;
      headRotY = -Math.sin(time * speed) * 0.25;
      
      leftArmRotZ = -Math.PI / 6 + Math.sin(time * speed) * 0.15;
      rightArmRotZ = Math.PI / 6 - Math.sin(time * speed) * 0.15;
      
      leftArmRotX = Math.sin(time * speed) * 0.3;
      rightArmRotX = -Math.sin(time * speed) * 0.3;
      
      leftLegRotX = Math.sin(time * speed) * 0.25;
      rightLegRotX = -Math.sin(time * speed) * 0.25;
    } else if (danceState === 3) {
      // 3. Wave (야광봉 크게 흔들기)
      const speed = 8;
      // 오른팔을 머리 위로 번쩍 올림 (Z축 회전)
      rightArmRotZ = Math.PI * 0.6 + Math.sin(time * speed) * 0.4;
      rightArmRotX = Math.sin(time * speed * 0.5) * 0.2;
      
      // 왼팔은 옆구리에 가볍게 대기
      leftArmRotZ = -Math.PI / 8;
      leftArmRotX = 0.2;
      
      // 몸통 좌우로 살랑살랑
      bodyPosX = Math.sin(time * speed * 0.5) * 0.05;
      headRotZ = Math.sin(time * speed * 0.5) * 0.1;
    }

    // 부드러운 전환을 위한 Lerp 속도
    const lerpSpeed = 0.15;

    if (headRef.current) {
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, headRotX, lerpSpeed);
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, headRotY, lerpSpeed);
      headRef.current.rotation.z = THREE.MathUtils.lerp(headRef.current.rotation.z, headRotZ, lerpSpeed);
    }
    
    if (bodyRef.current) {
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, bodyRotX, lerpSpeed);
      bodyRef.current.rotation.y = THREE.MathUtils.lerp(bodyRef.current.rotation.y, bodyRotY, lerpSpeed);
      bodyRef.current.rotation.z = THREE.MathUtils.lerp(bodyRef.current.rotation.z, bodyRotZ, lerpSpeed);
      bodyRef.current.position.y = THREE.MathUtils.lerp(bodyRef.current.position.y, bodyPosY, lerpSpeed);
      bodyRef.current.position.x = THREE.MathUtils.lerp(bodyRef.current.position.x, bodyPosX, lerpSpeed);
    }
    
    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, leftArmRotX, lerpSpeed);
      leftArmRef.current.rotation.y = THREE.MathUtils.lerp(leftArmRef.current.rotation.y, leftArmRotY, lerpSpeed);
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, leftArmRotZ, lerpSpeed);
    }
    
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rightArmRotX, lerpSpeed);
      rightArmRef.current.rotation.y = THREE.MathUtils.lerp(rightArmRef.current.rotation.y, rightArmRotY, lerpSpeed);
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, rightArmRotZ, lerpSpeed);
    }
    
    if (leftLegRef.current) {
      leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, leftLegRotX, lerpSpeed);
      leftLegRef.current.rotation.y = THREE.MathUtils.lerp(leftLegRef.current.rotation.y, leftLegRotY, lerpSpeed);
      leftLegRef.current.rotation.z = THREE.MathUtils.lerp(leftLegRef.current.rotation.z, leftLegRotZ, lerpSpeed);
    }
    
    if (rightLegRef.current) {
      rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, rightLegRotX, lerpSpeed);
      rightLegRef.current.rotation.y = THREE.MathUtils.lerp(rightLegRef.current.rotation.y, rightLegRotY, lerpSpeed);
      rightLegRef.current.rotation.z = THREE.MathUtils.lerp(rightLegRef.current.rotation.z, rightLegRotZ, lerpSpeed);
    }
  });

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        if (onClickAvatar && userId) {
          onClickAvatar(userId, name);
        }
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "default";
      }}
    >
      {/* 실시간 채팅 말풍선 (메시지가 있을 때만 노출, 높이를 2.8로 높여 닉네임과 겹침 방지) */}
      {chatMessage && (
        <Html position={[0, 2.8, 0]} center distanceFactor={8} zIndexRange={[120, 0]}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              animation: "fadeInUp 0.2s ease-out forwards",
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                background: "rgba(9, 5, 20, 0.95)",
                border: `2px solid ${color}`,
                borderRadius: "12px",
                padding: "8px 12px",
                fontSize: "12px",
                fontWeight: "bold",
                color: "#fff",
                textShadow: `0 0 5px ${color}`,
                boxShadow: `0 0 15px rgba(0, 0, 0, 0.5)`,
                textAlign: "center",
                minWidth: "100px",
                maxWidth: "180px",
                wordBreak: "break-word",
                whiteSpace: "normal",
                lineHeight: "1.4",
              }}
            >
              {chatMessage}
            </div>
            {/* 말풍선 아래쪽 꼬리 */}
            <div
              style={{
                width: 0,
                height: 0,
                borderLeft: "6px solid transparent",
                borderRight: "6px solid transparent",
                borderTop: `6px solid ${color}`,
                marginTop: "-1px",
              }}
            />
          </div>
        </Html>
      )}

      {/* 닉네임 라벨 */}
      <Html position={[0, 1.95, 0]} center distanceFactor={8} zIndexRange={[100, 0]}>
        <div
          style={{
            background: "rgba(9, 5, 20, 0.8)",
            border: `1px solid ${color}`,
            borderRadius: "6px",
            padding: "3px 8px",
            fontSize: "10px",
            fontWeight: "bold",
            color: "#fff",
            textShadow: `0 0 5px ${color}`,
            whiteSpace: "nowrap",
            boxShadow: `0 0 10px rgba(0, 0, 0, 0.6)`,
            pointerEvents: "none",
          }}
        >
          {name}
        </div>
      </Html>

      {/* 1. 머리 그룹 (머리 + 선글라스) */}
      <group ref={headRef} position={[0, 1.45, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.45, 0.45, 0.45]} />
          <meshStandardMaterial color={color} roughness={0.7} flatShading />
        </mesh>
        
        {/* 힙한 네온 픽셀 선글라스 */}
        <mesh position={[0, 0.05, 0.23]}>
          <boxGeometry args={[0.36, 0.1, 0.05]} />
          <meshBasicMaterial color="#050505" />
        </mesh>
      </group>

      {/* 2. 몸통 */}
      <mesh ref={bodyRef} position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[0.55, 0.7, 0.25]} />
        <meshStandardMaterial color="#1a1c29" roughness={0.8} flatShading />
      </mesh>

      {/* 3. 왼팔 (피벗은 위쪽) */}
      <group position={[-0.38, 1.1, 0]}>
        <mesh ref={leftArmRef} position={[0, -0.25, 0]} castShadow>
          <boxGeometry args={[0.16, 0.55, 0.16]} />
          <meshStandardMaterial color={color} roughness={0.7} flatShading />
        </mesh>
      </group>

      {/* 4. 오른팔 */}
      <group position={[0.38, 1.1, 0]}>
        <mesh ref={rightArmRef} position={[0, -0.25, 0]} castShadow>
          <boxGeometry args={[0.16, 0.55, 0.16]} />
          <meshStandardMaterial color={color} roughness={0.7} flatShading />
          
          {/* 자체 발광 3D 야광봉 (오른손 아래 장착, 앞쪽 비스듬히 위로 뻗음) */}
          <group position={[0, -0.25, 0.05]} rotation={[Math.PI / 3, 0, 0]}>
            {/* 갈색 손잡이 */}
            <mesh position={[0, 0.05, 0]}>
              <boxGeometry args={[0.06, 0.12, 0.06]} />
              <meshStandardMaterial color="#3a2212" roughness={0.8} />
            </mesh>
            {/* 네온 발광 스틱 (플레이어 색상 매칭 및 toneMapped=false로 발광 효과 극대화) */}
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[0.08, 0.28, 0.08]} />
              <meshStandardMaterial 
                color={color} 
                emissive={color} 
                emissiveIntensity={3.5} 
                toneMapped={false}
              />
            </mesh>
          </group>
        </mesh>
      </group>

      {/* 5. 왼다리 */}
      <group position={[-0.18, 0.5, 0]}>
        <mesh ref={leftLegRef} position={[0, -0.25, 0]} castShadow>
          <boxGeometry args={[0.18, 0.55, 0.18]} />
          <meshStandardMaterial color="#10111a" roughness={0.9} flatShading />
        </mesh>
      </group>

      {/* 6. 오른다리 */}
      <group position={[0.18, 0.5, 0]}>
        <mesh ref={rightLegRef} position={[0, -0.25, 0]} castShadow>
          <boxGeometry args={[0.18, 0.55, 0.18]} />
          <meshStandardMaterial color="#10111a" roughness={0.9} flatShading />
        </mesh>
      </group>
    </group>
  );
}

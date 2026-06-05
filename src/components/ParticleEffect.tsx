"use client";

import React, { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface Particle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  size: number;
  life: number;
  maxLife: number;
}

interface ParticleEffectProps {
  position: [number, number, number];
  color: string;
  onComplete: () => void;
}

const PARTICLE_COUNT = 16;

export default function ParticleEffect({ position, color, onComplete }: ParticleEffectProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  // 초기 파티클 배열 생성
  const particles = useMemo(() => {
    const list: Particle[] = [];
    const basePos = new THREE.Vector3(...position);
    // 아바타 발 밑(y=0) 기준 생성
    basePos.y = 0.05;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // 사방 원형 분사 각도
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.0 + Math.random() * 2.0;
      const vx = Math.cos(angle) * speed * 0.6;
      const vz = Math.sin(angle) * speed * 0.6;
      const vy = 2.0 + Math.random() * 3.0; // 수직 분사 속도

      list.push({
        pos: basePos.clone(),
        vel: new THREE.Vector3(vx, vy, vz),
        size: 0.07 + Math.random() * 0.07,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.4, // 0.4 ~ 0.8초 수명
      });
    }
    return list;
  }, [position]);

  useFrame((state, delta) => {
    const tempObject = new THREE.Object3D();
    const gravity = 8.5; // 간단한 가짜 중력 수치
    let allDead = true;

    // 최대 프레임 드롭 대응을 위해 delta 임계치 설정
    const dt = Math.min(delta, 0.1);

    particles.forEach((p, i) => {
      if (p.life < p.maxLife) {
        allDead = false;
        
        // 물리 업데이트
        p.vel.y -= gravity * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.life += dt;

        // 시간에 따라 부드럽게 크기 축소
        const lifeRatio = p.life / p.maxLife;
        const scale = p.size * (1 - lifeRatio);

        // 지면 충돌 시 튀김 방지 바닥 안착
        if (p.pos.y < 0.03) {
          p.pos.y = 0.03;
          p.vel.set(0, 0, 0);
        }

        tempObject.position.copy(p.pos);
        tempObject.scale.set(scale, scale, scale);
        tempObject.updateMatrix();
        
        if (meshRef.current) {
          meshRef.current.setMatrixAt(i, tempObject.matrix);
        }
      } else {
        // 생명이 다한 파티클은 크기 0
        tempObject.scale.set(0, 0, 0);
        tempObject.updateMatrix();
        if (meshRef.current) {
          meshRef.current.setMatrixAt(i, tempObject.matrix);
        }
      }
    });

    if (meshRef.current) {
      meshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (allDead) {
      onComplete();
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[null as any, null as any, PARTICLE_COUNT]}>
      <boxGeometry args={[1, 1, 1]} />
      {/* 쨍한 색감을 위해 meshBasicMaterial의 toneMapped=false 속성 부여 */}
      <meshBasicMaterial color={color} toneMapped={false} transparent opacity={0.9} />
    </instancedMesh>
  );
}

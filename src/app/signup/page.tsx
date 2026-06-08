"use client";

import { useState } from "react";
import Link from "next/link";

const NEON_COLORS = [
  { name: "Neon Pink", hex: "#ff007a" },
  { name: "Neon Cyan", hex: "#00f0ff" },
  { name: "Neon Purple", hex: "#bd00ff" },
  { name: "Neon Green", hex: "#00ff66" },
  { name: "Neon Orange", hex: "#ff9900" },
];

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [selectedColor, setSelectedColor] = useState(NEON_COLORS[0].hex); // 기본값 핑크
  
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !nickname || !selectedColor) {
      setError("모든 필드를 정확하게 입력해 주세요.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setSuccessMsg("");

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          nickname,
          color: selectedColor,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setSuccessMsg("회원가입에 성공했습니다! 3초 후 로그인 페이지로 이동합니다.");
        alert("회원가입 성공! 로그인 페이지로 이동합니다.");
        setTimeout(() => {
          window.location.href = "/login";
        }, 1000);
      } else {
        setError(data.error || "회원가입에 실패했습니다. 다시 시도해 주세요.");
      }
    } catch (err) {
      console.error("Signup request failed:", err);
      setError("회원가입 처리 중 네트워크 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      style={{
        width: "100vw",
        height: "100vh",
        background: "radial-gradient(circle at 30% 70%, #1e1035 0%, #06030c 70%)",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "var(--font-sans)",
      }}
    >
      {/* 백그라운드 블러 구체 */}
      <div
        style={{
          position: "absolute",
          width: "350px",
          height: "350px",
          borderRadius: "50%",
          background: "var(--neon-pink)",
          opacity: 0.08,
          filter: "blur(90px)",
          bottom: "20%",
          left: "25%",
        }}
      />

      <div
        className="glass"
        style={{
          padding: "36px",
          borderRadius: "16px",
          maxWidth: "420px",
          width: "90%",
          boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.4)",
          zIndex: 1,
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <h1
            className="glow-pink"
            style={{
              fontSize: "24px",
              fontWeight: "900",
              color: "var(--neon-pink)",
              letterSpacing: "3px",
              textTransform: "uppercase",
              marginBottom: "8px",
            }}
          >
            SIGN UP
          </h1>
          <p style={{ fontSize: "12px", color: "#888" }}>
            아바타 고유 닉네임과 네온 컬러를 지정하여 가입하세요!
          </p>
        </div>

        {error && (
          <div
            style={{
              background: "rgba(255, 0, 122, 0.1)",
              border: "1px solid var(--neon-pink)",
              borderRadius: "6px",
              padding: "10px 12px",
              fontSize: "12px",
              color: "var(--neon-pink)",
              marginBottom: "16px",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {successMsg && (
          <div
            style={{
              background: "rgba(0, 240, 255, 0.1)",
              border: "1px solid var(--neon-cyan)",
              borderRadius: "6px",
              padding: "10px 12px",
              fontSize: "12px",
              color: "var(--neon-cyan)",
              marginBottom: "16px",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            ✓ {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label style={{ fontSize: "11px", color: "#aaa", fontWeight: "bold", letterSpacing: "0.5px" }}>
              EMAIL ADDRESS
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@email.com"
              disabled={isSubmitting}
              style={{
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid var(--glass-border)",
                background: "rgba(0, 0, 0, 0.5)",
                color: "#fff",
                fontSize: "13px",
                outline: "none",
                transition: "border-color 0.3s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--neon-pink)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--glass-border)")}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label style={{ fontSize: "11px", color: "#aaa", fontWeight: "bold", letterSpacing: "0.5px" }}>
              AVATAR NICKNAME
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="멋진_페스티벌_이름"
              maxLength={15}
              disabled={isSubmitting}
              style={{
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid var(--glass-border)",
                background: "rgba(0, 0, 0, 0.5)",
                color: "#fff",
                fontSize: "13px",
                outline: "none",
                transition: "border-color 0.3s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--neon-pink)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--glass-border)")}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label style={{ fontSize: "11px", color: "#aaa", fontWeight: "bold", letterSpacing: "0.5px" }}>
              PASSWORD
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="최소 4자 이상"
              disabled={isSubmitting}
              style={{
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid var(--glass-border)",
                background: "rgba(0, 0, 0, 0.5)",
                color: "#fff",
                fontSize: "13px",
                outline: "none",
                transition: "border-color 0.3s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--neon-pink)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--glass-border)")}
            />
          </div>

          {/* 힙한 고유 아바타 네온 컬러 피커 */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
            <label style={{ fontSize: "11px", color: "#aaa", fontWeight: "bold", letterSpacing: "0.5px" }}>
              AVATAR NEON COLOR
            </label>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
              {NEON_COLORS.map((color) => {
                const isActive = selectedColor === color.hex;
                return (
                  <button
                    key={color.hex}
                    type="button"
                    onClick={() => setSelectedColor(color.hex)}
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      backgroundColor: color.hex,
                      border: isActive ? "2.5px solid #fff" : "1px solid rgba(255,255,255,0.2)",
                      cursor: "pointer",
                      boxShadow: isActive
                        ? `0 0 15px ${color.hex}`
                        : "0 0 4px rgba(0, 0, 0, 0.4)",
                      transition: "all 0.2s ease-in-out",
                      transform: isActive ? "scale(1.15)" : "scale(1)",
                    }}
                    title={color.name}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              padding: "14px",
              borderRadius: "8px",
              border: "none",
              background: "var(--neon-pink)",
              color: "#fff",
              fontWeight: "bold",
              fontSize: "14px",
              cursor: isSubmitting ? "not-allowed" : "pointer",
              boxShadow: "0 0 12px rgba(255, 0, 122, 0.3)",
              transition: "transform 0.2s",
              marginTop: "12px",
            }}
            onMouseEnter={(e) => {
              if (!isSubmitting) e.currentTarget.style.transform = "scale(1.02)";
            }}
            onMouseLeave={(e) => {
              if (!isSubmitting) e.currentTarget.style.transform = "scale(1)";
            }}
          >
            {isSubmitting ? "SIGNING UP..." : "CREATE ACCOUNT"}
          </button>
        </form>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: "24px",
            fontSize: "11px",
          }}
        >
          <Link href="/" style={{ color: "#aaa", textDecoration: "none" }}>
            🏠 Main Lobby
          </Link>
          <span style={{ color: "#444" }}>|</span>
          <Link href="/login" style={{ color: "var(--neon-cyan)", textDecoration: "none", fontWeight: "bold" }}>
            Already have account?
          </Link>
        </div>
      </div>
    </main>
  );
}

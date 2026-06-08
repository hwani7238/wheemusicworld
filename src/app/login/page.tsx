"use client";

import { useState } from "react";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("이메일과 비밀번호를 모두 입력해 주세요.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        alert("로그인에 성공했습니다!");
        window.location.href = "/party?roomId=lobby"; // 3D 공용 로비 광장으로 즉시 이동
      } else {
        setError(data.error || "이메일 또는 비밀번호가 틀렸습니다.");
      }
    } catch (err) {
      console.error("Login request failed:", err);
      setError("로그인 처리 중 네트워크 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      style={{
        width: "100vw",
        height: "100vh",
        background: "radial-gradient(circle at 70% 30%, #1e1035 0%, #06030c 70%)",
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
          background: "var(--neon-cyan)",
          opacity: 0.08,
          filter: "blur(90px)",
          top: "20%",
          right: "25%",
        }}
      />

      <div
        className="glass"
        style={{
          padding: "36px",
          borderRadius: "16px",
          maxWidth: "400px",
          width: "90%",
          boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.4)",
          zIndex: 1,
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "28px" }}>
          <h1
            className="glow-cyan"
            style={{
              fontSize: "24px",
              fontWeight: "900",
              color: "var(--neon-cyan)",
              letterSpacing: "3px",
              textTransform: "uppercase",
              marginBottom: "8px",
            }}
          >
            SIGN IN
          </h1>
          <p style={{ fontSize: "12px", color: "#888" }}>
            계정에 로그인하고 파티룸에 입장하세요!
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
              marginBottom: "20px",
              textAlign: "center",
              fontWeight: "bold",
              textShadow: "0 0 4px rgba(255, 0, 122, 0.2)",
            }}
          >
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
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
                padding: "12px",
                borderRadius: "8px",
                border: "1px solid var(--glass-border)",
                background: "rgba(0, 0, 0, 0.5)",
                color: "#fff",
                fontSize: "13px",
                outline: "none",
                transition: "border-color 0.3s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--neon-cyan)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--glass-border)")}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ fontSize: "11px", color: "#aaa", fontWeight: "bold", letterSpacing: "0.5px" }}>
              PASSWORD
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={isSubmitting}
              style={{
                padding: "12px",
                borderRadius: "8px",
                border: "1px solid var(--glass-border)",
                background: "rgba(0, 0, 0, 0.5)",
                color: "#fff",
                fontSize: "13px",
                outline: "none",
                transition: "border-color 0.3s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--neon-cyan)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--glass-border)")}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              padding: "14px",
              borderRadius: "8px",
              border: "none",
              background: "var(--neon-cyan)",
              color: "#06030c",
              fontWeight: "bold",
              fontSize: "14px",
              cursor: isSubmitting ? "not-allowed" : "pointer",
              boxShadow: "0 0 12px rgba(0, 240, 255, 0.3)",
              transition: "transform 0.2s",
              marginTop: "8px",
            }}
            onMouseEnter={(e) => {
              if (!isSubmitting) e.currentTarget.style.transform = "scale(1.02)";
            }}
            onMouseLeave={(e) => {
              if (!isSubmitting) e.currentTarget.style.transform = "scale(1)";
            }}
          >
            {isSubmitting ? "SIGNING IN..." : "SIGN IN"}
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
          <Link href="/signup" style={{ color: "var(--neon-pink)", textDecoration: "none", fontWeight: "bold" }}>
            Create Account
          </Link>
        </div>
      </div>
    </main>
  );
}

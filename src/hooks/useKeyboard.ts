import { useEffect, useState } from "react";

export interface KeyboardState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  digit1: boolean;
  digit2: boolean;
  digit3: boolean;
  digit0: boolean;
}

export function useKeyboard(): KeyboardState {
  const [movement, setMovement] = useState<KeyboardState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    jump: false,
    digit1: false,
    digit2: false,
    digit3: false,
    digit0: false,
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 폼 입력 중에는 키보드 움직임을 감지하지 않음
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }

      let key = "";
      switch (e.code) {
        case "KeyW":
        case "ArrowUp":
          key = "forward";
          break;
        case "KeyS":
        case "ArrowDown":
          key = "backward";
          break;
        case "KeyA":
        case "ArrowLeft":
          key = "left";
          break;
        case "KeyD":
        case "ArrowRight":
          key = "right";
          break;
        case "Space":
          key = "jump";
          break;
        case "Digit1":
        case "Numpad1":
          key = "digit1";
          break;
        case "Digit2":
        case "Numpad2":
          key = "digit2";
          break;
        case "Digit3":
        case "Numpad3":
          key = "digit3";
          break;
        case "Digit0":
        case "Numpad0":
          key = "digit0";
          break;
      }
      if (key) {
        // 스페이스바 브라우저 기본 스크롤 동작 방지
        if (key === "jump") {
          e.preventDefault();
        }
        setMovement((prev) => ({ ...prev, [key]: true }));
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      let key = "";
      switch (e.code) {
        case "KeyW":
        case "ArrowUp":
          key = "forward";
          break;
        case "KeyS":
        case "ArrowDown":
          key = "backward";
          break;
        case "KeyA":
        case "ArrowLeft":
          key = "left";
          break;
        case "KeyD":
        case "ArrowRight":
          key = "right";
          break;
        case "Space":
          key = "jump";
          break;
        case "Digit1":
        case "Numpad1":
          key = "digit1";
          break;
        case "Digit2":
        case "Numpad2":
          key = "digit2";
          break;
        case "Digit3":
        case "Numpad3":
          key = "digit3";
          break;
        case "Digit0":
        case "Numpad0":
          key = "digit0";
          break;
      }
      if (key) {
        setMovement((prev) => ({ ...prev, [key]: false }));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  return movement;
}


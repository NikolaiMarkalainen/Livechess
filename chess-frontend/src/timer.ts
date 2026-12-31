import type { ISides } from "./types";

let timerInterval: number | undefined;
const timeLeft: Record<ISides, number> = { white: 0, black: 0 };

export const setTimers = (seconds: number) => {
  timeLeft.white = seconds;
  timeLeft.black = seconds;
};

export const stopTimer = () => clearInterval(timerInterval);

export const formatTime = (totalSeconds: number): string => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const milliseconds = Math.floor((totalSeconds % 1) * 100);

  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  const msms = String(milliseconds).padStart(2, "0");

  return `${mm}:${ss}:${msms}`;
};

// runs the clock of the side whose turn it is
export const countDown = (side: ISides, onTimeout: () => void) => {
  const countdownDiv = document.querySelector(`[data-cside=${side}] #timer`) as HTMLDivElement;
  stopTimer();
  // measure real time, intervals are late or throttled in background tabs
  let last = performance.now();
  timerInterval = setInterval(() => {
    const now = performance.now();
    timeLeft[side] = Math.max(0, timeLeft[side] - (now - last) / 1000);
    last = now;
    countdownDiv.textContent = `⏱️ ${formatTime(timeLeft[side])}`;
    if (timeLeft[side] === 0) {
      stopTimer();
      onTimeout();
    }
  }, 10);
};

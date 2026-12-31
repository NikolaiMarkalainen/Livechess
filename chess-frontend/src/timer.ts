import type { ISides } from "../../shared/types";

let timerInterval: number | undefined;
const timeLeft: Record<ISides, number> = { white: 0, black: 0 };

export const setTimers = (times: Record<ISides, number>) => {
  timeLeft.white = times.white;
  timeLeft.black = times.black;
  drawTimer("white");
  drawTimer("black");
};

const drawTimer = (side: ISides) => {
  const timer = document.querySelector(`[data-cside=${side}] #timer`) as HTMLDivElement;
  timer.textContent = formatTime(timeLeft[side]);
  timer.classList.toggle("low", timeLeft[side] < LOW_TIME);
};

export const stopTimer = () => clearInterval(timerInterval);

const LOW_TIME = 20;

// 5:00, and tenths when the time is running out 0:09.4
export const formatTime = (totalSeconds: number): string => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(Math.floor(totalSeconds % 60)).padStart(2, "0");
  const tenths = totalSeconds < LOW_TIME ? `.${Math.floor((totalSeconds % 1) * 10)}` : "";
  return `${minutes}:${seconds}${tenths}`;
};

export const setActiveTimer = (side: ISides) => {
  document.querySelectorAll<HTMLElement>("[data-cside]").forEach((bar) => {
    bar.classList.toggle("active", bar.dataset.cside === side);
  });
};

// runs the clock of the side whose turn it is
export const countDown = (side: ISides, onTimeout: () => void) => {
  stopTimer();
  setActiveTimer(side);
  // measure real time, intervals are late or throttled in background tabs
  let last = performance.now();
  timerInterval = setInterval(() => {
    const now = performance.now();
    timeLeft[side] = Math.max(0, timeLeft[side] - (now - last) / 1000);
    last = now;
    drawTimer(side);
    if (timeLeft[side] === 0) {
      stopTimer();
      onTimeout();
    }
  }, 10);
};

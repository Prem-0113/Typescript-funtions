
type Meridiem = "AM" | "PM";
 
// Simple logger for function call tracing in this module
function logCall(name: string, details?: unknown): void {
    try {
        // eslint-disable-next-line no-console
        console.log("[Time]", name, details ?? "");
    } catch {}
}
  
export function pad(number: number, width: number = 2): string {
	logCall("pad", { number, width });
	const numAsString = String(Math.abs(number));
	const sign = number < 0 ? "-" : "";
	return sign + numAsString.padStart(width, "0");
}

export function to12Hour(hours24: number): { hours12: number; meridiem: Meridiem } { 
	logCall("to12Hour", { hours24 });
	const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
	const meridiem: Meridiem = hours24 >= 12 ? "PM" : "AM";
	return { hours12, meridiem };
}

export interface CurrentTimeParts {
	date: Date;
	hours24: number;
	hours12: number;
	minutes: number;
	seconds: number;
	milliseconds: number;
	meridiem: Meridiem;
}

export function getCurrentTimeParts(date: Date = new Date()): CurrentTimeParts {
	logCall("getCurrentTimeParts", { date });
	const hours = date.getHours();
	const minutes = date.getMinutes();
	const seconds = date.getSeconds();
	const milliseconds = date.getMilliseconds();
	const { hours12, meridiem } = to12Hour(hours);
	return {
		date,
		hours24: hours,
		hours12,
		minutes,
		seconds,
		milliseconds,
		meridiem,
	};
}

export interface FormatTimeOptions {
	showSeconds?: boolean;
	use12Hour?: boolean;
}

export function formatTime(
	date: Date = new Date(),
	options: FormatTimeOptions = { showSeconds: true, use12Hour: true }
): string {
	logCall("formatTime", { date, options });
	const { hours24, hours12, minutes, seconds, meridiem } = getCurrentTimeParts(date);
	const showSeconds = options.showSeconds !== false;
	const use12Hour = options.use12Hour !== false;
	const hours = use12Hour ? hours12 : hours24;
	const parts = [pad(hours), pad(minutes)];
	if (showSeconds) parts.push(pad(seconds));
	const time = parts.join(":");
	return use12Hour ? `${time} ${meridiem}` : time;
}

export function formatDate(date: Date = new Date()): string {
	logCall("formatDate", { date });
	const yyyy = date.getFullYear();
	const mm = pad(date.getMonth() + 1);
	const dd = pad(date.getDate());
	return `${yyyy}-${mm}-${dd}`;
}

export function getWorldTime(baseDate: Date = new Date(), timezoneOffsetMinutes: number): Date {
	logCall("getWorldTime", { baseDate, timezoneOffsetMinutes });
	const localOffset = baseDate.getTimezoneOffset();
	const diffMinutes = timezoneOffsetMinutes + localOffset;
	return new Date(baseDate.getTime() + diffMinutes * 60 * 1000);
}

export function startClock(onTick: (now: Date) => void, fps: number = 1): () => void {
	if (typeof onTick !== "function") {
		throw new Error("startClock requires a callback function");
	}
	logCall("startClock:start", { fps });
	const intervalMs = Math.max(1000 / Math.max(1, fps), 16);
	const timerId = setInterval(() => onTick(new Date()), intervalMs);
	return () => {
		logCall("startClock:stop");
		clearInterval(timerId);
	};
}

export interface StopwatchApi {
	start(): void;
	stop(): void;
	reset(): void;
	getElapsedMs(): number;
	isRunning(): boolean;
}

export function createStopwatch(): StopwatchApi {
	logCall("createStopwatch");
	let isRunningInternal = false;
	let startEpochMs = 0;
	let accumulatedMs = 0;

	function start(): void {
		logCall("stopwatch.start");
		if (isRunningInternal) return;
		isRunningInternal = true;
		startEpochMs = Date.now();
	}

	function stop(): void {
		logCall("stopwatch.stop");
		if (!isRunningInternal) return;
		accumulatedMs += Date.now() - startEpochMs;
		isRunningInternal = false;
	}
 
	function reset(): void {
		logCall("stopwatch.reset");
		isRunningInternal = false;
		startEpochMs = 0;
		accumulatedMs = 0;
	}

	function getElapsedMs(): number {
		logCall("stopwatch.getElapsedMs");
		return isRunningInternal ? accumulatedMs + (Date.now() - startEpochMs) : accumulatedMs;
	}

	function isRunning(): boolean {
		logCall("stopwatch.isRunning");
		return isRunningInternal;
	}

	return { start, stop, reset, getElapsedMs, isRunning };
}

export interface CountdownApi {
	start(): void;
	stop(): void;
	reset(newDurationMs?: number): void;
	getRemainingMs(): number;
	isRunning(): boolean;
	onTick(cb: ((remainingMs: number) => void) | null): CountdownApi;
	onDone(cb: (() => void) | null): CountdownApi;
}

export function createCountdown(durationMs: number): CountdownApi {
	logCall("createCountdown", { durationMs });
	let totalMs = Math.max(0, Number(durationMs) || 0);
	let remainingMs = totalMs;
	let running = false;
	let rafId: number | ReturnType<typeof setTimeout> | null = null;
	let lastTs = 0;
	let tickHandler: ((remainingMs: number) => void) | null = null;
	let doneHandler: (() => void) | null = null;

	function onTick(cb: ((remainingMs: number) => void) | null): CountdownApi {
		logCall("countdown.onTick:set", { hasCallback: typeof cb === "function" });
		tickHandler = typeof cb === "function" ? cb : null;
		return api;
	}

	function onDone(cb: (() => void) | null): CountdownApi {
		logCall("countdown.onDone:set", { hasCallback: typeof cb === "function" });
		doneHandler = typeof cb === "function" ? cb : null;
		return api;
	}

	function loop(ts: number): void {
		if (!running) return;
		if (!lastTs) lastTs = ts;
		const delta = ts - lastTs;
		lastTs = ts;
		remainingMs = Math.max(0, remainingMs - delta);
		if (tickHandler) tickHandler(remainingMs);
		if (remainingMs <= 0) {
			running = false;
			rafka();
			if (doneHandler) doneHandler();
			return;
		}
		rafka();
	}

	function rafka(): void {
		// Use rAF if available, otherwise fallback to setTimeout
		if (typeof (globalThis as any).requestAnimationFrame === "function") {
			rafId = (globalThis as any).requestAnimationFrame((t: number) => loop(t));
		} else {
			rafId = setTimeout(() => loop(Date.now()), 16);
		}
	}

	function cancelRaf(): void {
		if (rafId == null) return;
		if (typeof (globalThis as any).cancelAnimationFrame === "function") {
			(globalThis as any).cancelAnimationFrame(rafId);
		} else {
			clearTimeout(rafId as ReturnType<typeof setTimeout>);
		}
		rafId = null;
	}

	function start(): void {
		logCall("countdown.start");
		if (running || remainingMs <= 0) return;
		running = true;
		lastTs = 0;
		rafka();
	}

	function stop(): void {
		logCall("countdown.stop");
		if (!running) return;
		running = false;
		cancelRaf();
	}

	function reset(newDurationMs?: number): void {
		logCall("countdown.reset", { newDurationMs });
		stop();
		if (typeof newDurationMs === "number") totalMs = Math.max(0, newDurationMs);
		remainingMs = totalMs;
	}

	function getRemainingMs(): number {
		logCall("countdown.getRemainingMs");
		return remainingMs;
	}

	function isRunning(): boolean {
		logCall("countdown.isRunning");
		return running;
	}

	const api: CountdownApi = { start, stop, reset, getRemainingMs, isRunning, onTick, onDone };
	return api;
}

export function formatDurationHMS(ms: number): string {
	logCall("formatDurationHMS", { ms });
	const totalSeconds = Math.floor(ms / 1000);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatDurationMS(ms: number): string {
	logCall("formatDurationMS", { ms });
	const totalSeconds = Math.floor(ms / 1000);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${pad(minutes)}:${pad(seconds)}`;
}



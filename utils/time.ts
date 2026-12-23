/** 65 -> "1:05", 3725 -> "1:02:05" */
export const clock = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = String(whole % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

/** 3725 -> "1 hr 2 min", 40 -> "1 min" */
export const roughly = (seconds: number): string => {
  const minutes = Math.max(1, Math.round((seconds || 0) / 60));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} hr${m ? ` ${m} min` : ''}` : `${m} min`;
};

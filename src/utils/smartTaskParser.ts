/**
 * ColdStarter Smart Natural-Language Task & Reminder Parser
 * Zero-dependency, offline-first parser supporting relative days, weekdays,
 * explicit times with smart rollover, relative offsets, #tags, !priorities,
 * conversational prefix stripping, and exact character token indices for inline highlighting.
 */

export type SmartTokenType = "date" | "time" | "offset" | "tag" | "priority";

export interface SmartToken {
  type: SmartTokenType;
  raw: string;
  start: number;
  end: number;
}

export interface ParsedSmartTask {
  rawInput: string;
  cleanTitle: string;
  dueDate: Date | null;
  hasExplicitTime: boolean;
  tags: string[];
  priority: boolean;
  tokens: SmartToken[];
}

interface TimeSpec {
  hour: number;
  minute: number;
  ambiguousMeridiem: boolean;
}

interface MatchCandidate {
  type: SmartTokenType;
  raw: string;
  start: number;
  end: number;
}

const WEEKDAY_MAP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  weds: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6
};

const RELATIVE_DAY_OFFSETS: Record<string, number> = {
  tdy: 0,
  today: 0,
  tonight: 0,
  tmrw: 1,
  tmr: 1,
  tomorrow: 1
};

const PREFIX_PATTERNS: RegExp[] = [
  /^(?:please\s+)?remind\s+me\s+to\s+/i,
  /^(?:please\s+)?remind\s+me\s+about\s+/i,
  /^(?:please\s+)?remind\s+me\s+/i,
  /^reminder\s+to\s+/i,
  /^reminder\s*[:\-]\s*/i,
  /^to\s+/i
];

function overlaps(ranges: Array<[number, number]>, start: number, end: number): boolean {
  for (let i = 0; i < ranges.length; i++) {
    const [rStart, rEnd] = ranges[i];
    if (start < rEnd && end > rStart) {
      return true;
    }
  }
  return false;
}

function claim(
  ranges: Array<[number, number]>,
  tokens: SmartToken[],
  candidate: MatchCandidate
): boolean {
  if (overlaps(ranges, candidate.start, candidate.end)) {
    return false;
  }
  ranges.push([candidate.start, candidate.end]);
  tokens.push(candidate);
  return true;
}

function to24Hour(hour12: number, meridiem: string): number {
  const m = meridiem.toLowerCase();
  if (m === "am") {
    return hour12 === 12 ? 0 : hour12;
  }
  return hour12 === 12 ? 12 : hour12 + 12;
}

function resolveAmbiguousHour(
  hour: number,
  minute: number,
  options: { isTonight: boolean; hasExplicitDate: boolean; baseDate: Date; now: Date }
): { hour: number; rolledToNextDay: boolean } {
  const { isTonight, hasExplicitDate, baseDate, now } = options;

  if (hour === 0 || hour > 12) {
    return { hour, rolledToNextDay: false };
  }

  if (isTonight) {
    if (hour === 12) {
      return { hour: 0, rolledToNextDay: true };
    }
    return { hour: hour + 12, rolledToNextDay: false };
  }

  if (hasExplicitDate) {
    // Heuristic for future/explicit day without AM/PM: 1..6 -> PM, 7..11 -> AM, 12 -> 12 PM
    if (hour >= 1 && hour <= 6) {
      return { hour: hour + 12, rolledToNextDay: false };
    }
    return { hour, rolledToNextDay: false };
  }

  // No explicit date: try AM if hour >= 7 and still in the future today,
  // otherwise try PM if still in the future today, else roll to tomorrow.
  const amCandidate = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    hour === 12 ? 12 : hour,
    minute,
    0,
    0
  );
  if (hour >= 7 && amCandidate.getTime() > now.getTime()) {
    return { hour: hour === 12 ? 12 : hour, rolledToNextDay: false };
  }

  const pmHour = hour === 12 ? 12 : hour + 12;
  const pmCandidate = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    pmHour,
    minute,
    0,
    0
  );
  if (pmCandidate.getTime() > now.getTime()) {
    return { hour: pmHour, rolledToNextDay: false };
  }

  // Both passed today: roll to tomorrow using natural daytime heuristic
  const nextDayHour = hour >= 1 && hour <= 6 ? hour + 12 : hour;
  return { hour: nextDayHour, rolledToNextDay: true };
}

function cleanAndFormatTitle(rawInput: string, tokens: SmartToken[]): string {
  const sorted = [...tokens].sort((a, b) => a.start - b.start);
  let cursor = 0;
  let stripped = "";

  for (const tok of sorted) {
    if (tok.start > cursor) {
      stripped += rawInput.slice(cursor, tok.start);
    }
    stripped += " ";
    cursor = Math.max(cursor, tok.end);
  }
  if (cursor < rawInput.length) {
    stripped += rawInput.slice(cursor);
  }

  // Normalize spaces and stray punctuation left behind around removed tokens
  let title = stripped.replace(/\s+/g, " ").trim();
  title = title.replace(/^[\s,\-:;]+/, "").replace(/[\s,\-:;]+$/, "").trim();

  // Strip conversational prefixes iteratively (e.g., "remind me to ...")
  let changed = true;
  while (changed && title.length > 0) {
    changed = false;
    for (const rx of PREFIX_PATTERNS) {
      const match = rx.exec(title);
      if (match && match[0].length < title.length) {
        const candidate = title.slice(match[0].length).trim();
        if (candidate.length > 0) {
          title = candidate;
          changed = true;
          break;
        }
      }
    }
  }

  // Strip trailing dangling temporal prepositions if a date/time token was extracted
  const hasTemporal = tokens.some(
    t => t.type === "date" || t.type === "time" || t.type === "offset"
  );
  if (hasTemporal) {
    const cleanedEnd = title.replace(/\s+\b(?:at|on|by|for)\b$/i, "").trim();
    if (cleanedEnd.length > 0) {
      title = cleanedEnd;
    }
  }

  title = title.replace(/\s+/g, " ").replace(/^[\s,\-:;]+|[\s,\-:;]+$/g, "").trim();

  if (!title) {
    return "";
  }

  return title.charAt(0).toUpperCase() + title.slice(1);
}

/**
 * Parses a natural-language task string into a structured schedule, clean title,
 * extracted tags/priorities, and exact character-index token metadata for live highlighting.
 */
export function parseSmartTask(input: string, now: Date = new Date()): ParsedSmartTask {
  const rawInput = typeof input === "string" ? input : "";
  const tokens: SmartToken[] = [];
  const usedRanges: Array<[number, number]> = [];
  const tags: string[] = [];
  const tagSet = new Set<string>();
  let priority = false;

  if (!rawInput.trim()) {
    return {
      rawInput,
      cleanTitle: "",
      dueDate: null,
      hasExplicitTime: false,
      tags: [],
      priority: false,
      tokens: []
    };
  }

  // 1. Extract #tags and !priority tokens first (never overlap with dates/times)
  const tagRegex = /(?:^|\s)([#!][a-zA-Z0-9_-]{1,24})(?=$|\s|[,.;!?])/g;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = tagRegex.exec(rawInput)) !== null) {
    const raw = tagMatch[1];
    const start = tagMatch.index + (tagMatch[0].length - raw.length);
    const end = start + raw.length;
    const isPriority = raw.startsWith("!");
    const normalized = raw.toLowerCase();

    if (
      claim(usedRanges, tokens, {
        type: isPriority ? "priority" : "tag",
        raw,
        start,
        end
      })
    ) {
      if (isPriority) {
        priority = true;
      }
      if (!tagSet.has(normalized)) {
        tagSet.add(normalized);
        tags.push(normalized);
      }
    }
  }

  // 2. Relative offsets: "in 15m", "in 20 mins", "in 2h", "in 1hr", "in 1h 30m", "in 2 hours"
  let offsetMs: number | null = null;
  let offsetHasTime = false;

  const compoundOffsetRegex =
    /\bin\s+(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)(?:\s+(?:and\s+)?(\d+)\s*(?:minutes?|mins?|m))?\b/gi;
  let offMatch: RegExpExecArray | null;
  while ((offMatch = compoundOffsetRegex.exec(rawInput)) !== null) {
    const raw = offMatch[0];
    const start = offMatch.index;
    const end = start + raw.length;
    const hours = parseFloat(offMatch[1]);
    const mins = offMatch[2] ? parseInt(offMatch[2], 10) : 0;
    if (Number.isFinite(hours) && hours >= 0 && (hours > 0 || mins > 0)) {
      if (claim(usedRanges, tokens, { type: "offset", raw, start, end })) {
        offsetMs = Math.round((hours * 60 + mins) * 60 * 1000);
        offsetHasTime = true;
        break;
      }
    }
  }

  if (offsetMs === null) {
    const minOffsetRegex = /\bin\s+(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|min|m)\b/gi;
    while ((offMatch = minOffsetRegex.exec(rawInput)) !== null) {
      const raw = offMatch[0];
      const start = offMatch.index;
      const end = start + raw.length;
      const mins = parseFloat(offMatch[1]);
      if (Number.isFinite(mins) && mins > 0) {
        if (claim(usedRanges, tokens, { type: "offset", raw, start, end })) {
          offsetMs = Math.round(mins * 60 * 1000);
          offsetHasTime = true;
          break;
        }
      }
    }
  }

  // 3. Relative days ("tdy", "today", "tmrw", "tmr", "tomorrow", "tonight") & Weekdays ("mon".."sun")
  let dateDeltaDays: number | null = null;
  let isTonight = false;

  if (offsetMs === null) {
    const relDayRegex = /\b(?:(?:on|by|for)\s+)?(tdy|today|tmrw|tmr|tomorrow|tonight)\b/gi;
    let dayMatch: RegExpExecArray | null;
    while ((dayMatch = relDayRegex.exec(rawInput)) !== null) {
      const raw = dayMatch[0];
      const keyword = dayMatch[1].toLowerCase();
      const start = dayMatch.index;
      const end = start + raw.length;
      if (claim(usedRanges, tokens, { type: "date", raw, start, end })) {
        dateDeltaDays = RELATIVE_DAY_OFFSETS[keyword];
        if (keyword === "tonight") {
          isTonight = true;
        }
        break;
      }
    }

    if (dateDeltaDays === null) {
      const weekdayRegex =
        /\b(?:(?:on|next|this)\s+)?(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)\b/gi;
      let wdMatch: RegExpExecArray | null;
      while ((wdMatch = weekdayRegex.exec(rawInput)) !== null) {
        const raw = wdMatch[0];
        const keyword = wdMatch[1].toLowerCase();
        const targetDay = WEEKDAY_MAP[keyword];
        if (targetDay === undefined) continue;
        const start = wdMatch.index;
        const end = start + raw.length;
        if (claim(usedRanges, tokens, { type: "date", raw, start, end })) {
          const currentDay = now.getDay();
          let diff = (targetDay - currentDay + 7) % 7;
          if (diff === 0) {
            diff = 7; // Next upcoming occurrence
          }
          dateDeltaDays = diff;
          break;
        }
      }
    }
  }

  // 4. Explicit Times
  let timeSpec: TimeSpec | null = null;

  if (offsetMs === null) {
    // 4a. Named times: "at noon", "at midnight"
    const namedTimeRegex = /\b(?:(?:at|@)\s+)?(noon|midnight)\b/gi;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = namedTimeRegex.exec(rawInput)) !== null) {
      const raw = tMatch[0];
      const word = tMatch[1].toLowerCase();
      const start = tMatch.index;
      const end = start + raw.length;
      if (claim(usedRanges, tokens, { type: "time", raw, start, end })) {
        timeSpec = {
          hour: word === "noon" ? 12 : 0,
          minute: 0,
          ambiguousMeridiem: false
        };
        break;
      }
    }

    // 4b. 12-hour with explicit am/pm: "8pm", "8:30pm", "at 8:30 pm", "8 am", "@8pm"
    if (!timeSpec) {
      const amPmRegex =
        /(?:^|\s)((?:(?:at|@)\s*)?(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm))\b/gi;
      while ((tMatch = amPmRegex.exec(rawInput)) !== null) {
        const raw = tMatch[1];
        const hour12 = parseInt(tMatch[2], 10);
        const minute = tMatch[3] ? parseInt(tMatch[3], 10) : 0;
        const meridiem = tMatch[4];
        const start = tMatch.index + (tMatch[0].length - raw.length);
        const end = start + raw.length;
        if (claim(usedRanges, tokens, { type: "time", raw, start, end })) {
          timeSpec = {
            hour: to24Hour(hour12, meridiem),
            minute,
            ambiguousMeridiem: false
          };
          break;
        }
      }
    }

    // 4c. 24-hour / colon times: "20:00", "08:30", "at 20:00", "at 8:30"
    if (!timeSpec) {
      const colonTimeRegex =
        /(?:^|\s)((?:(?:at|@)\s*)?([01]?\d|2[0-3]):([0-5]\d))(?!\s*(?:am|pm)\b|[:.\d])\b/gi;
      while ((tMatch = colonTimeRegex.exec(rawInput)) !== null) {
        const raw = tMatch[1];
        const hour = parseInt(tMatch[2], 10);
        const minute = parseInt(tMatch[3], 10);
        const start = tMatch.index + (tMatch[0].length - raw.length);
        const end = start + raw.length;
        if (claim(usedRanges, tokens, { type: "time", raw, start, end })) {
          // Leading zero (08:30) or >= 13 (20:00) or 00:xx is unambiguous 24h
          const rawHourStr = tMatch[2];
          const is24hExplicit = rawHourStr.length === 2 || hour === 0 || hour >= 13;
          timeSpec = {
            hour,
            minute,
            ambiguousMeridiem: !is24hExplicit
          };
          break;
        }
      }
    }

    // 4d. Bare hour with explicit "at" or "@": "at 8", "@ 8", "at 20"
    if (!timeSpec) {
      const atHourRegex =
        /(?:^|\s)((?:at|@)\s*([01]?\d|2[0-3]))\b(?!\s*[:.]\d|\s*(?:am|pm)\b|\s*(?:minutes?|mins?|min|hours?|hrs?|hr|days?|m|h|d)\b)/gi;
      while ((tMatch = atHourRegex.exec(rawInput)) !== null) {
        const raw = tMatch[1];
        const hour = parseInt(tMatch[2], 10);
        const start = tMatch.index + (tMatch[0].length - raw.length);
        const end = start + raw.length;
        if (claim(usedRanges, tokens, { type: "time", raw, start, end })) {
          timeSpec = {
            hour,
            minute: 0,
            ambiguousMeridiem: hour >= 1 && hour <= 12
          };
          break;
        }
      }
    }
  }

  // 5. Compute final dueDate & hasExplicitTime
  let dueDate: Date | null = null;
  let hasExplicitTime = false;

  if (offsetMs !== null) {
    dueDate = new Date(now.getTime() + offsetMs);
    dueDate.setMilliseconds(0);
    hasExplicitTime = offsetHasTime;
  } else if (dateDeltaDays !== null || timeSpec !== null) {
    const hasExplicitDate = dateDeltaDays !== null;
    const baseDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + (dateDeltaDays ?? 0),
      0,
      0,
      0,
      0
    );

    if (timeSpec) {
      let finalHour = timeSpec.hour;
      let extraDay = 0;

      if (timeSpec.ambiguousMeridiem) {
        const resolved = resolveAmbiguousHour(timeSpec.hour, timeSpec.minute, {
          isTonight,
          hasExplicitDate,
          baseDate,
          now
        });
        finalHour = resolved.hour;
        if (resolved.rolledToNextDay) {
          extraDay = 1;
        }
      }

      const candidate = new Date(
        baseDate.getFullYear(),
        baseDate.getMonth(),
        baseDate.getDate() + extraDay,
        finalHour,
        timeSpec.minute,
        0,
        0
      );

      // Smart Rollover: if explicit time without explicit date has already passed today, roll to tomorrow
      if (!hasExplicitDate && extraDay === 0 && candidate.getTime() <= now.getTime()) {
        candidate.setDate(candidate.getDate() + 1);
      }

      dueDate = candidate;
      hasExplicitTime = true;
    } else if (isTonight) {
      // Default "tonight" to 20:00 when no explicit time is given
      dueDate = new Date(
        baseDate.getFullYear(),
        baseDate.getMonth(),
        baseDate.getDate(),
        20,
        0,
        0,
        0
      );
      hasExplicitTime = true;
    } else {
      // Date only (no explicit time)
      dueDate = baseDate;
      hasExplicitTime = false;
    }
  }

  // Sort tokens by character position for deterministic inline highlight rendering
  tokens.sort((a, b) => a.start - b.start);

  const cleanTitle = cleanAndFormatTitle(rawInput, tokens);

  return {
    rawInput,
    cleanTitle,
    dueDate,
    hasExplicitTime,
    tags,
    priority,
    tokens
  };
}

/**
 * Generates a deterministic positive 32-bit signed integer notification ID from a task UUID/ID.
 * Range: [200_000, 2_000_000_000) to avoid colliding with ColdStarter Pomodoro alarm IDs (10_000..99_999).
 */
export function computeNotificationId(taskId: string): number {
  const str = String(taskId || "");
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 200000 + ((hash >>> 0) % 1999800000);
}

/**
 * Formats a Date into local YYYY-MM-DD key matching ColdStarter's schema.
 */
export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Formats a parsed schedule into a concise human-readable label (e.g., "Tomorrow · 8:00 PM").
 */
export function formatScheduledDateTime(
  dueDate: Date,
  hasExplicitTime: boolean,
  now: Date = new Date()
): string {
  const todayKey = toLocalDateKey(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowKey = toLocalDateKey(tomorrow);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);
  const targetKey = toLocalDateKey(dueDate);

  let dayLabel: string;
  if (targetKey === todayKey) {
    dayLabel = "Today";
  } else if (targetKey === tomorrowKey) {
    dayLabel = "Tomorrow";
  } else if (targetKey === yesterdayKey) {
    dayLabel = "Yesterday";
  } else {
    dayLabel = dueDate.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
  }

  if (!hasExplicitTime) {
    return dayLabel;
  }

  const timeLabel = dueDate.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit"
  });
  return `${dayLabel} · ${timeLabel}`;
}

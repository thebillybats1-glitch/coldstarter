import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  parseSmartTask,
  computeNotificationId,
  toLocalDateKey,
  formatScheduledDateTime
} from "./smartTaskParser.ts";

const require = createRequire(import.meta.url);
const browserParser = require("../../coldstart/assets/www/smartTaskParser.js");

// Reference time: Thursday, December 10, 2026 at 18:16:00 local time
const REF_NOW = new Date(2026, 11, 10, 18, 16, 0, 0);

describe("smartTaskParser", () => {
  it("parses conversational prefix + relative day + explicit time + tag", () => {
    const input = "remind me to take class tmrw at 8pm #chem";
    const res = parseSmartTask(input, REF_NOW);

    assert.equal(res.cleanTitle, "Take class");
    assert.equal(res.hasExplicitTime, true);
    assert.ok(res.dueDate);
    assert.equal(res.dueDate.getFullYear(), 2026);
    assert.equal(res.dueDate.getMonth(), 11);
    assert.equal(res.dueDate.getDate(), 11);
    assert.equal(res.dueDate.getHours(), 20);
    assert.equal(res.dueDate.getMinutes(), 0);
    assert.deepEqual(res.tags, ["#chem"]);
    assert.equal(res.priority, false);

    // Exact token indices for inline highlighting
    assert.equal(res.tokens.length, 3);
    assert.deepEqual(
      res.tokens.map(t => ({ type: t.type, slice: input.slice(t.start, t.end) })),
      [
        { type: "date", slice: "tmrw" },
        { type: "time", slice: "at 8pm" },
        { type: "tag", slice: "#chem" }
      ]
    );
  });

  it("parses tdy with explicit time", () => {
    const input = "submit lab report tdy 5pm";
    const res = parseSmartTask(input, REF_NOW);

    assert.equal(res.cleanTitle, "Submit lab report");
    assert.equal(res.hasExplicitTime, true);
    assert.ok(res.dueDate);
    assert.equal(toLocalDateKey(res.dueDate), "2026-12-10");
    assert.equal(res.dueDate.getHours(), 17);
    assert.equal(res.dueDate.getMinutes(), 0);
    assert.deepEqual(
      res.tokens.map(t => input.slice(t.start, t.end)),
      ["tdy", "5pm"]
    );
  });

  it("defaults tonight to 20:00 when no explicit time is provided", () => {
    const res = parseSmartTask("review flashcards tonight", REF_NOW);

    assert.equal(res.cleanTitle, "Review flashcards");
    assert.equal(res.hasExplicitTime, true);
    assert.ok(res.dueDate);
    assert.equal(toLocalDateKey(res.dueDate), "2026-12-10");
    assert.equal(res.dueDate.getHours(), 20);
    assert.equal(res.dueDate.getMinutes(), 0);
  });

  it("overrides tonight default time when explicit time is given", () => {
    const res = parseSmartTask("call mom tonight at 9:30 pm", REF_NOW);

    assert.equal(res.cleanTitle, "Call mom");
    assert.equal(res.hasExplicitTime, true);
    assert.ok(res.dueDate);
    assert.equal(toLocalDateKey(res.dueDate), "2026-12-10");
    assert.equal(res.dueDate.getHours(), 21);
    assert.equal(res.dueDate.getMinutes(), 30);
  });

  it("supports smart rollover when time has already passed today without a date", () => {
    // REF_NOW is 18:16; 5pm (17:00) has already passed -> rolls to tomorrow 17:00
    const pastTime = parseSmartTask("take class at 5pm", REF_NOW);
    assert.equal(pastTime.cleanTitle, "Take class");
    assert.equal(pastTime.hasExplicitTime, true);
    assert.ok(pastTime.dueDate);
    assert.equal(toLocalDateKey(pastTime.dueDate), "2026-12-11");
    assert.equal(pastTime.dueDate.getHours(), 17);

    // 8pm (20:00) is still ahead today -> stays today 20:00
    const futureTime = parseSmartTask("take class at 8pm", REF_NOW);
    assert.ok(futureTime.dueDate);
    assert.equal(toLocalDateKey(futureTime.dueDate), "2026-12-10");
    assert.equal(futureTime.dueDate.getHours(), 20);

    // Late night at 21:00: "take class at 8pm" rolls to tomorrow 20:00
    const lateNow = new Date(2026, 11, 10, 21, 0, 0, 0);
    const rolled = parseSmartTask("take class at 8pm", lateNow);
    assert.ok(rolled.dueDate);
    assert.equal(toLocalDateKey(rolled.dueDate), "2026-12-11");
    assert.equal(rolled.dueDate.getHours(), 20);
  });

  it("parses weekdays to the next upcoming occurrence", () => {
    // REF_NOW is Thu Dec 10, 2026
    const fri = parseSmartTask("gym fri 7am", REF_NOW);
    assert.equal(fri.cleanTitle, "Gym");
    assert.ok(fri.dueDate);
    assert.equal(toLocalDateKey(fri.dueDate), "2026-12-11");
    assert.equal(fri.dueDate.getHours(), 7);

    const mon = parseSmartTask("dentist appointment mon", REF_NOW);
    assert.equal(mon.cleanTitle, "Dentist appointment");
    assert.equal(mon.hasExplicitTime, false);
    assert.ok(mon.dueDate);
    assert.equal(toLocalDateKey(mon.dueDate), "2026-12-14");

    // Same weekday (Thu) resolves to next week's Thursday (+7 days)
    const nextThu = parseSmartTask("weekly sync thu 10:00", REF_NOW);
    assert.equal(nextThu.cleanTitle, "Weekly sync");
    assert.equal(nextThu.hasExplicitTime, true);
    assert.ok(nextThu.dueDate);
    assert.equal(toLocalDateKey(nextThu.dueDate), "2026-12-17");
    assert.equal(nextThu.dueDate.getHours(), 10);
  });

  it("parses 24-hour times and bare 'at <hour>' times", () => {
    const t24 = parseSmartTask("deploy build tmrw 20:00", REF_NOW);
    assert.equal(t24.cleanTitle, "Deploy build");
    assert.ok(t24.dueDate);
    assert.equal(toLocalDateKey(t24.dueDate), "2026-12-11");
    assert.equal(t24.dueDate.getHours(), 20);
    assert.equal(t24.dueDate.getMinutes(), 0);

    // At 18:16, "at 8" resolves to 20:00 today
    const atBare = parseSmartTask("meditate at 8", REF_NOW);
    assert.equal(atBare.cleanTitle, "Meditate");
    assert.equal(atBare.hasExplicitTime, true);
    assert.ok(atBare.dueDate);
    assert.equal(toLocalDateKey(atBare.dueDate), "2026-12-10");
    assert.equal(atBare.dueDate.getHours(), 20);

    // Bare numbers without 'at' or 'am/pm' must NOT be parsed as times
    const nonTime = parseSmartTask("read 20 pages of chapter 8", REF_NOW);
    assert.equal(nonTime.dueDate, null);
    assert.equal(nonTime.hasExplicitTime, false);
    assert.equal(nonTime.tokens.length, 0);
    assert.equal(nonTime.cleanTitle, "Read 20 pages of chapter 8");
  });

  it("parses relative offsets like in 15m, in 20 mins, in 2h, in 1hr", () => {
    const r15 = parseSmartTask("stretch in 15m", REF_NOW);
    assert.equal(r15.cleanTitle, "Stretch");
    assert.equal(r15.hasExplicitTime, true);
    assert.ok(r15.dueDate);
    assert.equal(r15.dueDate.getTime(), REF_NOW.getTime() + 15 * 60 * 1000);

    const r20 = parseSmartTask("check oven in 20 mins", REF_NOW);
    assert.equal(r20.cleanTitle, "Check oven");
    assert.equal(r20.dueDate?.getTime(), REF_NOW.getTime() + 20 * 60 * 1000);

    const r2h = parseSmartTask("remind me to drink water in 2h", REF_NOW);
    assert.equal(r2h.cleanTitle, "Drink water");
    assert.equal(r2h.dueDate?.getTime(), REF_NOW.getTime() + 120 * 60 * 1000);

    const r1hr = parseSmartTask("reminder to call Alex in 1hr", REF_NOW);
    assert.equal(r1hr.cleanTitle, "Call Alex");
    assert.equal(r1hr.dueDate?.getTime(), REF_NOW.getTime() + 60 * 60 * 1000);

    const rCompound = parseSmartTask("standup in 1h 30m", REF_NOW);
    assert.equal(rCompound.cleanTitle, "Standup");
    assert.equal(rCompound.dueDate?.getTime(), REF_NOW.getTime() + 90 * 60 * 1000);
  });

  it("strips all conversational prefixes cleanly", () => {
    assert.equal(parseSmartTask("remind me to pay rent tmrw", REF_NOW).cleanTitle, "Pay rent");
    assert.equal(parseSmartTask("remind me pay rent tmrw", REF_NOW).cleanTitle, "Pay rent");
    assert.equal(parseSmartTask("reminder to email prof 8am", REF_NOW).cleanTitle, "Email prof");
    assert.equal(parseSmartTask("to buy groceries tdy", REF_NOW).cleanTitle, "Buy groceries");
  });

  it("extracts multiple #tags and !priority tokens with accurate indices", () => {
    const input = "finish problem set #chem #school !urgent tmrw 8:30pm";
    const res = parseSmartTask(input, REF_NOW);

    assert.equal(res.cleanTitle, "Finish problem set");
    assert.deepEqual(res.tags, ["#chem", "#school", "!urgent"]);
    assert.equal(res.priority, true);
    assert.equal(res.hasExplicitTime, true);
    assert.equal(res.tokens.length, 5);

    // Ensure tokens are sorted and non-overlapping and slice exact substrings
    for (let i = 0; i < res.tokens.length; i++) {
      const tok = res.tokens[i];
      assert.equal(input.slice(tok.start, tok.end), tok.raw);
      if (i > 0) {
        assert.ok(tok.start >= res.tokens[i - 1].end);
      }
    }
  });

  it("handles date-only inputs without explicit time", () => {
    const res = parseSmartTask("buy birthday gift tmr", REF_NOW);
    assert.equal(res.cleanTitle, "Buy birthday gift");
    assert.equal(res.hasExplicitTime, false);
    assert.ok(res.dueDate);
    assert.equal(toLocalDateKey(res.dueDate), "2026-12-11");
  });

  it("generates deterministic 32-bit positive integer notification IDs", () => {
    const id1 = computeNotificationId("td_abc123_xyz");
    const id2 = computeNotificationId("td_abc123_xyz");
    const id3 = computeNotificationId("td_def456_uvw");

    assert.equal(id1, id2);
    assert.notEqual(id1, id3);
    assert.ok(Number.isInteger(id1));
    assert.ok(id1 >= 200000 && id1 < 2000000000);
  });

  it("formats scheduled date/time labels clearly", () => {
    const tmrw8pm = new Date(2026, 11, 11, 20, 0, 0, 0);
    const labelWithTime = formatScheduledDateTime(tmrw8pm, true, REF_NOW);
    assert.match(labelWithTime, /^Tomorrow · /);

    const labelDateOnly = formatScheduledDateTime(tmrw8pm, false, REF_NOW);
    assert.equal(labelDateOnly, "Tomorrow");
  });

  it("handles time-before-date, 12am/12pm boundaries, offset-first, and token-only inputs", () => {
    const timeFirst = parseSmartTask("remind me to take class at 8pm tmrw", REF_NOW);
    assert.equal(timeFirst.cleanTitle, "Take class");
    assert.equal(toLocalDateKey(timeFirst.dueDate!), "2026-12-11");
    assert.equal(timeFirst.dueDate!.getHours(), 20);

    const midnight = parseSmartTask("check scores tmrw 12:30am", REF_NOW);
    assert.equal(midnight.cleanTitle, "Check scores");
    assert.equal(midnight.dueDate!.getHours(), 0);
    assert.equal(midnight.dueDate!.getMinutes(), 30);

    const noon = parseSmartTask("lunch tmrw 12pm", REF_NOW);
    assert.equal(noon.cleanTitle, "Lunch");
    assert.equal(noon.dueDate!.getHours(), 12);
    assert.equal(noon.dueDate!.getMinutes(), 0);

    const offsetFirst = parseSmartTask("in 15m call mom", REF_NOW);
    assert.equal(offsetFirst.cleanTitle, "Call mom");
    assert.equal(offsetFirst.dueDate!.getTime(), REF_NOW.getTime() + 15 * 60 * 1000);

    const tokenOnly = parseSmartTask("tmrw at 8pm", REF_NOW);
    assert.equal(tokenOnly.cleanTitle, "");
    assert.equal(tokenOnly.hasExplicitTime, true);
    assert.equal(toLocalDateKey(tokenOnly.dueDate!), "2026-12-11");

    const preserveTo = parseSmartTask("remind me to go to gym tmrw", REF_NOW);
    assert.equal(preserveTo.cleanTitle, "Go to gym");
  });

  it("matches browser runtime smartTaskParser.js identically across all inputs", () => {
    const samples = [
      "remind me to take class tmrw at 8pm #chem",
      "submit lab report tdy 5pm",
      "review flashcards tonight",
      "take class at 5pm",
      "gym fri 7am !high #fitness",
      "stretch in 15m",
      "standup in 1h 30m #work",
      "read 20 pages of chapter 8",
      "deploy build tmrw 20:00"
    ];

    for (const sample of samples) {
      const tsRes = parseSmartTask(sample, REF_NOW);
      const jsRes = browserParser.parseSmartTask(sample, REF_NOW);
      assert.deepEqual(jsRes, tsRes, `Parity mismatch for: ${sample}`);
    }

    assert.equal(
      browserParser.computeNotificationId("td_sample_123"),
      computeNotificationId("td_sample_123")
    );
  });
});

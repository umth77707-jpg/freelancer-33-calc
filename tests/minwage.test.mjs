// 2027 최저임금 계산기 — 계산 함수 단위 테스트
// 실행: node tests/minwage.test.mjs
// minwage/index.html 은 단일 파일로 배포하므로 계산 로직을 아래에 그대로 복사해 검증합니다.
// (복사본이 index.html 과 달라지면 0번 테스트가 실패합니다. 계산식을 고치면 두 곳을 함께 고치세요.)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/* eslint-disable no-var */
// ==CALC-START==
// 최저임금 고시 (시간급, 원). 2026년 10,320원 / 2027년 10,700원 (2027-01-01 시행)
var MIN_WAGE = { 2026: 10320, 2027: 10700 };
var WEEKS_PER_MONTH = 365 / 7 / 12; // 한 달 평균 주 수 ≈ 4.345

function toNum(v) {
  if (v === null || v === undefined) return NaN;
  if (typeof v === 'number') return v;
  var s = String(v).replace(/[,\s원%명시간일]/g, '');
  if (s === '' || !/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  return Number(s);
}

// 원 단위 금액 (양수만, 원 미만 버림)
function toWon(v) { var n = toNum(v); return isFinite(n) && n >= 1 ? Math.floor(n) : NaN; }

function roundTo(x, d) {
  var f = Math.pow(10, d);
  var r = (x < 0 ? -1 : 1) * Math.round(Math.abs(x) * f + 1e-7) / f;
  return r === 0 ? 0 : r;
}

// 주휴시간: 1주 소정근로시간 15시간 이상이면 (소정근로시간 ÷ 40) × 8시간, 최대 8시간
function calcHolidayHours(weeklyRegular) {
  var w = toNum(weeklyRegular);
  if (!(w >= 15)) return 0;
  return Math.min(w, 40) / 40 * 8;
}

// 월 환산 시간 = (주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12, 소수점 첫째 자리에서 반올림 (주 40시간 → 209시간)
function calcMonthHours(weeklyRegular) {
  var w = Math.min(toNum(weeklyRegular), 40);
  if (!(w > 0)) return 0;
  return Math.round((w + calcHolidayHours(w)) * WEEKS_PER_MONTH);
}

// 시급 → 주급·주휴수당·월급 환산
// o: { year, wage, daily(하루 시간), days(주 근무일), small(5인 미만이면 true) }
function calcPay(o) {
  var year = String(o.year) in MIN_WAGE ? String(o.year) : '2027';
  var min = MIN_WAGE[year];
  var wage = o.wage === '' || o.wage === undefined || o.wage === null ? min : toWon(o.wage);
  var d = toNum(o.daily), days = toNum(o.days);
  if (!(wage >= 1)) return { ok: false, error: '시급을 입력하세요' };
  if (!(d > 0) || d > 24) return { ok: false, error: '하루 근무시간을 0.5~24 사이로 입력하세요' };
  if (!(days >= 1) || days > 7 || Math.floor(days) !== days) return { ok: false, error: '주 근무일을 1~7일로 입력하세요' };
  var weekly = d * days;
  var regular = Math.min(Math.min(d, 8) * days, 40);        // 소정근로시간 (하루 8시간·주 40시간 이내)
  var ot = roundTo(weekly - regular, 4);                      // 연장근로시간
  var mult = o.small ? 1 : 1.5;
  var holidayHours = calcHolidayHours(regular);
  var basePay = Math.round(wage * regular);
  var holidayPay = Math.round(wage * holidayHours);
  var otPay = Math.round(wage * ot * mult);
  var monthHours = calcMonthHours(regular);
  var monthly = wage * monthHours + Math.round(wage * ot * mult * WEEKS_PER_MONTH);
  return {
    ok: true, year: +year, min: min, wage: wage, weekly: weekly, regular: regular, ot: ot, mult: mult,
    holidayHours: roundTo(holidayHours, 2), basePay: basePay, holidayPay: holidayPay, otPay: otPay,
    weeklyPay: basePay + holidayPay + otPay, monthHours: monthHours, monthly: monthly, yearly: monthly * 12,
    below: wage < min, gapPerHour: Math.max(0, min - wage)
  };
}

// 월급 → 시급 환산, 최저임금 충족 여부
// o: { year, monthly(최저임금 산입 월급), weekly(주 소정근로시간, 40 이하) }
function calcMonthlyCheck(o) {
  var year = String(o.year) in MIN_WAGE ? String(o.year) : '2027';
  var min = MIN_WAGE[year];
  var m = toWon(o.monthly), w = toNum(o.weekly);
  if (!(m >= 1)) return { ok: false, error: '월급을 입력하세요' };
  if (!(w > 0) || w > 40) return { ok: false, error: '주 소정근로시간을 40시간 이하로 입력하세요' };
  var hours = calcMonthHours(w);
  var hourly = m / hours;
  var minMonthly = min * hours;
  return {
    ok: true, year: +year, min: min, monthly: m, weekly: w, holidayHours: roundTo(calcHolidayHours(w), 2),
    monthHours: hours, hourly: roundTo(hourly, 2), minMonthly: minMonthly, pass: m >= minMonthly, gap: Math.max(0, minMonthly - m)
  };
}
// ==CALC-END==

// ---------------------------------------------------------------------------
let passed = 0, failed = 0;
function check(name, fn) {
  try {
    const detail = fn();
    passed++;
    console.log("✔ " + name + (detail ? "  →  " + detail : ""));
  } catch (e) {
    failed++;
    console.log("✘ " + name + "\n    " + e.message);
  }
}
function eq(actual, expected, label) {
  if (actual !== expected) throw new Error(label + ": 기대값 " + JSON.stringify(expected) + ", 실제값 " + JSON.stringify(actual));
}
const krw = (n) => n.toLocaleString("ko-KR");
const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "minwage", "index.html"), "utf8");
const norm = (s) => s.replace(/\s+/g, " ").trim();

check("0) minwage/index.html 의 계산 로직과 테스트 복사본이 같다", () => {
  const m = html.match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/);
  if (!m) throw new Error("CALC 블록을 찾지 못했습니다");
  const mine = readFileSync(fileURLToPath(import.meta.url), "utf8").match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/)[0];
  eq(norm(m[0]), norm(mine), "CALC 블록");
  return "동기화됨";
});

check("1) 2027년 하루 8시간 × 주 5일 → 주휴 85,600원, 주급 513,600원, 월급 2,236,300원(209시간)", () => {
  const r = calcPay({ year: 2027, wage: "", daily: 8, days: 5 });
  eq(r.wage, 10700, "시급"); eq(r.holidayPay, 85600, "주휴수당"); eq(r.weeklyPay, 513600, "주급");
  eq(r.monthHours, 209, "월 환산 시간"); eq(r.monthly, 2236300, "월급"); eq(r.yearly, 26835600, "연봉");
  return krw(r.monthly) + "원";
});
check("2) 2026년 최저 월급 2,156,880원", () => {
  const r = calcPay({ year: 2026, wage: "", daily: 8, days: 5 });
  eq(r.wage, 10320, "시급"); eq(r.monthly, 2156880, "월급"); eq(r.weeklyPay, 495360, "주급");
  return krw(r.monthly) + "원";
});
check("3) 주 15시간(3시간 × 5일) → 주휴 3시간 32,100원 / 주 14시간 → 주휴 0원", () => {
  const a = calcPay({ year: 2027, wage: "", daily: 3, days: 5 });
  eq(a.holidayHours, 3, "주휴시간"); eq(a.holidayPay, 32100, "주휴수당"); eq(a.monthHours, 78, "월 환산 시간");
  const b = calcPay({ year: 2027, wage: "", daily: 2, days: 7 });
  eq(b.holidayPay, 0, "14시간 주휴수당");
  return krw(a.holidayPay) + "원 / 0원";
});
check("4) 시급 12,000원, 하루 10시간 × 5일 → 연장 10시간: 5인 이상 ×1.5 = 756,000원, 5인 미만 696,000원", () => {
  const a = calcPay({ year: 2027, wage: "12,000", daily: 10, days: 5 });
  eq(a.regular, 40, "소정"); eq(a.ot, 10, "연장"); eq(a.otPay, 180000, "연장수당"); eq(a.weeklyPay, 756000, "주급");
  const b = calcPay({ year: 2027, wage: 12000, daily: 10, days: 5, small: true });
  eq(b.weeklyPay, 696000, "5인 미만 주급");
  return krw(a.weeklyPay) + " / " + krw(b.weeklyPay);
});
check("5) 시급 10,000원은 2027 최저임금보다 700원 낮다", () => {
  const r = calcPay({ year: 2027, wage: 10000, daily: 8, days: 5 });
  eq(r.below, true, "미달"); eq(r.gapPerHour, 700, "차액");
  return "미달 700원";
});
check("6) 월급 2,236,300원·주 40시간 → 시급 10,700원 충족 / 200만 원 → 236,300원 부족", () => {
  const a = calcMonthlyCheck({ year: 2027, monthly: "2,236,300", weekly: 40 });
  eq(a.hourly, 10700, "시급"); eq(a.pass, true, "충족");
  const b = calcMonthlyCheck({ year: 2027, monthly: 2000000, weekly: 40 });
  eq(b.pass, false, "미달"); eq(b.gap, 236300, "부족액"); eq(b.hourly, 9569.38, "시급 환산");
  return "충족 / 부족 " + krw(b.gap) + "원";
});
check("7) 잘못된 입력은 오류 메시지", () => {
  eq(calcPay({ year: 2027, wage: "", daily: "", days: 5 }).ok, false, "시간 없음");
  eq(calcPay({ year: 2027, wage: "", daily: 8, days: 8 }).ok, false, "8일");
  eq(calcMonthlyCheck({ year: 2027, monthly: 2000000, weekly: 41 }).ok, false, "41시간");
  eq(calcMonthlyCheck({ year: 2027, monthly: "", weekly: 40 }).ok, false, "월급 없음");
  return "ok";
});
check("8) 페이지 환산표와 FAQ 숫자가 계산 결과와 같다", () => {
  for (const s of ["85,600원", "513,600원", "2,236,300원", "26,835,600원", "82,560원", "495,360원", "2,156,880원", "25,882,560원"]) {
    if (!html.includes(s)) throw new Error(s + " 없음");
  }
  eq(calcPay({ year: 2026, wage: "", daily: 8, days: 5 }).yearly, 25882560, "2026 연봉");
  return "ok";
});

console.log("\n결과: " + passed + "개 통과, " + failed + "개 실패");
process.exit(failed ? 1 : 0);

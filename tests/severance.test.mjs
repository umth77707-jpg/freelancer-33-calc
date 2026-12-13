// 퇴직금 계산기 — 계산 함수 단위 테스트
// 실행: node tests/severance.test.mjs
// severance/index.html 은 단일 파일로 배포하므로 계산 로직을 아래에 그대로 복사해 검증합니다.
// (복사본이 index.html 과 달라지면 0번 테스트가 실패합니다. 계산식을 고치면 두 곳을 함께 고치세요.)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/* eslint-disable no-var */
// ==CALC-START==
var DAY_MS = 86400000;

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

// 'YYYY-MM-DD' → UTC 자정 시각(ms). 없는 날짜면 NaN
function parseDate(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return NaN;
  var y = +m[1], mo = +m[2], d = +m[3], t = Date.UTC(y, mo - 1, d), x = new Date(t);
  return x.getUTCFullYear() === y && x.getUTCMonth() === mo - 1 && x.getUTCDate() === d ? t : NaN;
}
function fmtDate(t) { return new Date(t).toISOString().slice(0, 10); }

// n개월 전후 같은 날짜 (그 달에 없는 날이면 말일)
function addMonths(t, n) {
  var x = new Date(t), y = x.getUTCFullYear(), m = x.getUTCMonth() + n, d = x.getUTCDate();
  var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d, last));
}

// 계속근로 1년 이상(퇴직일 ≥ 입사일 + 12개월)이면 법정 퇴직금 대상
// 퇴직금 = 1일 평균임금 × 30일 × (재직일수 ÷ 365)
// 1일 평균임금 = (퇴직 전 3개월 임금 + 연간 상여금 × 3/12 + 연차수당 × 3/12) ÷ 그 3개월의 총 일수
// o: { start(입사일), last(마지막 근무일), pay3(3개월 임금 총액), bonus(연간 상여, 선택), leave(연차수당, 선택) }
function calcSeverance(o) {
  var s = parseDate(o.start), l = parseDate(o.last);
  if (!isFinite(s)) return { ok: false, error: '입사일을 입력하세요' };
  if (!isFinite(l)) return { ok: false, error: '마지막 근무일을 입력하세요' };
  if (l < s) return { ok: false, error: '마지막 근무일이 입사일보다 빠릅니다' };
  var pay = toWon(o.pay3);
  if (!(pay >= 1)) return { ok: false, error: '퇴직 전 3개월 임금을 입력하세요' };
  var bonus = o.bonus === '' || o.bonus == null ? 0 : toNum(o.bonus);
  var leave = o.leave === '' || o.leave == null ? 0 : toNum(o.leave);
  if (!(bonus >= 0)) return { ok: false, error: '상여금을 숫자로 입력하세요' };
  if (!(leave >= 0)) return { ok: false, error: '연차수당을 숫자로 입력하세요' };
  bonus = Math.floor(bonus); leave = Math.floor(leave);
  var r = l + DAY_MS;                           // 퇴직일 = 마지막 근무일 다음 날
  var days = Math.round((r - s) / DAY_MS);      // 재직일수
  var ps = Math.max(addMonths(r, -3), s);       // 평균임금 산정 기간 시작
  var periodDays = Math.round((r - ps) / DAY_MS);
  var bonusPart = bonus * 3 / 12, leavePart = leave * 3 / 12;
  var total = pay + bonusPart + leavePart;
  var avgDaily = total / periodDays;
  var severance = Math.floor(avgDaily * 30 * days / 365);
  return {
    ok: true, start: fmtDate(s), last: fmtDate(l), retire: fmtDate(r), days: days, years: roundTo(days / 365, 2),
    periodStart: fmtDate(ps), periodEnd: fmtDate(l), periodDays: periodDays,
    pay3: pay, bonus: bonus, leave: leave, bonusPart: roundTo(bonusPart, 2), leavePart: roundTo(leavePart, 2),
    total: roundTo(total, 2), avgDaily: roundTo(avgDaily, 2), severance: severance, eligible: r >= addMonths(s, 12)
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
const html = readFileSync(join(here, "..", "severance", "index.html"), "utf8");
const norm = (s) => s.replace(/\s+/g, " ").trim();

check("0) severance/index.html 의 계산 로직과 테스트 복사본이 같다", () => {
  const m = html.match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/);
  if (!m) throw new Error("CALC 블록을 찾지 못했습니다");
  const mine = readFileSync(fileURLToPath(import.meta.url), "utf8").match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/)[0];
  eq(norm(m[0]), norm(mine), "CALC 블록");
  return "동기화됨";
});

check("1) 2025-01-01 입사 ~ 2025-12-31 근무, 월 300만 원 → 365일, 평균임금 97,826.09원, 퇴직금 2,934,782원", () => {
  const r = calcSeverance({ start: "2025-01-01", last: "2025-12-31", pay3: 9000000 });
  eq(r.days, 365, "재직일수"); eq(r.periodDays, 92, "산정 일수"); eq(r.avgDaily, 97826.09, "평균임금");
  eq(r.severance, 2934782, "퇴직금"); eq(r.eligible, true, "대상");
  return krw(r.severance) + "원";
});
check("2) 5년 근무 + 상여 400만 원 + 연차수당 60만 원 → 16,567,048원", () => {
  const r = calcSeverance({ start: "2020-01-01", last: "2024-12-31", pay3: 9000000, bonus: "4,000,000", leave: 600000 });
  eq(r.days, 1827, "재직일수"); eq(r.bonusPart, 1000000, "상여 가산"); eq(r.leavePart, 150000, "연차 가산");
  eq(r.total, 10150000, "임금 총액"); eq(r.severance, 16567048, "퇴직금");
  return krw(r.severance) + "원";
});
check("3) 1년 미만(305일)은 대상 아님", () => {
  const r = calcSeverance({ start: "2026-03-02", last: "2026-12-31", pay3: 7500000 });
  eq(r.days, 305, "재직일수"); eq(r.eligible, false, "대상");
  return "대상 아님";
});
check("4) 1년 경계: 2023-03-01 입사는 2024-02-29까지 일해야 1년", () => {
  eq(calcSeverance({ start: "2023-03-01", last: "2024-02-28", pay3: 9000000 }).eligible, false, "2/28");
  eq(calcSeverance({ start: "2023-03-01", last: "2024-02-29", pay3: 9000000 }).eligible, true, "2/29");
  eq(calcSeverance({ start: "2025-12-14", last: "2026-12-13", pay3: 9000000 }).eligible, true, "12/13");
  return "ok";
});
check("5) 평균임금 산정 기간: 퇴직일 5/31 → 2/28부터 92일, 3개월 미만 근무는 입사일부터", () => {
  const a = calcSeverance({ start: "2023-01-01", last: "2026-05-30", pay3: 9000000 });
  eq(a.periodStart, "2026-02-28", "시작"); eq(a.periodDays, 92, "일수");
  const b = calcSeverance({ start: "2026-11-01", last: "2026-12-31", pay3: 6000000 });
  eq(b.periodStart, "2026-11-01", "입사일부터"); eq(b.periodDays, 61, "일수");
  return "ok";
});
check("6) 잘못된 입력은 오류 메시지", () => {
  eq(calcSeverance({ start: "", last: "2026-12-31", pay3: 1 }).ok, false, "입사일 없음");
  eq(calcSeverance({ start: "2026-02-30", last: "2026-12-31", pay3: 1 }).ok, false, "없는 날짜");
  eq(calcSeverance({ start: "2026-12-31", last: "2026-01-01", pay3: 1 }).ok, false, "순서");
  eq(calcSeverance({ start: "2025-01-01", last: "2026-01-01", pay3: "" }).ok, false, "임금 없음");
  eq(calcSeverance({ start: "2025-01-01", last: "2026-01-01", pay3: 100, bonus: "abc" }).ok, false, "상여 오류");
  return "ok";
});
check("7) 페이지 예시 표의 숫자가 계산 결과와 같다", () => {
  for (const s of ["2,934,782원", "16,567,048원", "97,826원", "110,326원", "1,827일", "305일"]) {
    if (!html.includes(s)) throw new Error(s + " 없음");
  }
  return "ok";
});

console.log("\n결과: " + passed + "개 통과, " + failed + "개 실패");
process.exit(failed ? 1 : 0);

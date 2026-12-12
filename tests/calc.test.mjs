// 3.3% 계산기 — 계산 로직 단위 테스트
// 실행: node tests/calc.test.mjs
// index.html 안의 // ==CALC-START== ~ // ==CALC-END== 블록을 그대로 읽어 검증하므로
// 화면 로직과 테스트가 어긋날 수 없습니다.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const START = '// ==CALC-START==';
const END = '// ==CALC-END==';
const start = html.indexOf(START);
const end = html.indexOf(END);
assert.ok(start >= 0 && end > start, 'index.html에서 계산 로직 블록을 찾지 못했습니다.');
const block = html.slice(start + START.length, end);
const calc = new Function(
  block +
  '\nreturn { withholding33, grossFromNet, vatCalc, annualRefund, roundTo, fmtNum, toNum };'
)();

let pass = 0;
function t(name, fn) {
  fn();
  pass += 1;
  console.log(`PASS ${name}`);
}

// 1) 세전 3,000,000 → 소득세 90,000 / 지방소득세 9,000 / 실수령 2,901,000
t('세전 3,000,000 → 실수령 2,901,000', () => {
  const r = calc.withholding33(3000000);
  assert.equal(r.incomeTax, 90000);
  assert.equal(r.localTax, 9000);
  assert.equal(r.totalTax, 99000);
  assert.equal(r.net, 2901000);
});

// 2) 실수령 2,901,000 역산 → 세전 3,000,000
t('실수령 2,901,000 역산 → 세전 3,000,000', () => {
  const r = calc.grossFromNet(2901000);
  assert.equal(r.ok, true);
  assert.equal(r.exact, true);
  assert.equal(r.gross, 3000000);
});

// 3) 세전 1,000,000 → 소득세 30,000 / 지방소득세 3,000 / 실수령 967,000
t('세전 1,000,000 → 실수령 967,000', () => {
  const r = calc.withholding33(1000000);
  assert.equal(r.incomeTax, 30000);
  assert.equal(r.localTax, 3000);
  assert.equal(r.net, 967000);
});

// 4) 세전 33,333 → 소득세 999 / 지방소득세 90(10원 미만 절사) / 실수령 32,244
t('세전 33,333 → 실수령 32,244 (절사)', () => {
  const r = calc.withholding33(33333);
  assert.equal(r.incomeTax, 999);
  assert.equal(r.localTax, 90);
  assert.equal(r.net, 32244);
});

// 5) 연 3,000만·경비율 64.1%·1인 → 환급 455,180 (기납부 990,000)
t('5월 환급 추정 455,180', () => {
  const r = calc.annualRefund(30000000, 64.1, 1, 990000);
  assert.equal(r.businessIncome, 10770000);
  assert.equal(r.taxable, 9270000);
  assert.equal(r.decided, 486200);
  assert.equal(r.totalTax, 534820);
  assert.equal(r.refund, 455180);
});

// 6) 부가세 별도 공급가 1,000,000 → 청구 1,100,000 / 입금 1,100,000
t('부가세 별도 1,000,000 → 청구·입금 1,100,000', () => {
  const r = calc.vatCalc(1000000, 'vat-sep');
  assert.equal(r.supply, 1000000);
  assert.equal(r.vat, 100000);
  assert.equal(r.charge, 1100000);
  assert.equal(r.net, 1100000);
  assert.equal(r.withholding, 0);
});

// 추가 검증
t('부가세 포함 1,100,000 → 공급가 1,000,000', () => {
  const r = calc.vatCalc(1100000, 'vat-inc');
  assert.equal(r.supply, 1000000);
  assert.equal(r.vat, 100000);
  assert.equal(r.net, 1100000);
});

t('실수령 2,000,000 역산 → 세전 2,068,247', () => {
  const r = calc.grossFromNet(2000000);
  assert.equal(r.exact, true);
  assert.equal(r.gross, 2068247);
  assert.equal(calc.withholding33(r.gross).net, 2000000);
});

t('역산 결과는 항상 목표 실수령을 만족', () => {
  [1234567, 2000000, 3333333, 9876543].forEach((target) => {
    const r = calc.grossFromNet(target);
    assert.equal(r.ok, true);
    assert.ok(r.net >= target, `${target} → ${r.gross}의 실수령 ${r.net}이 목표보다 작음`);
    assert.equal(calc.withholding33(r.gross).net, r.net);
  });
});

t('빈 입력은 오류, 0원 표시 없음', () => {
  assert.equal(calc.withholding33('').ok, false);
  assert.equal(calc.withholding33(0).ok, false);
  assert.equal(calc.grossFromNet('').ok, false);
  assert.equal(calc.vatCalc('', 'vat-sep').ok, false);
});

t('인적공제 인원이 늘면 환급액도 늘어남', () => {
  const one = calc.annualRefund(30000000, 64.1, 1, 990000);
  const three = calc.annualRefund(30000000, 64.1, 3, 990000);
  assert.ok(three.refund > one.refund);
});

console.log(`\n${pass}/${pass} 통과`);

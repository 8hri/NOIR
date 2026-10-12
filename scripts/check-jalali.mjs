// Standalone validation of the Jalali conversion against Node's built-in
// Persian calendar (ICU). Not part of the app bundle.
const G = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

function isJalaliLeapYear(year) {
  const r = (((year + 12) % 53) + 53) % 53;
  return [0, 5, 10, 15, 20, 26, 31, 36, 41, 46, 51].includes(r);
}
function jalaliMonthLength(year, month) {
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  return isJalaliLeapYear(year) ? 30 : 29;
}
export function gregorianToJalali(...args) {
  const [gy, gm, gd] =
    args.length === 1
      ? [args[0].getFullYear(), args[0].getMonth() + 1, args[0].getDate()]
      : args;
  let jy = gy <= 1600 ? 0 : 979;
  const gYear = gy - (gy <= 1600 ? 621 : 1600);
  const gYear2 = gm > 2 ? gYear + 1 : gYear;
  let days =
    365 * gYear +
    Math.floor((gYear2 + 3) / 4) -
    Math.floor((gYear2 + 99) / 100) +
    Math.floor((gYear2 + 399) / 400) -
    80 +
    gd +
    G[gm - 1];
  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const month = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const day = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { year: jy, month, day };
}
export function jalaliToGregorian(year, month, day) {
  const gYear = year + 621;
  const start = new Date(gYear, 2, 19);
  const end = new Date(gYear, 2, 23);
  let newYear = start;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    if (gregorianToJalali(d).year === year) {
      newYear = new Date(d);
      break;
    }
  }
  let dayOfYear = day;
  for (let m = 1; m < month; m++) dayOfYear += jalaliMonthLength(year, m);
  const result = new Date(newYear);
  result.setDate(result.getDate() + dayOfYear - 1);
  return result;
}
function refJalali(y, m, d) {
  const p = new Intl.DateTimeFormat('en-u-ca-persian', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(Date.UTC(y, m - 1, d)));
  const o = {};
  for (const x of p) if (x.type !== 'literal') o[x.type] = Number(x.value);
  return o;
}

let mism = 0;
let total = 0;
const samples = [];
for (let y = 1925; y <= 2100; y++) {
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= 28; d += 7) {
      total++;
      const mine = gregorianToJalali(new Date(y, m - 1, d));
      const ref = refJalali(y, m, d);
      if (mine.year !== ref.year || mine.month !== ref.month || mine.day !== ref.day) {
        mism++;
        if (samples.length < 10) samples.push([y, m, d, JSON.stringify(mine), JSON.stringify(ref)]);
      }
    }
  }
}

// Round-trip check
let rtFail = 0;
for (let jy = 1300; jy <= 1500; jy++) {
  for (let jm = 1; jm <= 12; jm++) {
    const len = jalaliMonthLength(jy, jm);
    for (let jd = 1; jd <= len; jd += 3) {
      const g = jalaliToGregorian(jy, jm, jd);
      const back = gregorianToJalali(g);
      if (back.year !== jy || back.month !== jm || back.day !== jd) {
        rtFail++;
        if (rtFail <= 5) console.log('RT FAIL', jy, jm, jd, JSON.stringify(back));
      }
    }
  }
}

console.log('forward: total', total, 'mismatches', mism);
console.log('roundtrip failures', rtFail);
for (const s of samples) console.log(s);

/* 총회 OMR 견적서 — 견적서 위에서 바로 고치는 화면
   · 조합원 수·지역·용지 방식을 고르면 기본 줄(판독기·용지·개표인원)이 저절로 채워짐 (계산 규칙은 참고한 견적 계산기와 같음)
   · 품명·수량·단가·금액·합계·회사 정보·받는 곳은 견적서의 글자를 눌러 바로 고침 (직접 고친 칸은 다시 자동으로 바뀌지 않음)
   · 공급자(우리 회사)·받는 곳은 목록에 저장해 고름 — 모두 이 기기(localStorage)에만 저장
   OMR 프로그램 안(app.js)과 인터넷 단독 화면(solo.js)이 함께 씀 */
const QDEF = { reader: 3300000, extra: 1100000, rec2: 500, paperBig: 500, paperSmall: 1000, paperCut: 1000,
  design: 50000, prog: 200000, staff: 180000, resident: 150000, video: 300000 };
const QLBL = { reader: "OMR기기 1대 (프로그램 포함)", extra: "추가 1대당", rec2: "이 인원 넘으면 2대 (명)",
  paperBig: "용지 장당 (기준 매수 이상)", paperSmall: "용지 장당 (기준 매수 미만)", paperCut: "용지 기준 매수 (장)",
  design: "디자인 1장 (인쇄소 의뢰 때)", prog: "추가 프로그램 1개", staff: "개표인원 1인", resident: "서면관리 상주 1일", video: "비디오 촬영 1시간" };
const QGRP = [["판독기", ["reader", "extra", "rec2"]], ["용지·제작", ["paperBig", "paperSmall", "paperCut", "design", "prog"]], ["인원·추가", ["staff", "resident", "video"]]];
const QCO_BLANK = { name: "", ceo: "", bizno: "", addr: "", type: "", item: "", tel: "", fax: "", bank: "", valid: "견적일로부터 1개월", pay: "작업일로부터 협의 가능", pre: "" };
/* 기본 공급자 (사업자등록증·통장 사본 기준) — 처음 열 때 목록에 넣음, 빼면 「기본 공급자 다시 넣기」로 되살림 */
const QCO_PRESET = [
  { pid: "mk", name: "엠케이 이엔씨(주)", ceo: "이상호", bizno: "349-88-02935", addr: "경남 창원시 성산구 용지로169번길 15, 802호 (레이크펄스)",
    type: "서비스업 외", item: "정비사업 총회 대행업 외", tel: "", fax: "", bank: "경남은행 207-0171-1938-03 엠케이이앤씨(주)", pre: "MK" },
  { pid: "br", name: "(주)바른정기획", ceo: "유영무", bizno: "716-88-02756", addr: "광주 서구 풍금로23번길 7, 302호",
    type: "서비스업 외", item: "행사대행 외", tel: "010-5657-7905", fax: "0504-161-7905", bank: "농협 351-1277-3070-33", pre: "BR" },
].map(c => ({ ...QCO_BLANK, ...c }));
const QPH = { name: "회사 이름", ceo: "대표자", bizno: "사업자등록번호", addr: "회사 주소", type: "업태", item: "종목", tel: "전화번호", fax: "팩스",
  bank: "은행 · 계좌번호 · 예금주", valid: "유효기간", pay: "지급조건", pre: "" };
const QREG = { seoul: ["서울", "내림 정리", "down"], metro: ["수도권", "반올림 정리", "near"], local: ["지방", "올림 정리", "up"] };
const QAUTO = ["reader", "paper", "design", "staff"];          // 조합원 수에 맞춰 저절로 바뀌는 줄
const QADD = {
  resident: ["서면관리 상주", () => ({ n: "서면관리 상주", q: 14, u: "일", p: QP.resident, m: "", sp: "" })],
  video: ["총회 비디오 촬영", () => ({ n: "총회 비디오 촬영", q: 2, u: "시간", p: QP.video, m: "", sp: "" })],
  prog: ["추가 프로그램", () => ({ n: "추가 프로그램", q: 1, u: "개", p: QP.prog, m: "", sp: "" })],
  blank: ["빈 줄", () => ({ n: "", q: 1, u: "식", p: 0, m: "", sp: "" })],
};

/* 저장 (이 기기) */
const qGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } };
const qPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
let QP = { ...QDEF, ...qGet("omrQuotePrice", {}) };
let QCOS = qGet("omrQuoteCos", null);
if (!QCOS || !Array.isArray(QCOS.list)) {      // 처음 (예전 판의 회사 한 곳 저장 칸은 지움)
  QCOS = { list: [], sel: 0 };
  try { localStorage.removeItem("omrQuoteCo"); } catch (e) { }
  qPut("omrQuoteCos", QCOS);
}
function qSeedCo(all) {                         // 기본 공급자 넣기 (all: 뺀 것도 다시)
  const seen = Array.isArray(QCOS.seeded) ? QCOS.seeded : [];
  const cur = QCOS.list[QCOS.sel], empty = !cur || !(cur.name || cur.bizno || cur.tel);
  let add = 0;
  QCO_PRESET.forEach(c => {
    if (!all && seen.includes(c.pid)) return;
    if (!seen.includes(c.pid)) seen.push(c.pid);
    const nb = s => String(s || "").replace(/\D/g, "");
    if (QCOS.list.some(x => x.pid === c.pid || (x.bizno && nb(x.bizno) === nb(c.bizno)))) return;
    QCOS.list.push({ ...c }); add++;
  });
  QCOS.list = QCOS.list.filter(c => c === cur && !empty || c.name || c.bizno || c.tel);
  if (empty) QCOS.sel = Math.max(0, QCOS.list.findIndex(c => c.pid === "mk"));
  else QCOS.sel = Math.max(0, QCOS.list.indexOf(cur));
  QCOS.seeded = seen; qPut("omrQuoteCos", QCOS);
  return add;
}
qSeedCo();
let QTOS = qGet("omrQuoteTos", []);
if (!Array.isArray(QTOS)) QTOS = [];
const qCo = () => QCOS.list[QCOS.sel] || QCO_BLANK;

const qToday = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
const qDateK = iso => { const [y, m, d] = (iso || qToday()).split("-"); return `${y}년 ${m}월 ${d}일`; };
const QNEW = () => ({ to: { name: "", who: "", tel: "" }, dt: null, no: null, line: null, memo: null, hh: 1000, region: "metro", mode: "self", rnd: 500000,
  rows: [], gone: [], tot: null });
const Q = { ...QNEW(), style: "mod", zoom: false };
(() => {   // 쓰던 견적 이어서
  const s = qGet("omrQuoteNow", null);
  if (s && Array.isArray(s.rows)) Object.assign(Q, s, { zoom: false, to: { name: "", who: "", tel: "", ...(s.to || {}) }, gone: s.gone || [] });
})();
let QSAVE_T = 0;
const qSaveNow = () => { clearTimeout(QSAVE_T); QSAVE_T = setTimeout(() => qPut("omrQuoteNow", { ...Q, zoom: false }), 300); };

const qWon = n => Math.round(+n || 0).toLocaleString("ko-KR");
const qMan = n => n % 10000 === 0 ? (n / 10000).toLocaleString("ko-KR") + "만" : qWon(n);
function qKor(n) {
  n = Math.round(n);
  if (!n) return "영";
  const d = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"], s = ["", "십", "백", "천"], b = ["", "만", "억", "조"];
  let r = "", i = 0;
  while (n > 0) {
    const c = n % 10000;
    if (c) { let t = ""; String(c).padStart(4, "0").split("").forEach((x, j) => { const v = +x; if (v) t += d[v] + s[3 - j]; }); r = t + b[i] + r; }
    n = Math.floor(n / 10000); i++;
  }
  return r;
}
const qNum = t => { const neg = /^\s*[-−]/.test(t); const n = +(String(t).replace(/[^\d]/g, "") || 0); return neg ? -n : n; };

/* 자동 줄: 조합원 수·용지 방식에 맞춰 (직접 고친 줄·지운 줄은 그대로) */
function qWant(k) {
  const rd = Q.hh > QP.rec2 ? 2 : 1;
  if (k === "reader") return { n: "OMR기기 대여료", q: 1, u: "식", p: QP.reader + (rd - 1) * QP.extra, m: "프로그램포함", sp: rd > 1 ? rd + "대" : "" };
  if (k === "paper") return Q.mode === "self" && Q.hh ? { n: "서면결의 및 투표용지", q: Q.hh, u: "장", p: Q.hh < QP.paperCut ? QP.paperSmall : QP.paperBig, m: "디자인포함", sp: "" } : null;
  if (k === "design") return Q.mode === "out" ? { n: "OMR 디자인", q: 1, u: "장", p: QP.design, m: "인쇄소 인쇄", sp: "" } : null;
  if (k === "staff") return { n: "개표인원", q: rd >= 2 ? 3 : 2, u: "인", p: QP.staff, m: "", sp: "" };
  return null;
}
function qAutoCalc() {
  QAUTO.forEach((k, oi) => {
    const w = qWant(k), i = Q.rows.findIndex(x => x.k === k);
    if (!w) { if (i >= 0) Q.rows.splice(i, 1); return; }
    if (i >= 0) { const r = Q.rows[i], mf = r.mf || {}; ["q", "p", "sp"].forEach(f => { if (!mf[f]) r[f] = w[f]; }); return; }   // 직접 고친 칸만 그대로
    if (Q.gone.includes(k)) return;
    let at = Q.rows.findIndex(x => QAUTO.indexOf(x.k) > oi);
    if (at < 0) { at = 0; Q.rows.forEach((x, j) => { if (QAUTO.includes(x.k)) at = j + 1; }); }
    Q.rows.splice(at, 0, { k, ...w, a: null, mf: {} });
  });
}
if (!Q.rows.length && !Q.gone.length) qAutoCalc();

/* 계산 */
function qCalc() {
  const rows = Q.rows.map(x => ({ ...x, amt: x.a != null ? x.a : Math.round((+x.q || 0) * (+x.p || 0)) }));
  const sub = rows.reduce((s, x) => s + x.amt, 0);
  let tot = sub;
  if (Q.tot != null) tot = Q.tot;
  else if (Q.rnd && sub > 0) {
    const d = QREG[Q.region][2], f = d === "down" ? Math.floor : d === "up" ? Math.ceil : Math.round;
    tot = f(sub / Q.rnd) * Q.rnd;
    if (tot <= 0) tot = Math.ceil(sub / Q.rnd) * Q.rnd;
  }
  const co = qCo(), dt = Q.dt != null ? Q.dt : qDateK(qToday());
  const m = dt.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/), ymd = m ? m[1] + m[2].padStart(2, "0") + m[3].padStart(2, "0") : qToday().replace(/-/g, "");
  const rdRow = rows.find(x => x.k === "reader"), rdN = rdRow ? (parseInt(rdRow.sp, 10) || 1) : 0;
  return { rows, sub, tot, adj: tot - sub, co, dt, ymd,
    no: Q.no != null ? Q.no : `${co.pre ? co.pre + "-" : ""}${ymd}`,
    line: Q.line != null ? Q.line : `${QREG[Q.region][0]} 총회 · 조합원 ${qWon(Q.hh)}명${rdN ? ` · OMR 판독기 ${rdN}대 운영` : ""}`,
    memo: Q.memo != null ? Q.memo : (Q.mode === "out" ? "용지는 총회 책자 인쇄소에서 인쇄 (인쇄한 용지 각 20매 요청)" : ""),
    mark: (co.name || "").replace(/\(주\)|㈜|주식회사|\(유\)|\s/g, "").charAt(0) || "견" };
}

/* 견적서 칸: 글자를 눌러 바로 고침 */
let QCE = "plaintext-only";
try { const d = document.createElement("div"); d.contentEditable = "plaintext-only"; if (d.contentEditable !== "plaintext-only") QCE = "true"; } catch (e) { QCE = "true"; }
function qFv(f, r) {
  const [a, b, c] = f.split(".");
  if (a === "co") return r.co[b] || "";
  if (a === "to") return Q.to[b] || "";
  if (a === "r") {
    const x = r.rows[+b]; if (!x) return "";
    if (c === "q" || c === "p") return qWon(x[c]);
    if (c === "a") return (x.amt < 0 ? "−" : "") + qWon(Math.abs(x.amt));
    return x[c] || "";
  }
  if (f === "tot") return qWon(r.tot);
  return r[f] == null ? "" : r[f];
}
function qPh(f) {
  const [a, b, c] = f.split(".");
  if (a === "co") return QPH[b] || "";
  if (a === "to") return { name: "받는 곳 (조합 이름)", who: "담당자", tel: "연락처" }[b];
  if (a === "r") return { n: "품명 적기", m: "비고", sp: "규격", q: "0", u: "단위", p: "0", a: "0" }[c];
  return { dt: "견적일", no: "견적번호", line: "총회 내용", memo: "특기사항 (없으면 비워 두세요)", tot: "0" }[f] || "";
}
const qE = (f, r, cls, ml) => `<span class="qe${cls ? " " + cls : ""}${ml ? " ml" : ""}" data-f="${f}" data-ph="${esc(qPh(f))}" contenteditable="${QCE}" spellcheck="false">${esc(qFv(f, r))}</span>`;
function qOv(o, r) {
  if (o === "kor") return qKor(Math.max(0, r.tot));
  if (o === "sub") return qWon(r.sub);
  if (o === "adj") return (r.adj < 0 ? "−" : "+") + qWon(Math.abs(r.adj));
  if (o === "adjc") return (r.adj < 0 ? "-" : "") + qWon(Math.abs(r.adj));
  if (o === "adjl") return r.adj < 0 ? "단수정리" : "기타경비";
  if (o === "adjn") return r.adj < 0 ? "" : "단수정리";
  if (o === "mark") return r.mark;
  return "";
}
const qO = (o, r) => `<span data-o="${o}">${esc(qOv(o, r))}</span>`;
function qSetF(f, t) {
  const [a, b, c] = f.split(".");
  if (a === "co") {
    if (!QCOS.list[QCOS.sel]) { QCOS.list.push({ ...QCO_BLANK }); QCOS.sel = QCOS.list.length - 1; }
    QCOS.list[QCOS.sel][b] = t.trim(); qPut("omrQuoteCos", QCOS); return;
  }
  if (a === "to") { Q.to[b] = t; return; }
  if (a === "r") {
    const x = Q.rows[+b]; if (!x) return;
    x.mf = { ...(x.mf || {}), [c]: true };
    if (c === "q" || c === "p") { x[c] = qNum(t); x.a = null; }
    else if (c === "a") x.a = qNum(t);
    else x[c] = t;
    return;
  }
  if (f === "tot") { Q.tot = Math.max(0, qNum(t)); return; }
  Q[f] = t;     // dt, no, line, memo
}

/* 화면 */
function viewQuote() {
  $("#main").innerHTML = `<h1>총회 OMR 견적서</h1>
    <p class="lead">견적서의 <span class="qcue">밑줄 친 글자·숫자</span>를 눌러 바로 고치세요. 금액·합계도 고칠 수 있고, 고친 그대로 인쇄·이미지로 나옵니다.</p>
    <div class="card qtool">
      <div class="qtrow">
        <div class="qf w"><span class="qlab">공급자 (우리 회사)</span><button type="button" class="qchip" id="qCoBtn"></button></div>
        <div class="qf w"><span class="qlab">받는 곳</span><button type="button" class="qchip" id="qToBtn"></button></div>
      </div>
      <div class="qtrow">
        <div class="qf"><span class="qlab">조합원 수 (명)</span><div class="qstep"><button type="button" data-d="-1" aria-label="줄이기">−</button><input inputmode="numeric" id="qHh"><button type="button" data-d="1" aria-label="늘리기">＋</button></div></div>
        <div class="qf w"><span class="qlab">총회 지역</span><div class="seg qseg" id="qRegion">${Object.entries(QREG).map(([k, v]) => `<button type="button" data-v="${k}">${v[0]}</button>`).join("")}</div></div>
        <div class="qf w"><span class="qlab">투표용지</span><div class="seg qseg" id="qMode"><button type="button" data-v="self">우리가 인쇄</button><button type="button" data-v="out">인쇄소 인쇄</button></div></div>
        <div class="qf"><span class="qlab">끝자리 정리</span><select id="qRnd">${[[100000, "10만 원 단위"], [500000, "50만 원 단위"], [1000000, "100만 원 단위"], [0, "정리 안 함"]].map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div>
        <div class="qf"><span class="qlab">양식</span><div class="seg qseg" id="qStyle"><button type="button" data-v="mod">기본</button><button type="button" data-v="cls">엑셀</button></div></div>
      </div>
      <p class="note qwarn" id="qCoWarn" hidden>공급자(우리 회사) 정보가 비어 있습니다. 견적서의 <b>회색 글자 칸</b>(회사 이름·등록번호·주소·계좌)을 눌러 적으면 이 기기에 저장되고, 다음부터는 「공급자」에서 고르기만 하면 됩니다.</p>
      <div class="qtrow qsm"><button type="button" class="btn sm" id="qPrice">기본 단가</button><button type="button" class="btn sm" id="qNew">새 견적</button>
        <span class="qtfix" id="qTotFix" hidden>합계를 직접 정했습니다 <button type="button" class="btn sm" id="qTotAuto">자동 계산으로</button></span>
        <button type="button" class="btn sm" id="qZoom" hidden></button></div>
    </div>
    <div class="qsw" id="qSw"><div class="qpaper" id="qPaper"></div></div>
    <div class="qbar">
      <div class="qtot"><span>합계 <small>(부가세 별도)</small></span><b id="qTot"></b></div>
      <div class="qbtns"><button type="button" class="btn" id="qCopy">📋 글로 복사</button><button type="button" class="btn" id="qPrint">🖨️ PDF·인쇄</button><button type="button" class="btn main" id="qImg">🖼️ 이미지 저장</button></div>
    </div>`;
  qBind();
  qDraw();
}

function qBind() {
  const inp = $("#qHh"), st = inp.parentElement;
  st.querySelectorAll("button").forEach(b => b.onclick = () => qHh(Q.hh + 50 * +b.dataset.d));
  inp.oninput = () => qHh(+inp.value.replace(/\D/g, ""));
  inp.onblur = () => qSync();
  const seg = (id, after) => document.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => { after(b.dataset.v); qDraw(); });
  seg("qRegion", v => { Q.region = v; Q.tot = null; });
  seg("qMode", v => { if (Q.mode !== v) { Q.mode = v; Q.gone = Q.gone.filter(k => k !== "paper" && k !== "design"); Q.tot = null; qAutoCalc(); } });
  seg("qStyle", v => { Q.style = v; });
  $("#qRnd").onchange = e => { Q.rnd = +e.target.value; Q.tot = null; qDraw(); };
  $("#qCoBtn").onclick = qPickCo; $("#qToBtn").onclick = qPickTo;
  $("#qPrice").onclick = qPriceBox;
  $("#qNew").onclick = () => {
    if (!confirm("지금 견적을 비우고 새로 시작할까요? (공급자·받는 곳 목록과 단가는 그대로)")) return;
    Object.assign(Q, QNEW()); qAutoCalc(); qDraw(); toast("새 견적을 시작합니다");
  };
  $("#qTotAuto").onclick = () => { Q.tot = null; qDraw(); };
  $("#qZoom").onclick = () => { Q.zoom = !Q.zoom; qFit(); };
  $("#qCopy").onclick = qCopy; $("#qPrint").onclick = qPrint; $("#qImg").onclick = qImage;

  const P = $("#qPaper");
  P.addEventListener("input", e => {
    const el = e.target.closest && e.target.closest(".qe"); if (!el) return;
    let t = el.classList.contains("ml") ? el.innerText : el.textContent;
    if (!el.classList.contains("ml")) t = t.replace(/[\r\n]+/g, " ");
    qSetF(el.dataset.f, t);
    qSync(el);
  });
  P.addEventListener("keydown", e => {
    const el = e.target.closest && e.target.closest(".qe");
    if (el && e.key === "Enter" && !el.classList.contains("ml")) { e.preventDefault(); el.blur(); }
  });
  P.addEventListener("focusout", e => {
    const el = e.target.closest && e.target.closest(".qe"); if (!el) return;
    setTimeout(() => qSync(), 0);
  });
  P.addEventListener("focusin", e => {
    const el = e.target.closest && e.target.closest(".qe"); if (!el) return;
    const sw = $("#qSw"); if (Q.zoom || !sw || (sw.clientWidth - 24) / 720 >= 0.8) return;
    Q.zoom = true; qFit();                     // 휴대폰: 고치려고 누르면 글씨를 원래 크기로 키움
    setTimeout(() => el.scrollIntoView({ block: "center", inline: "center" }), 30);
  });
  P.addEventListener("paste", e => {
    if (QCE === "plaintext-only" || !e.target.closest || !e.target.closest(".qe")) return;
    e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text"));
  });
  P.addEventListener("click", e => {
    const x = e.target.closest("[data-del]"), ad = e.target.closest("[data-add]"), pk = e.target.closest("[data-pick]");
    if (pk) return pk.dataset.pick === "co" ? qPickCo() : qPickTo();
    if (x) {
      const r = Q.rows[+x.dataset.del]; if (!r) return;
      Q.rows.splice(+x.dataset.del, 1);
      if (QAUTO.includes(r.k) && !Q.gone.includes(r.k)) Q.gone.push(r.k);
      qDraw(); toast(`「${r.n || "빈 줄"}」 줄을 지웠습니다`);
    }
    if (ad) {
      const v = ad.dataset.add;
      if (v.startsWith("auto:")) { const k = v.slice(5); Q.gone = Q.gone.filter(g => g !== k); qAutoCalc(); qDraw(); return; }
      Q.rows.push({ k: v, ...QADD[v][1](), a: null, mf: {} });
      qDraw();
      const n = Q.rows.length - 1, el = $(`#qPaper [data-f="r.${n}.${v === "blank" ? "n" : "q"}"]`);
      if (el) el.focus();
    }
  });
  window.removeEventListener("resize", qFit); window.addEventListener("resize", qFit);
}
function qHh(v) { Q.hh = Math.max(0, v | 0); Q.tot = null; qAutoCalc(); qDraw(); }

let QLAST = null;
function qDraw() {        // 견적서를 새로 그림 (줄 추가·지우기, 양식·조건 바뀔 때)
  if (!$("#qPaper")) return;
  const r = QLAST = qCalc();
  $("#qPaper").innerHTML = Q.style === "cls" ? qSheetCls(r) : qSheetMod(r);
  qSync();
}
function qSync(skip) {    // 글자 고칠 때: 고치는 칸은 그대로 두고 나머지 숫자·글자만 맞춤
  if (!$("#qPaper")) return;
  const r = QLAST = qCalc(), act = skip || document.activeElement;
  document.querySelectorAll("#qPaper [data-f]").forEach(el => { if (el !== act) { const v = qFv(el.dataset.f, r); if (el.textContent !== v || (!v && el.firstChild)) el.textContent = v; } });
  document.querySelectorAll("#qPaper [data-o]").forEach(el => { const v = qOv(el.dataset.o, r); if (el.textContent !== v) el.textContent = v; });
  document.querySelectorAll("#qPaper [data-adj]").forEach(el => el.hidden = !r.adj);
  const emp = { who: !Q.to.who && !Q.to.tel, fax: !r.co.fax, memo: !String(r.memo).trim(), bank: !r.co.bank };
  document.querySelectorAll("#qPaper [data-show]").forEach(el => el.classList.toggle("qempty", !!emp[el.dataset.show]));
  document.querySelectorAll("#qPaper [data-dot]").forEach(el => el.classList.toggle("qempty", el.dataset.dot.split("|").some(f => !String(qFv(f, r)).trim())));
  document.querySelectorAll("#qPaper .qs-tag, #qPaper .qsp").forEach(el => { const e = el.querySelector(".qe"); el.classList.toggle("qempty", !e || !e.textContent.trim()); });
  const hh = $("#qHh"); if (hh && document.activeElement !== hh) hh.value = qWon(Q.hh);
  const on = (id, v) => document.querySelectorAll(`#${id} button`).forEach(b => b.classList.toggle("on", b.dataset.v === String(v)));
  on("qRegion", Q.region); on("qMode", Q.mode); on("qStyle", Q.style);
  $("#qRnd").value = String(Q.rnd);
  $("#qCoBtn").innerHTML = r.co.name ? `${esc(r.co.name)} <i>▾</i>` : `<span class="qph">공급자 정하기</span> <i>▾</i>`;
  $("#qToBtn").innerHTML = Q.to.name.trim() ? `${esc(Q.to.name)} <i>▾</i>` : `<span class="qph">받는 곳 고르기</span> <i>▾</i>`;
  $("#qCoWarn").hidden = !!(r.co.name || r.co.bizno);
  $("#qTotFix").hidden = Q.tot == null;
  $("#qTot").textContent = qWon(r.tot) + "원";
  qSaveNow();
  qFit();
}
function qFit() {
  const sw = $("#qSw"), p = $("#qPaper");
  if (!sw || !p) return;
  const pad = 24, fit = Math.min(1, (sw.clientWidth - pad) / 720);   // 회색 판 안쪽 여백 12px씩
  const s = Q.zoom || fit >= 1 ? 1 : fit;
  sw.classList.toggle("z1", s === 1 && fit < 1);
  p.style.transform = s === 1 ? "none" : `scale(${s})`;
  sw.style.height = s === 1 ? "auto" : Math.ceil(p.offsetHeight * s) + pad + "px";
  const zb = $("#qZoom"); if (zb) { zb.hidden = fit >= 1; zb.textContent = Q.zoom ? "🔍 전체 모양 보기" : "🔍 글씨 크게 (고치기 쉽게)"; }
}

/* 줄 추가 단추 (인쇄·이미지에는 안 나옴) */
function qAddBar() {
  const back = Q.gone.filter(k => qWant(k)).map(k => `<button type="button" data-add="auto:${k}">↺ ${esc(qWant(k).n)}</button>`).join("");
  return `<div class="qaddrow qno"><span>＋ 줄 추가</span>${Object.entries(QADD).map(([k, v]) => `<button type="button" data-add="${k}">${v[0]}</button>`).join("")}${back}</div>`;
}
const qDelBtn = i => `<button type="button" class="qx qno" data-del="${i}" title="이 줄 지우기" aria-label="이 줄 지우기">✕</button>`;

/* 기본 양식: 먹청 띠 + 깔끔한 표 */
function qSheetMod(r) {
  const E = (f, cls, ml) => qE(f, r, cls, ml);
  return `<div class="qs mod">
    <div class="qs-top">
      <div class="qs-co"><span class="qs-mark">${qO("mark", r)}</span><div><b>${E("co.name")}</b><small>${E("co.addr")}</small></div></div>
      <div class="qs-title"><h2>견 적 서</h2><small>견적번호 ${E("no")}<br>${E("dt")}</small></div>
    </div>
    <div class="qs-info">
      <div class="qs-to"><span class="qs-lb">받는 곳 <button type="button" class="qpick qno" data-pick="to">▾ 목록에서 고르기</button></span>
        <p class="nm"><b>${E("to.name")}</b> 귀하</p>
        <p class="qs-who" data-show="who">담당 ${E("to.who")} ${E("to.tel")}</p>
        <p>${E("line")}</p><p class="qs-greet">아래와 같이 견적합니다.</p></div>
      <div class="qs-sup"><span class="qs-lb">공급자 <button type="button" class="qpick qno" data-pick="co">▾ 목록에서 고르기</button></span><table>
        <tr><th>등록번호</th><td>${E("co.bizno")}</td></tr><tr><th>상호·대표</th><td>${E("co.name")}<span data-dot="co.name|co.ceo"> · </span>${E("co.ceo")}</td></tr>
        <tr><th>주소</th><td>${E("co.addr")}</td></tr><tr><th>업태·종목</th><td>${E("co.type")}<span data-dot="co.type|co.item"> · </span>${E("co.item")}</td></tr>
        <tr><th>연락처</th><td>${E("co.tel")}<span data-show="fax"> · 팩스 ${E("co.fax")}</span></td></tr></table></div>
    </div>
    <div class="qs-total"><div><span>합계 금액 (부가세 별도)</span><b>일금 ${qO("kor", r)}원정</b></div><strong>${E("tot", "big")}<em>원</em></strong></div>
    <table class="qs-items"><colgroup><col style="width:50px"><col><col style="width:112px"><col style="width:100px"><col style="width:118px"></colgroup>
      <thead><tr><th>번호</th><th class="l">품명</th><th>수량</th><th>단가</th><th>공급가액</th></tr></thead>
      <tbody>${r.rows.map((x, i) => `<tr><td class="c">${String(i + 1).padStart(2, "0")}</td>
        <td><b>${E(`r.${i}.n`)}</b><span class="qs-tag">${E(`r.${i}.m`)}</span><small class="qsp">${E(`r.${i}.sp`)}${x.k === "reader" ? " 운영" : ""}</small></td>
        <td class="r">${E(`r.${i}.q`)} ${E(`r.${i}.u`)}</td><td class="r">${E(`r.${i}.p`)}</td><td class="r b">${E(`r.${i}.a`)}${qDelBtn(i)}</td></tr>`).join("")
        || `<tr><td colspan="5" class="c qs-empty">항목이 없습니다 — 아래 「＋ 줄 추가」를 눌러 넣으세요</td></tr>`}</tbody></table>
    ${qAddBar()}
    <div class="qs-sum"><p><span>소계</span><span>${qO("sub", r)}원</span></p><p data-adj><span>${qO("adjl", r)}</span><span>${qO("adj", r)}원</span></p>
      <p class="t"><span>합계 (부가세 별도)</span><span>${E("tot")}원</span></p></div>
    <div class="qs-cond">
      <p><span>유효기간</span>${E("co.valid")}</p><p><span>지급조건</span>${E("co.pay")}</p><p data-show="bank"><span>입금계좌</span>${E("co.bank")}</p><p><span>부가세</span>별도 금액입니다</p>
      <p class="w" data-show="memo"><span>특기사항</span>${E("memo", "", true)}</p>
    </div>
    <div class="qs-foot"><span>전화 ${E("co.tel")}<span data-show="fax"> · 팩스 ${E("co.fax")}</span><span data-dot="co.addr"> · </span>${E("co.addr")}</span><b>${E("co.name")}</b></div>
  </div>`;
}
/* 엑셀 양식: 예전 견적서 모양 (공급자 칸·12줄 표·이하여백) */
function qSheetCls(r) {
  const E = (f, cls, ml) => qE(f, r, cls, ml);
  const rows = r.rows.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${E(`r.${i}.n`)}</td><td class="c">${E(`r.${i}.sp`)}</td><td class="r">${E(`r.${i}.q`)}</td>
    <td class="c">${E(`r.${i}.u`)}</td><td class="r">${E(`r.${i}.p`)}</td><td class="r">${E(`r.${i}.a`)}</td><td class="c">${E(`r.${i}.m`)}${qDelBtn(i)}</td></tr>`);
  rows.push(`<tr><td></td><td class="c">이 하 여 백</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`);
  while (rows.length < 12) rows.push(`<tr><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`);
  rows.push(`<tr data-adj><td></td><td>${qO("adjl", r)}</td><td></td><td></td><td></td><td></td><td class="r">${qO("adjc", r)}</td><td class="c">${qO("adjn", r)}</td></tr>`);
  return `<div class="qs cls">
    <div class="qc-head">${E("co.name")}&nbsp;&nbsp;${E("co.addr")}&nbsp;&nbsp;/ 전화 ${E("co.tel")}<span data-show="fax">&nbsp;&nbsp;팩스 ${E("co.fax")}</span></div>
    <h2 class="qc-title">견 적 서</h2>
    <div class="qc-mid">
      <div class="qc-to"><p class="qno"><button type="button" class="qpick" data-pick="to">▾ 받는 곳 목록에서 고르기</button></p>
        <p class="nm"><b>${E("to.name")}</b> 귀하</p><p data-show="who">담당 : ${E("to.who")} ${E("to.tel")}</p>
        <p>견적일 : ${E("dt")}</p><p>견적번호 : ${E("no")}</p><p class="g">아래와 같이 견적합니다.</p></div>
      <div><p class="qno qc-pk"><button type="button" class="qpick" data-pick="co">▾ 공급자 목록에서 고르기</button></p>
      <table class="qc-sup"><tr><th rowspan="4" class="v">공<br>급<br>자</th><th>등록번호</th><td colspan="3" class="bn">${E("co.bizno")}</td></tr>
        <tr><th>상 호</th><td>${E("co.name")}</td><th>성 명</th><td>${E("co.ceo")}</td></tr>
        <tr><th>주 소</th><td colspan="3">${E("co.addr")}</td></tr>
        <tr><th>업 태</th><td>${E("co.type")}</td><th>종 목</th><td>${E("co.item")}</td></tr></table></div>
    </div>
    <table class="qc-sum"><tr><th>합계금액<small>(부가세 별도)</small></th><td class="k">일금 ${qO("kor", r)}원정</td><td class="n">₩ ${E("tot")}</td></tr></table>
    <table class="qc-tb"><colgroup><col style="width:36px"><col style="width:164px"><col style="width:54px"><col style="width:70px"><col style="width:44px"><col style="width:92px"><col style="width:112px"><col></colgroup>
      <thead><tr><th>번호</th><th>품 명</th><th>규 격</th><th>수 량</th><th>단위</th><th>단 가</th><th>공 급 가 액</th><th>비 고</th></tr></thead>
      <tbody>${rows.join("")}<tr class="tot"><td colspan="6" class="c">합&nbsp;&nbsp;&nbsp;&nbsp;계</td><td class="r">${E("tot")}</td><td></td></tr></tbody></table>
    ${qAddBar()}
    <table class="qc-foot"><tr><th>유효기간</th><td>${E("co.valid")}</td><th>지급조건</th><td>${E("co.pay")}</td></tr>
      <tr><th>입금계좌</th><td colspan="3">${E("co.bank")}</td></tr>
      <tr><th>특기사항</th><td colspan="3">${E("memo", "", true)}</td></tr></table>
    <div class="qc-sign">위와 같이 견적합니다.<b>${E("co.name")}</b></div>
  </div>`;
}

/* 받는 곳 고르기 */
function qRemember() {
  const n = Q.to.name.trim(); if (!n) return false;
  QTOS = QTOS.filter(t => t.name !== n);
  QTOS.unshift({ name: n, who: Q.to.who.trim(), tel: Q.to.tel.trim(), hh: Q.hh, region: Q.region });
  QTOS = QTOS.slice(0, 80); qPut("omrQuoteTos", QTOS);
  return true;
}
function qPickTo() {
  const sites = typeof ST !== "undefined" && ST && Array.isArray(ST.sites) ? ST.sites.filter(s => s.현장명) : [];
  modal(`<h2 class="qm-h">받는 곳 고르기</h2>
    ${QTOS.length ? `<div class="qm-list">${QTOS.map((t, i) => `<div class="qm-it"><button type="button" class="qm-b" data-to="${i}"><b>${esc(t.name)}</b>
      <small>${esc([t.who, t.tel, t.hh ? "조합원 " + qWon(t.hh) + "명" : "", QREG[t.region] ? QREG[t.region][0] : ""].filter(Boolean).join(" · "))}</small></button>
      <button type="button" class="qm-x" data-tox="${i}" title="목록에서 빼기">✕</button></div>`).join("")}</div>`
      : `<p class="hint">저장한 받는 곳이 아직 없습니다. 견적서에 받는 곳을 적고 아래 「지금 받는 곳 저장」을 누르세요. 인쇄·이미지·글 복사를 하면 저절로 저장됩니다.</p>`}
    ${sites.length ? `<p class="qm-sub">개표 프로그램 현장에서 가져오기</p><div class="qm-list">${sites.map((s, i) => `<div class="qm-it"><button type="button" class="qm-b" data-site="${i}"><b>${esc(s.현장명)}</b>
      <small>${esc([s.총회명, s.전체인원 ? "전체 " + qWon(s.전체인원) + "명" : ""].filter(Boolean).join(" · "))}</small></button></div>`).join("")}</div>` : ""}
    <div class="row qm-act"><button type="button" class="btn" id="qToSave">☆ 지금 받는 곳 저장</button><button type="button" class="btn" id="qToNew">빈 칸으로 새로 쓰기</button><button type="button" class="btn main" onclick="closeModal()">닫기</button></div>`);
  const use = (to, hh, region) => {
    Q.to = { name: to.name || "", who: to.who || "", tel: to.tel || "" };
    if (hh) Q.hh = hh; if (region && QREG[region]) Q.region = region;
    Q.tot = null; qAutoCalc(); closeModal(); qDraw(); toast(`받는 곳: ${Q.to.name}`);
  };
  document.querySelectorAll("#modalBody [data-to]").forEach(b => b.onclick = () => { const t = QTOS[+b.dataset.to]; use(t, t.hh, t.region); });
  document.querySelectorAll("#modalBody [data-site]").forEach(b => b.onclick = () => { const s = sites[+b.dataset.site]; use({ name: s.현장명 }, +s.전체인원 || 0, null); });
  document.querySelectorAll("#modalBody [data-tox]").forEach(b => b.onclick = () => {
    const t = QTOS[+b.dataset.tox]; if (!confirm(`「${t.name}」을(를) 받는 곳 목록에서 뺄까요?`)) return;
    QTOS.splice(+b.dataset.tox, 1); qPut("omrQuoteTos", QTOS); qPickTo();
  });
  $("#qToSave").onclick = () => { if (!qRemember()) return toast("견적서에 받는 곳 이름을 먼저 적어 주세요", true); toast("받는 곳을 저장했습니다"); qPickTo(); };
  $("#qToNew").onclick = () => {
    Q.to = { name: "", who: "", tel: "" }; closeModal(); qDraw();
    const el = $('#qPaper [data-f="to.name"]'); if (el) el.focus();
  };
}

/* 공급자(우리 회사) — 고르기 · 추가 · 고치기 · 빼기를 이 창 하나에서 */
const QCO_FORM = [["name", "회사 이름", "예: 엠케이 이엔씨(주)", 1], ["ceo", "대표자", "예: 홍길동"], ["bizno", "사업자등록번호", "예: 123-45-67890"],
  ["tel", "전화", "예: 055-123-4567"], ["fax", "팩스", ""], ["addr", "주소", "", 1], ["type", "업태", "예: 서비스업 외"], ["item", "종목", "예: 행사대행 외"],
  ["bank", "입금 계좌", "은행 · 계좌번호 · 예금주", 1], ["pre", "견적번호 앞 글자", "예: MK (없으면 날짜만)"]];
function qCoSave() { qPut("omrQuoteCos", QCOS); }
function qPickCo() {
  const cur = QCOS.list[QCOS.sel];      // 아무것도 안 적은 빈 공급자는 정리
  QCOS.list = QCOS.list.filter(c => c === cur || c.name || c.bizno || c.tel);
  QCOS.sel = Math.max(0, QCOS.list.indexOf(cur)); qCoSave();
  const miss = QCO_PRESET.some(c => !QCOS.list.some(x => x.pid === c.pid));
  modal(`<h2 class="qm-h">공급자 (우리 회사)</h2>
    <p class="hint qm-tip">회사 이름을 누르면 그 회사로 견적서가 바뀝니다.</p>
    ${QCOS.list.length ? `<div class="qm-list">${QCOS.list.map((c, i) => `<div class="qm-it${i === QCOS.sel ? " on" : ""}">
      <button type="button" class="qm-b" data-co="${i}"><b>${i === QCOS.sel ? "✓ " : ""}${esc(c.name || "(이름 없음)")}</b><small>${esc([c.ceo, c.bizno, c.tel].filter(Boolean).join(" · ") || "정보 없음")}</small></button>
      <button type="button" class="qm-e" data-coe="${i}">✏️ 고치기</button>
      <button type="button" class="qm-x" data-cox="${i}">✕ 빼기</button></div>`).join("")}</div>`
      : `<p class="hint">아직 공급자가 없습니다. 아래 「＋ 새 공급자 추가」를 눌러 주세요.</p>`}
    <div class="row qm-act"><button type="button" class="btn acc" id="qCoNew">＋ 새 공급자 추가</button>${miss ? `<button type="button" class="btn" id="qCoSeed">↺ 기본 공급자 다시 넣기</button>` : ""}<button type="button" class="btn main" onclick="closeModal()">닫기</button></div>`);
  document.querySelectorAll("#modalBody [data-co]").forEach(b => b.onclick = () => {
    QCOS.sel = +b.dataset.co; qCoSave(); closeModal(); qDraw(); toast(`공급자: ${qCo().name || "(이름 없음)"}`);
  });
  document.querySelectorAll("#modalBody [data-coe]").forEach(b => b.onclick = () => qCoForm(+b.dataset.coe));
  document.querySelectorAll("#modalBody [data-cox]").forEach(b => b.onclick = () => {
    if (!b.classList.contains("sure")) {          // 한 번 더 눌러야 빠짐 (실수 막기)
      document.querySelectorAll("#modalBody .qm-x.sure").forEach(x => { x.classList.remove("sure"); x.textContent = "✕ 빼기"; });
      b.classList.add("sure"); b.textContent = "한 번 더 누르면 빠짐"; return;
    }
    const i = +b.dataset.cox, nm = QCOS.list[i].name || "이름 없음";
    QCOS.list.splice(i, 1); if (QCOS.sel === i) QCOS.sel = 0; else if (QCOS.sel > i) QCOS.sel--;   // 쓰던 회사를 빼면 맨 위 회사로
    qCoSave(); qDraw(); qPickCo(); toast(`「${nm}」을(를) 뺐습니다`);
  });
  if ($("#qCoSeed")) $("#qCoSeed").onclick = () => { const n = qSeedCo(true); qDraw(); qPickCo(); toast(n ? `기본 공급자 ${n}곳을 다시 넣었습니다` : "이미 목록에 있습니다"); };
  $("#qCoNew").onclick = () => qCoForm(-1);
}
/* 공급자 추가(i = -1) · 고치기 — 칸에 적고 「저장」 */
function qCoForm(i) {
  const c = i >= 0 ? QCOS.list[i] : { ...QCO_BLANK };
  modal(`<h2 class="qm-h">${i >= 0 ? "공급자 고치기" : "새 공급자 추가"}</h2>
    <form class="qm-form" id="qCoF" autocomplete="off">
      ${QCO_FORM.map(([k, lb, ph, w]) => `<label class="${w ? "w" : ""}"><span>${lb}${k === "name" ? " <em>꼭</em>" : ""}</span>
        <input name="${k}" value="${esc(c[k] || "")}" placeholder="${esc(ph)}"${k === "pre" ? ' maxlength="6"' : ""}></label>`).join("")}
      <p class="hint w">회사 이름만 적어도 됩니다. 나머지는 나중에 견적서 위에서 바로 고칠 수도 있습니다.</p>
      <div class="row qm-act w"><button type="submit" class="btn main">💾 저장</button><button type="button" class="btn" id="qCoBack">← 목록으로</button></div>
    </form>`);
  const f = $("#qCoF");
  const fi = k => f.querySelector(`[name="${k}"]`);
  setTimeout(() => fi("name").focus(), 30);
  $("#qCoBack").onclick = () => qPickCo();
  f.onsubmit = e => {
    e.preventDefault();
    const v = {}; QCO_FORM.forEach(([k]) => v[k] = f.querySelector(`[name="${k}"]`).value.replace(/\s+/g, " ").trim());
    if (!v.name) { toast("회사 이름을 적어 주세요", true); fi("name").focus(); return; }
    if (i >= 0) Object.assign(QCOS.list[i], v);
    else { QCOS.list.push({ ...QCO_BLANK, ...v }); QCOS.sel = QCOS.list.length - 1; }
    qCoSave(); closeModal(); qDraw(); toast(i >= 0 ? `「${v.name}」 고쳤습니다` : `「${v.name}」 추가 — 지금 견적서에 쓰고 있습니다`);
  };
}

/* 기본 단가 (자동 줄에 쓰는 값) */
function qPriceBox() {
  modal(`<h2 class="qm-h">기본 단가</h2><p class="hint">조합원 수에 맞춰 저절로 채우는 줄에 쓰는 값입니다. 견적서 위에서 고친 금액은 그 견적에만 적용됩니다.</p>
    <div class="qsetgrid">${QGRP.map(([h, ks]) => `<div class="qsg-h">${h}</div>` + ks.map(k =>
      `<label class="qsg"><span>${QLBL[k]}</span><input type="text" inputmode="numeric" data-p="${k}" value="${qWon(QP[k])}"></label>`).join("")).join("")}</div>
    <div class="row qm-act"><button type="button" class="btn" id="qPriceReset">처음 값으로</button><button type="button" class="btn main" onclick="closeModal()">닫기</button></div>`, true);
  document.querySelectorAll("#modalBody [data-p]").forEach(i => i.onchange = () => {
    QP[i.dataset.p] = qNum(i.value); i.value = qWon(QP[i.dataset.p]);
    qPut("omrQuotePrice", QP); Q.tot = null; qAutoCalc(); qDraw();
  });
  $("#qPriceReset").onclick = () => {
    if (!confirm("기본 단가를 처음 값으로 되돌릴까요?")) return;
    QP = { ...QDEF }; try { localStorage.removeItem("omrQuotePrice"); } catch (e) { }
    Q.tot = null; qAutoCalc(); qDraw(); qPriceBox(); toast("기본 단가를 처음 값으로 되돌렸습니다");
  };
}

/* 보내기: 글로 복사 · PDF·인쇄 · 이미지 저장 */
function qText() {
  const r = qCalc(), c = r.co;
  let s = `[${c.name || "견적"} 견적]\n${Q.to.name.trim() || "○○조합"} 귀하 / ${r.dt}\n${r.line}\n\n`;
  r.rows.forEach((x, i) => s += `${i + 1}. ${x.n}${x.sp ? " (" + x.sp + ")" : ""} ${qWon(x.q)}${x.u} × ${qWon(x.p)} = ${qWon(x.amt)}원${x.m ? " (" + x.m + ")" : ""}\n`);
  if (r.adj) s += `${r.adj < 0 ? "단수정리 -" : "기타경비 +"}${qWon(Math.abs(r.adj))}원\n`;
  s += `\n합계 ${qWon(r.tot)}원 (부가세 별도)\n일금 ${qKor(Math.max(0, r.tot))}원정\n`;
  if (String(r.memo).trim()) s += `\n※ ${String(r.memo).trim()}\n`;
  const tail = [c.valid && "유효기간 " + c.valid, c.pay && "지급조건 " + c.pay].filter(Boolean).join(" / ");
  if (tail) s += `\n${tail}`;
  if (c.bank) s += `\n입금계좌: ${c.bank}`;
  if (c.name || c.tel) s += `\n${[c.name, c.tel && "전화 " + c.tel].filter(Boolean).join(" ")}`;
  return s;
}
function qCopy() {
  const s = qText(); qRemember();
  const fallback = () => {
    modal(`<h2 class="qm-h">견적 글 복사</h2><p class="hint">아래 글을 길게 눌러(또는 Ctrl+C) 복사해 카톡·문자에 붙여 넣으세요.</p>
      <textarea id="qCopyTa" rows="14" style="width:100%;font-size:15px">${esc(s)}</textarea>
      <div class="row" style="margin-top:10px"><button type="button" class="btn main" onclick="closeModal()">닫기</button></div>`);
    const ta = $("#qCopyTa"); ta.focus(); ta.select();
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(s).then(() => toast("견적 글을 복사했습니다. 카톡·문자에 붙여 넣으세요"), fallback);
  else fallback();
}
function qPrint() {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  qRemember();
  const st = document.createElement("style");
  st.id = "qPageStyle"; st.textContent = "@page{size:A4 portrait;margin:9mm}";
  document.head.appendChild(st);
  document.body.classList.add("qprint");
  const done = () => { document.body.classList.remove("qprint"); st.remove(); window.removeEventListener("afterprint", done); qFit(); };
  window.addEventListener("afterprint", done);
  setTimeout(() => { window.print(); setTimeout(done, 500); }, 50);
}
function qLoadH2C() {
  if (window.html2canvas) return Promise.resolve();
  return new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
    s.onload = ok; s.onerror = no; document.head.appendChild(s);
  });
}
function qImage() {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  qRemember(); toast("이미지 만드는 중…");
  const p = $("#qPaper"), old = p.style.transform;
  const end = () => { p.classList.remove("qshot"); p.style.transform = old; qFit(); };
  qLoadH2C().then(() => {
    p.classList.add("qshot"); p.style.transform = "none";
    return html2canvas(p.firstElementChild, { scale: 2, backgroundColor: "#ffffff", windowWidth: Math.max(1100, window.innerWidth) });
  }).then(cv => {
    end();
    const r = qCalc(), short = (r.co.name || "견적").replace(/\(주\)|㈜|주식회사|\s/g, "") || "견적";
    const a = document.createElement("a");
    a.download = `${short && short !== "견적" ? short + "_견적" : "견적서"}_${(Q.to.name.trim() || "받는곳").replace(/[\s\\/:*?"<>|]/g, "")}_${r.ymd}.png`;
    a.href = cv.toDataURL("image/png"); document.body.appendChild(a); a.click(); a.remove();
    toast("이미지를 저장했습니다 (다운로드 폴더)");
  }).catch(() => { end(); toast("이미지를 만들지 못했습니다 (인터넷 연결 필요) — 「PDF·인쇄」를 써 주세요", true); });
}

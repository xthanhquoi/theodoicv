// office.mjs – Xuất báo cáo (v15.7, 11/12/2026). Người dùng: "Mẫu File báo cáo xuất ra theo chuẩn thể thức của Đảng, file excel gom lại thành 1 sheet."
// - Word (.docx): thể thức văn bản của Đảng theo Hướng dẫn 05-HD/VPTW (khổ A4 đứng, lề trên/dưới 20 mm, trái 30 mm, phải 15 mm; Times New Roman;
//   đầu văn bản 2 cột; "ĐẢNG CỘNG SẢN VIỆT NAM" kẻ đường thẳng (shape) sát mép dưới, không gạch chân; số trang giữa, cách mép trên 10 mm, ẩn ở trang 1;
//   thân văn bản cỡ 15, giãn dòng chính xác 19 pt; "Nơi nhận" cỡ 14 gạch chân, các dòng cỡ 12) + Phụ lục khổ ngang: danh sách nhiệm vụ và thời gian thực hiện.
// - Excel (.xlsx): MỘT trang tính "Báo cáo" (đầu văn bản, tổng hợp, theo người chủ trì, danh sách nhiệm vụ kèm thời gian thực hiện, khối ký); in khổ A4 ngang vừa 1 trang bề rộng.
import Zip from './zip.mjs?v=16.5';
import { completion, progressOf, congDoan, thoiLuong, thoiGianBuoc, tongTuGiao, chuThoiGian, soGioThuc, TRANG_THAI_PHAN } from './workflow.mjs?v=16.5';

const x = v => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const ns = 'http://schemas.openxmlformats.org/', rel = ns + 'officeDocument/2006/relationships', mime = 'application/vnd.openxmlformats-officedocument.';
export const types = { docx: mime + 'wordprocessingml.document', xlsx: mime + 'spreadsheetml.sheet' };
const CQ_TREN = 'ĐẢNG ỦY XÃ THẠNH QUỚI', CQ = 'BAN XÂY DỰNG ĐẢNG', DIA_DANH = 'Thạnh Quới';
const ngay = v => v ? String(v).slice(0, 10).split('-').reverse().join('/') : '';
// "ngày 05 tháng 01 năm 2027": ngày dưới 10 và tháng dưới 3 thêm số 0 (HD 05)
const ngayDang = iso => { const [y, m, d] = iso.split('-').map(Number); return 'ngày ' + String(d).padStart(2, '0') + ' tháng ' + (m < 3 ? String(m).padStart(2, '0') : m) + ' năm ' + y; };
const tyLe = (a, b) => b ? (Math.round(1000 * a / b) / 10).toLocaleString('vi-VN') + '%' : '—';
const so2 = n => n > 0 && n < 10 ? '0' + n : String(n);   // số lượng 1–9 ghi 2 chữ số theo thói quen văn bản: 05 nhiệm vụ
const MOC = { received: 'ngày tiếp nhận', assigned: 'ngày giao', deadline: 'hạn xử lý', finished: 'ngày hoàn thành' };

// ---------- Số liệu dùng chung cho Word và Excel ----------
function soLieu(rows, q, today, opts) {
  const cdOf = t => congDoan(opts.chiTiet?.get(t.id) || t);
  const canhan = opts.kind === 'canhan';
  const done = rows.filter(t => t.phase === 'done');
  const kq = label => done.filter(t => t.alert === label).length;
  // v16.4: bỏ số liệu "nhận việc sau … giờ" (không còn bước Nhận việc).
  // v16.5: thời gian từng công đoạn không cộng dồn – phối hợp: từ lúc được giao; chủ trì: từ khi phần phối hợp cuối cùng hoàn thành
  // (không có thì từ lúc giao) đến khi báo hoàn thành; kèm tổng từ lúc giao (ctTong).
  const tg = { ct: 0, nCT: 0, ctTong: 0, nCTTong: 0, ph: 0, nPH: 0, luotPH: 0, xongPH: 0, duyetPH: 0 };
  const dong = rows.map(t => {
    const cd = cdOf(t), ct = cd.chuTri, r = completion(t);
    const thucHien = thoiGianBuoc(ct), tongCT = tongTuGiao(cd, ct?.xong);
    // báo cáo cá nhân: thời gian của chính người báo cáo (chủ trì hoặc phần phối hợp của mình)
    const minh = canhan && t.part === 'Phối hợp' ? cd.phoiHop.find(p => p.uid === opts.nguoi?.name) : null;
    const tgMinh = canhan && minh ? thoiGianBuoc(minh) : thucHien;
    const tongMinh = canhan && minh ? tongTuGiao(cd, minh.xong) : tongCT;
    // báo cáo cá nhân: thời gian chủ trì chỉ tính việc mình chủ trì; phần phối hợp chỉ tính phần của mình
    const tinhCT = !canhan || t.part === 'Chủ trì';
    if (tinhCT && thucHien != null) { tg.ct += thucHien; tg.nCT++; if (tongCT != null) { tg.ctTong += tongCT; tg.nCTTong++; } }
    // lượt phối hợp: bỏ phần "Không ghi nhận" (việc giao trước bản 15.7 đã đóng, không có mốc phối hợp)
    for (const p of (canhan ? cd.phoiHop.filter(p => p.uid === opts.nguoi?.name) : cd.phoiHop).filter(p => p.trangThai !== 'khong')) {
      tg.luotPH++;
      if (['xong', 'duyet'].includes(p.trangThai)) tg.xongPH++;
      if (p.trangThai === 'duyet') tg.duyetPH++;
      const d = thoiGianBuoc(p);
      if (d != null) { tg.ph += d; tg.nPH++; }
    }
    const phoiHop = cd.phoiHop.length ? cd.phoiHop.map(p => p.label + ': ' + TRANG_THAI_PHAN[p.trangThai].toLowerCase() + (thoiGianBuoc(p) != null ? ' (' + thoiLuong(thoiGianBuoc(p)) + ')' : '')).join('\n')
      : (t.partnerLabels || (Array.isArray(t.partners) ? t.partners : [])).join(', ');
    const chuTri = t.assignee || t.ownerLabel || (canhan ? t.owner : '') || '';
    const vanBan = t.output?.number ? t.output.number + (t.output.issued ? ', ngày ' + ngay(t.output.issued) : '') : '';
    const lech = r?.difference == null ? '' : r.difference < 0 ? 'Sớm ' + (-r.difference) + ' ngày' : r.difference > 0 ? 'Muộn ' + r.difference + ' ngày' : '';
    return { t, cd, ct, r, thucHien, tongCT, tgMinh, tongMinh, minh, phoiHop, chuTri, vanBan, lech, ketQua: t.alert || '', tienDo: progressOf(t) };
  });
  // theo người chủ trì
  const nhom = new Map();
  for (const d of dong) {
    const k = d.chuTri || 'Chưa phân công';
    if (!nhom.has(k)) nhom.set(k, { ten: k, tong: 0, xong: 0, dung: 0, tre: 0, chua: 0, quaHan: 0, tg: 0, nTG: 0, tgTong: 0, nTGTong: 0 });
    const g = nhom.get(k);
    g.tong++;
    if (d.t.phase === 'done') { g.xong++; if (['Vượt tiến độ', 'Hoàn thành đúng hạn'].includes(d.ketQua)) g.dung++; if (d.ketQua === 'Trễ hạn') g.tre++; }
    else { g.chua++; if (d.ketQua === 'Quá hạn') g.quaHan++; }
    if (d.thucHien != null) { g.tg += d.thucHien; g.nTG++; if (d.tongCT != null) { g.tgTong += d.tongCT; g.nTGTong++; } }
  }
  const theoNguoi = [...nhom.values()].sort((a, b) => b.tong - a.tong || a.ten.localeCompare(b.ten, 'vi'));
  const s = { tong: rows.length, xong: done.length, vuot: kq('Vượt tiến độ'), dung: kq('Hoàn thành đúng hạn'), tre: kq('Trễ hạn'), thieu: kq('Hoàn thành thiếu mốc'),
    choGiao: rows.filter(t => t.phase === 'intake').length, dang: rows.filter(t => ['assigned', 'active', 'returned'].includes(t.phase)).length,
    quaHan: rows.filter(t => t.alert === 'Quá hạn').length, choDuyet: rows.filter(t => t.phase === 'submitted').length,
    chuTri: rows.filter(t => t.part === 'Chủ trì').length, phoiHop: rows.filter(t => t.part === 'Phối hợp').length };
  s.chua = s.tong - s.xong;
  // kỳ báo cáo
  const by = MOC[q.get('by')] || 'ngày tiếp nhận', from = q.get('from'), to = q.get('to');
  const ky = from && to ? 'từ ngày ' + ngay(from) + ' đến ngày ' + ngay(to) : from ? 'từ ngày ' + ngay(from) + ' đến ngày ' + ngay(today) : to ? 'đến ngày ' + ngay(to) : 'tính đến ngày ' + ngay(today);
  const phamVi = [canhan ? '' : q.get('person') && (opts.people || []).find(p => p.name === q.get('person'))?.label ? 'người thực hiện: ' + opts.people.find(p => p.name === q.get('person')).label : '',
    canhan && opts.vaiTro && opts.vaiTro !== 'all' ? 'vai trò: ' + (opts.vaiTro === 'lead' ? 'chủ trì' : 'phối hợp') : '',
    q.get('status') ? 'trạng thái: ' + q.get('status').toLowerCase() : '', !canhan && q.get('q') ? 'từ khóa: ' + q.get('q') : ''].filter(Boolean);
  return { dong, theoNguoi, s, tg, ky, kyTheo: from || to ? by : '', phamVi, canhan };
}
const binhQuan = (tong, n) => n ? thoiLuong(tong / n) : '';

// ---------- WORD ----------
const FONT = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/>';
function runs(m, sz, base = {}) {
  let b = !!base.b, i = !!base.i, u = !!base.u, out = '', cur = '';
  const flush = () => {
    if (!cur) return;
    cur.split('\n').forEach((part, k) => {
      out += '<w:r><w:rPr>' + FONT + (b ? '<w:b/><w:bCs/>' : '') + (i ? '<w:i/><w:iCs/>' : '') + '<w:sz w:val="' + Math.round(sz * 2) + '"/><w:szCs w:val="' + Math.round(sz * 2) + '"/>' + (u ? '<w:u w:val="single"/>' : '') + '</w:rPr>' + (k ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + x(part) + '</w:t></w:r>';
    });
    cur = '';
  };
  for (const tok of String(m).split(/(\{\/?[biu]\}|\{tab\})/)) {
    if (tok === '{b}') { flush(); b = true; } else if (tok === '{/b}') { flush(); b = false; }
    else if (tok === '{i}') { flush(); i = true; } else if (tok === '{/i}') { flush(); i = false; }
    else if (tok === '{u}') { flush(); u = true; } else if (tok === '{/u}') { flush(); u = false; }
    else if (tok === '{tab}') { flush(); out += '<w:r><w:rPr>' + FONT + '<w:sz w:val="' + Math.round(sz * 2) + '"/></w:rPr><w:tab/></w:r>'; }
    else cur += tok;
  }
  flush();
  return out;
}
// o: jc, sz, first, left, before, after, line (twip), exact, keep, tabDot (vị trí tab dẫn chấm), sect (sectPr cuối đoạn)
function P(m, o = {}) {
  const sz = o.sz || 14;
  let p = '<w:pPr>' + (o.keep ? '<w:keepNext/>' : '') + '<w:widowControl/>';
  if (o.tabDot) p += '<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="' + o.tabDot + '"/></w:tabs>';
  p += '<w:spacing w:before="' + (o.before ?? 0) + '" w:after="' + (o.after ?? 0) + '" w:line="' + (o.line ?? 240) + '" w:lineRule="' + (o.exact ? 'exact' : 'auto') + '"/>';
  if (o.first || o.left) p += '<w:ind w:left="' + (o.left || 0) + '" w:firstLine="' + (o.first || 0) + '"/>';
  p += '<w:jc w:val="' + (o.jc || 'left') + '"/><w:rPr>' + FONT + '<w:sz w:val="' + sz * 2 + '"/><w:szCs w:val="' + sz * 2 + '"/></w:rPr>' + (o.sect || '') + '</w:pPr>';
  return '<w:p>' + p + runs(m, sz) + '</w:p>';
}
// thân văn bản: cỡ 15, căn đều, thụt đầu dòng 10 mm, cách đoạn trước 6 pt, giãn dòng chính xác 19 pt
const B = (m, o = {}) => P(m, { jc: 'both', sz: 15, first: 567, before: 120, line: 380, exact: true, ...o });
const C = (m, sz = 14, o = {}) => P(m, { jc: 'center', sz, ...o });
const TC = (w, paras, o = {}) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (o.span > 1 ? '<w:gridSpan w:val="' + o.span + '"/>' : '') + (o.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fill + '"/>' : '') + '<w:vAlign w:val="' + (o.v || 'top') + '"/></w:tcPr>' + paras + '</w:tc>';
const TR = (cells, head) => '<w:tr><w:trPr><w:cantSplit/>' + (head ? '<w:tblHeader/>' : '') + '</w:trPr>' + cells + '</w:tr>';
function TBL(grid, rows, khung) {
  const tot = grid.reduce((a, b) => a + b, 0);
  const vien = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => '<w:' + k + (khung ? ' w:val="single" w:sz="4" w:space="0" w:color="000000"/>' : ' w:val="nil"/>')).join('');
  const le = khung ? '<w:top w:w="28" w:type="dxa"/><w:left w:w="85" w:type="dxa"/><w:bottom w:w="28" w:type="dxa"/><w:right w:w="85" w:type="dxa"/>' : '<w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/>';
  return '<w:tbl><w:tblPr><w:tblW w:w="' + tot + '" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>' + vien + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar>' + le + '</w:tblCellMar></w:tblPr><w:tblGrid>' + grid.map(g => '<w:gridCol w:w="' + g + '"/>').join('') + '</w:tblGrid>' + rows + '</w:tbl>';
}
// "ĐẢNG CỘNG SẢN VIỆT NAM" đậm 15, đường kẻ là shape (thẳng, đen, 0,5 pt) dài 207 pt sát mép dưới chữ, không đè dấu nặng
// (theo bản người dùng sửa tay ngày 28/11/2026 và quy tắc ngày 02/12/2026: không dùng gạch chân).
let soHinh = 0;
// v16.0: không ghi mục thư mục vào tệp nén (Word từng từ chối mở qua dịch vụ đồng soạn thảo trên mây khi tệp có mục thư mục)
function khongThuMuc(z) { const goc = z.file.bind(z); z.file = (path, data) => goc(path, data, { createFolders: false }); return z; }
function dcsvn(cellTw) {
  const LEN = 2628900, offV = 241935, offH = cellTw === 4794 ? 205740 : Math.round((cellTw / 20 - 207) / 2 * 12700);
  const id = ++soHinh, pt = v => (Math.round(v / 127) / 100).toString();
  const ve = '<w:r><w:rPr>' + FONT + '<w:b/><w:bCs/><w:noProof/><w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>' +
    '<wp:anchor distT="0" distB="0" distL="114300" distR="114300" simplePos="0" relativeHeight="' + (251659264 + id) + '" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">' +
    '<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:posOffset>' + offH + '</wp:posOffset></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>' + offV + '</wp:posOffset></wp:positionV>' +
    '<wp:extent cx="' + LEN + '" cy="0"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="' + id + '" name="Straight Connector ' + id + '"/><wp:cNvGraphicFramePr/>' +
    '<a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvCnPr/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + LEN + '" cy="0"/></a:xfrm>' +
    '<a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="6350"><a:solidFill><a:srgbClr val="000000"/></a:solidFill><a:miter lim="800000"/></a:ln></wps:spPr><wps:bodyPr/></wps:wsp></a:graphicData></a:graphic>' +
    '</wp:anchor></w:drawing></mc:Choice><mc:Fallback><w:pict><v:line id="Straight Connector ' + id + '" style="position:absolute;z-index:' + (251659264 + id) + ';mso-position-horizontal-relative:text;mso-position-vertical-relative:text" from="' + pt(offH) + 'pt,' + pt(offV) + 'pt" to="' + pt(offH + LEN) + 'pt,' + pt(offV) + 'pt" strokecolor="black" strokeweight=".5pt"/></w:pict></mc:Fallback></mc:AlternateContent></w:r>';
  return '<w:p><w:pPr><w:widowControl/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/><w:rPr>' + FONT + '<w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr></w:pPr>' + ve + runs('{b}ĐẢNG CỘNG SẢN VIỆT NAM{/b}', 15) + '</w:p>';
}
const PORTRAIT_TW = 9354, LANDSCAPE_TW = 14286, HG = [4560, 4794];
const sect = (ngang, cuoi) => '<w:sectPr><w:headerReference w:type="default" r:id="rIdH"/>' + (ngang ? '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>' : '<w:pgSz w:w="11906" w:h="16838"/>') +
  '<w:pgMar w:top="1134" w:right="851" w:bottom="1134" w:left="1701" w:header="567" w:footer="567" w:gutter="0"/>' + (cuoi ? '' : '<w:pgNumType w:start="1"/>') + '<w:cols w:space="720"/>' + (cuoi ? '' : '<w:titlePg/>') + '<w:docGrid w:linePitch="360"/></w:sectPr>';
// bảng kẻ khung: hàng tiêu đề lặp lại khi sang trang, mọi hàng không tách trang
function bang(grid, head, data, sz, canh = []) {
  const o = (v, j, d) => P(String(v ?? ''), { jc: canh[j] || (d ? 'left' : 'center'), sz, before: 20, after: 20 });
  return TBL(grid, TR(head.map((h, j) => TC(grid[j], P('{b}' + h + '{/b}', { jc: 'center', sz, before: 20, after: 20 }), { v: 'center' })).join(''), true) +
    data.map(r => TR(r.map((v, j) => TC(grid[j], o(v, j, true))).join(''))).join(''), true);
}
function word(L, today, opts) {
  const { s, tg, dong, theoNguoi, canhan } = L;
  const ten = canhan ? (opts.nguoi?.label || '') : '';
  let body = '';
  // 1. Đầu văn bản (bảng 2 cột không khung)
  const trai1 = C(CQ_TREN, 14) + C('{b}' + CQ + '{/b}', 14) + C('*', 14);
  const trai2 = canhan ? '' : C('Số       -BC/BXDĐ', 14);
  body += TBL(HG, TR(TC(HG[0], trai1) + TC(HG[1], dcsvn(HG[1]))) + TR(TC(HG[0], trai2 || C('', 14)) + TC(HG[1], C('{i}' + DIA_DANH + ', ' + ngayDang(today) + '{/i}', 14))), false);
  // 2. Tên loại, trích yếu
  body += C('{b}BÁO CÁO{/b}', 16, { before: 360 }) + C('{b}' + (canhan ? 'kết quả thực hiện nhiệm vụ của cá nhân' : 'kết quả thực hiện nhiệm vụ') + ' ' + L.ky + '{/b}', 14, { before: 40 }) + C('-----', 14, { before: 0, after: 120 });
  // 3. Mở đầu
  if (canhan) {
    body += B('Họ và tên: ' + ten + (opts.nguoi?.position ? '; chức vụ: ' + opts.nguoi.position : '') + '.');
    body += B('Tôi báo cáo kết quả thực hiện nhiệm vụ được giao ' + L.ky + (L.kyTheo ? ' (tính theo ' + L.kyTheo + ')' : '') + (L.phamVi.length ? ', ' + L.phamVi.join('; ') : '') + ' như sau:');
  } else {
    body += B('Ban Xây dựng Đảng báo cáo kết quả thực hiện nhiệm vụ ' + L.ky + (L.kyTheo ? ' (tính theo ' + L.kyTheo + ')' : '') + (L.phamVi.length ? ', phạm vi ' + L.phamVi.join('; ') : '') + ' như sau:');
  }
  // 4. Kết quả
  body += B('{b}I. KẾT QUẢ THỰC HIỆN NHIỆM VỤ{/b}', { keep: true });
  body += B('{b}1. Số lượng, tiến độ{/b}', { keep: true });
  body += B('Tổng số nhiệm vụ: ' + so2(s.tong) + ' nhiệm vụ' + (canhan ? ' (chủ trì ' + so2(s.chuTri) + ', phối hợp ' + so2(s.phoiHop) + ')' : '') + '. Trong đó:');
  body += B('- Đã hoàn thành: ' + so2(s.xong) + ' nhiệm vụ (đạt ' + tyLe(s.xong, s.tong) + ')' + (s.xong ? ', gồm: vượt tiến độ ' + so2(s.vuot) + '; đúng hạn ' + so2(s.dung) + '; trễ hạn ' + so2(s.tre) + (s.thieu ? '; chưa đủ mốc đối chiếu hạn ' + so2(s.thieu) : '') : '') + '.');
  body += B('- Chưa hoàn thành: ' + so2(s.chua) + ' nhiệm vụ' + (s.chua ? ', gồm: ' + [s.choGiao ? 'chờ giao việc ' + so2(s.choGiao) : '', 'đang thực hiện ' + so2(s.dang) + (s.quaHan ? ' (trong đó quá hạn ' + so2(s.quaHan) + ')' : ''), s.choDuyet ? 'chờ Văn thư duyệt ' + so2(s.choDuyet) : ''].filter(Boolean).join('; ') : '') + '.');
  body += B('{b}2. Thời gian thực hiện{/b}', { keep: true });
  // v16.5: thời gian từng công đoạn tính riêng (không cộng dồn), tổng từ khi giao việc ghi trong ngoặc
  const bqCT = binhQuan(tg.ct, tg.nCT), bqCTTong = binhQuan(tg.ctTong, tg.nCTTong), bqPH = binhQuan(tg.ph, tg.nPH);
  body += B('- Phần phối hợp' + (canhan ? ' của bản thân' : '') + ': ' + (tg.luotPH ? so2(tg.luotPH) + ' lượt phối hợp, đã hoàn thành ' + so2(tg.xongPH) + ' lượt (người chủ trì đã duyệt ' + so2(tg.duyetPH) + ' lượt)' + (bqPH ? '; thời gian bình quân từ khi được giao đến khi hoàn thành phần phối hợp ' + bqPH : '') : 'không có') + '.');
  body += B('- ' + (canhan ? 'Nhiệm vụ chủ trì' : 'Người chủ trì') + ': ' + (bqCT ? 'thời gian bình quân của công đoạn chủ trì ' + bqCT + (bqCTTong ? ' (tổng từ khi giao việc đến khi báo hoàn thành ' + bqCTTong + ')' : '') + ', tính trên ' + so2(tg.nCT) + ' nhiệm vụ đủ mốc' : 'chưa có nhiệm vụ đủ mốc giao và hoàn thành để tính thời gian') + '.');
  body += B('{i}Thời gian từng công đoạn tính riêng, không cộng dồn: phần phối hợp tính từ khi được giao đến khi hoàn thành; công đoạn chủ trì tính từ khi phần phối hợp cuối cùng hoàn thành (không có phối hợp thì từ khi giao việc) đến khi báo hoàn thành.{/i}');
  if (!canhan) {
    body += B('{b}3. Kết quả theo người chủ trì{/b}', { keep: true, after: 120 });
    const g = [700, 2500, 900, 1100, 1250, 900, 1100, 904];
    body += theoNguoi.length ? bang(g, ['STT', 'Người chủ trì', 'Tổng số', 'Hoàn thành', 'Đúng hạn, vượt tiến độ', 'Trễ hạn', 'Chưa hoàn thành', 'Quá hạn'],
      theoNguoi.map((r, i) => [i + 1, r.ten, r.tong, r.xong, r.dung, r.tre, r.chua, r.quaHan]), 13, ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center']) : B('Không có nhiệm vụ trong phạm vi báo cáo.');
    body += B('(Chi tiết từng nhiệm vụ và thời gian thực hiện tại Phụ lục kèm theo.)', { before: 120 });
  } else body += B('(Chi tiết từng nhiệm vụ và thời gian thực hiện tại Phụ lục kèm theo.)');
  // 5. Nhận xét – để trống, dòng chấm cho người báo cáo tự ghi
  body += B('{b}II. ' + (canhan ? 'TỰ NHẬN XÉT, ĐỀ XUẤT' : 'NHẬN XÉT, ĐỀ XUẤT') + '{/b}', { keep: true });
  for (const k of ['1. Ưu điểm: ', '2. Hạn chế, nguyên nhân: ', '3. Đề xuất, kiến nghị: ']) body += B(k + '{tab}', { tabDot: PORTRAIT_TW }) + B('{tab}', { first: 0, tabDot: PORTRAIT_TW });
  // 6. Nơi nhận, khối ký (giữ với đoạn trước)
  const ky = canhan ? C('{b}NGƯỜI BÁO CÁO{/b}', 14) : C('{b}TRƯỞNG BAN{/b}', 14);
  const kyTen = (canhan ? ten : opts.kyTen) || '';
  const khoiKy = ky + C('', 14) + C('', 14) + C('', 14) + C('', 14) + C(kyTen ? '{b}' + kyTen + '{/b}' : '', 14);
  const noiNhan = canhan ? C('', 14) : P('{u}Nơi nhận:{/u}', { sz: 14 }) + P('- Thường trực Đảng ủy xã (để báo cáo);', { sz: 12 }) + P('- Lưu Ban Xây dựng Đảng.', { sz: 12 });
  body += P('', { sz: 14, before: 120, keep: true });
  body += TBL(HG, TR(TC(HG[0], noiNhan) + TC(HG[1], khoiKy)), false);
  // 7. Hết phần báo cáo (khổ dọc) → Phụ lục khổ ngang
  body += P('', { sz: 2, line: 20, exact: true, sect: sect(false, false) });
  body += C('{b}PHỤ LỤC{/b}', 14) + C('{b}DANH SÁCH NHIỆM VỤ VÀ THỜI GIAN THỰC HIỆN{/b}', 14, { before: 40 });
  body += C('{i}(Kèm theo Báo cáo ' + (canhan ? 'ngày ' + ngay(today) + ' của đồng chí ' + ten : 'số      -BC/BXDĐ, ngày ' + ngay(today) + ' của Ban Xây dựng Đảng') + '){/i}', 14, { before: 40 }) + C('-----', 14, { after: 120 });
  // v16.5: thời gian công đoạn (không cộng dồn), tổng từ khi giao trong ngoặc
  const tgCell = d => {
    if (canhan && d.minh) return d.tgMinh != null ? 'Phần phối hợp: ' + chuThoiGian(d.tgMinh, d.tongMinh) : '—';
    return d.thucHien != null ? 'Chủ trì: ' + chuThoiGian(d.thucHien, d.tongCT) : '—';
  };
  const ketQuaCell = d => [d.ketQua, d.lech, d.tienDo != null && d.t.phase !== 'done' ? 'Tiến độ ' + d.tienDo + '%' : ''].filter(Boolean).join('\n');
  const g2 = canhan ? [650, 2550, 950, 1900, 1300, 1300, 1300, 1450, 1100, 1786] : [650, 2700, 1350, 1850, 1300, 1300, 1300, 1450, 1100, 1286];
  const head2 = canhan ? ['STT', 'Nhiệm vụ', 'Vai trò', 'Chủ trì, phối hợp', 'Ngày giao', 'Hạn', 'Ngày hoàn thành', 'Thời gian thực hiện', 'Kết quả', 'Văn bản đầu ra']
    : ['STT', 'Nhiệm vụ', 'Chủ trì', 'Phối hợp', 'Ngày giao', 'Hạn', 'Ngày hoàn thành', 'Thời gian thực hiện', 'Kết quả', 'Văn bản đầu ra'];
  const data2 = dong.map((d, i) => canhan
    ? [i + 1, d.t.title + '\n(' + d.t.id + ')', d.t.part || '', (d.t.part === 'Chủ trì' ? '' : 'Chủ trì: ' + d.chuTri + '\n') + (d.phoiHop ? 'Phối hợp: ' + d.phoiHop : ''), ngay(d.t.assigned), ngay(d.t.deadline), ngay(d.t.phase === 'done' ? d.t.finished : ''), tgCell(d), ketQuaCell(d), d.vanBan]
    : [i + 1, d.t.title + '\n(' + d.t.id + ')', d.chuTri, d.phoiHop, ngay(d.t.assigned), ngay(d.t.deadline), ngay(d.t.phase === 'done' ? d.t.finished : ''), tgCell(d), ketQuaCell(d), d.vanBan]);
  body += dong.length ? bang(g2, head2, data2, 12, ['center', 'left', canhan ? 'center' : 'left', 'left', 'center', 'center', 'center', 'left', 'left', 'left']) : B('Không có nhiệm vụ trong phạm vi báo cáo.');
  body += P('', { sz: 2, line: 20, exact: true });
  return body + sect(true, true);
}
function goiWord(body, tieuDe) {
  const nsW = 'xmlns:w="' + ns + 'wordprocessingml/2006/main" xmlns:r="' + rel + '"';
  const nsDoc = nsW + ' xmlns:mc="' + ns + 'markup-compatibility/2006" xmlns:wp="' + ns + 'drawingml/2006/wordprocessingDrawing" xmlns:a="' + ns + 'drawingml/2006/main" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"';
  const xml = s => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s;
  const rpr = '<w:rPr>' + FONT + '<w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr>';
  const z = khongThuMuc(new Zip());
  z.file('[Content_Types].xml', xml('<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="' + mime + 'wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + mime + 'wordprocessingml.styles+xml"/>' +
    '<Override PartName="/word/settings.xml" ContentType="' + mime + 'wordprocessingml.settings+xml"/><Override PartName="/word/header1.xml" ContentType="' + mime + 'wordprocessingml.header+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'));
  z.file('_rels/.rels', xml('<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="' + ns + 'package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'));
  z.file('word/_rels/document.xml.rels', xml('<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rIdS" Type="' + rel + '/styles" Target="styles.xml"/><Relationship Id="rIdT" Type="' + rel + '/settings" Target="settings.xml"/><Relationship Id="rIdH" Type="' + rel + '/header" Target="header1.xml"/></Relationships>'));
  z.file('word/document.xml', xml('<w:document ' + nsDoc + '><w:body>' + body + '</w:body></w:document>'));
  z.file('word/header1.xml', xml('<w:hdr ' + nsW + '><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r>' + rpr + '<w:fldChar w:fldCharType="begin"/></w:r><w:r>' + rpr + '<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r>' + rpr + '<w:fldChar w:fldCharType="separate"/></w:r><w:r>' + rpr + '<w:t>2</w:t></w:r><w:r>' + rpr + '<w:fldChar w:fldCharType="end"/></w:r></w:p></w:hdr>'));
  z.file('word/styles.xml', xml('<w:styles ' + nsW + '><w:docDefaults><w:rPrDefault><w:rPr>' + FONT + '<w:sz w:val="28"/><w:szCs w:val="28"/><w:lang w:val="vi-VN" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:widowControl/></w:pPr></w:style><w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>' +
    '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:basedOn w:val="Normal"/></w:style></w:styles>'));
  z.file('word/settings.xml', xml('<w:settings ' + nsW + '><w:zoom w:percent="100"/><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>'));
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  z.file('docProps/core.xml', xml('<cp:coreProperties xmlns:cp="' + ns + 'package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + x(tieuDe) + '</dc:title><dc:creator>Ban Xây dựng Đảng Đảng ủy xã Thạnh Quới</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>'));
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

// ---------- EXCEL: một trang tính ----------
const cot = n => { let s = ''; for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
// kiểu ô (cellXfs) – chỉ số dùng bên dưới
const K = { thuong: 1, giua: 2, giuaDam: 3, ngayNghieng: 4, dcsvn: 5, tieuDe: 6, muc: 7, dauBang: 8, chu: 9, chuGiua: 10, soNguyen: 11, soThapPhan: 12, noiNhan: 13, ghiChu: 14, chuDam: 15, kyGiua: 16 };
function kieu() {
  const fonts = ['<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>', ...[[12], [12, 'b'], [12, 'i'], [13, 'b'], [14, 'b'], [12, 'u'], [11, 'i']].map(([sz, f]) => '<font>' + (f === 'b' ? '<b/>' : f === 'i' ? '<i/>' : f === 'u' ? '<u/>' : '') + '<sz val="' + sz + '"/><name val="Times New Roman"/><family val="1"/></font>')];
  // fontId: 1 TNR12, 2 TNR12 đậm, 3 TNR12 nghiêng, 4 TNR13 đậm, 5 TNR14 đậm, 6 TNR12 gạch chân, 7 TNR11 nghiêng
  const vienDu = '<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>';
  const vienDuoi = '<border><left/><right/><top/><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>';
  const xf = (font, { h = 'left', v = 'center', wrap = true, border = 0, fill = 0, num = 0, shrink = false } = {}) => '<xf numFmtId="' + num + '" fontId="' + font + '" fillId="' + fill + '" borderId="' + border + '" xfId="0" applyFont="1" applyBorder="1" applyFill="1" applyAlignment="1"' + (num ? ' applyNumberFormat="1"' : '') + '><alignment horizontal="' + h + '" vertical="' + v + '"' + (wrap ? ' wrapText="1"' : '') + (shrink ? ' shrinkToFit="1"' : '') + '/></xf>';
  const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    xf(1), xf(1, { h: 'center' }), xf(2, { h: 'center' }), xf(3, { h: 'center', wrap: false, shrink: true }), xf(4, { h: 'center', wrap: false, border: 2 }), xf(5, { h: 'center' }), xf(2, { wrap: false }),
    xf(2, { h: 'center', border: 1, fill: 2 }), xf(1, { v: 'top', border: 1 }), xf(1, { h: 'center', v: 'top', border: 1 }), xf(1, { h: 'center', v: 'top', border: 1, wrap: false }),
    xf(1, { h: 'center', v: 'top', border: 1, wrap: false, num: 164 }), xf(6, { wrap: false }), xf(7, { wrap: false }), xf(2, { v: 'top', border: 1 }), xf(2, { h: 'center', wrap: false })];
  return '<styleSheet xmlns="' + ns + 'spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0"/></numFmts><fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>' + vienDu + vienDuoi + '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}
function excel(L, today, opts) {
  const { s, tg, dong, theoNguoi, canhan } = L;
  // v16.5: cột thời gian là thời gian công đoạn (không cộng dồn); cột kế bên là tổng từ khi giao
  const C2 = canhan
    ? [['STT', 5], ['Mã', 12], ['Nhiệm vụ', 44], ['Vai trò', 10], ['Chủ trì', 20], ['Phối hợp', 28], ['Ngày nhận văn bản', 11], ['Ngày giao', 11], ['Hạn', 11], ['Ngày hoàn thành', 11], ['Thời gian thực hiện (giờ)', 11], ['Tổng từ khi giao (giờ)', 11], ['Kết quả', 17], ['Lệch hạn', 11], ['Tiến độ (%)', 8], ['Văn bản đầu ra', 22], ['Trích yếu văn bản đầu ra', 34]]
    : [['STT', 5], ['Mã', 12], ['Nhiệm vụ', 44], ['Chủ trì', 20], ['Phối hợp', 28], ['Ngày nhận văn bản', 11], ['Ngày giao', 11], ['Hạn', 11], ['Ngày hoàn thành', 11], ['Chủ trì thực hiện (giờ)', 11], ['Tổng từ khi giao (giờ)', 11], ['Phối hợp đã hoàn thành', 10], ['Kết quả', 17], ['Lệch hạn', 11], ['Tiến độ (%)', 8], ['Văn bản đầu ra', 22], ['Trích yếu văn bản đầu ra', 34]];
  const W = C2.map(c => c[1]), N = W.length;
  const cells = new Map(), merges = [], heights = new Map();
  const put = (r, c, v, st) => { if (!cells.has(r)) cells.set(r, new Map()); cells.get(r).set(c, { v, st }); };
  const gop = (r, c1, c2, v, st, r2 = r) => { for (let i = r; i <= r2; i++) for (let j = c1; j <= c2; j++) put(i, j, i === r && j === c1 ? v : '', st); if (c2 > c1 || r2 > r) merges.push(cot(c1) + r + ':' + cot(c2) + r2); };
  // khối bên phải đầu văn bản: dải cột liền nhau ở nửa phải có bề rộng gần ~34 ký tự (đường kẻ dưới "ĐẢNG CỘNG SẢN VIỆT NAM" dài gần bằng dòng chữ)
  let phai = [N - 3, N - 1], tot = 1e9;
  for (let b = N - 1; b >= Math.floor(N / 2); b--) for (let a = b; a >= Math.floor(N / 2); a--) { const w = W.slice(a, b + 1).reduce((p, q) => p + q, 0); if (w >= 30 && Math.abs(w - 34) < tot) { tot = Math.abs(w - 34); phai = [a, b]; } if (w >= 30) break; }
  const trai = [0, 2];
  let r = 1;
  gop(r, ...trai, CQ_TREN, K.giua); gop(r, ...phai, 'ĐẢNG CỘNG SẢN VIỆT NAM', K.dcsvn); r++;
  gop(r, ...trai, CQ, K.giuaDam); gop(r, ...phai, DIA_DANH + ', ' + ngayDang(today), K.ngayNghieng); r++;
  gop(r, ...trai, '*', K.giua); if (!canhan) { r++; gop(r, ...trai, 'Số       -BC/BXDĐ', K.giua); }
  r += 2;
  gop(r, 0, N - 1, canhan ? 'BÁO CÁO KẾT QUẢ THỰC HIỆN NHIỆM VỤ CỦA CÁ NHÂN' : 'BÁO CÁO KẾT QUẢ THỰC HIỆN NHIỆM VỤ', K.tieuDe); heights.set(r, 21); r++;
  gop(r, 0, N - 1, '(' + L.ky.charAt(0).toUpperCase() + L.ky.slice(1) + (L.kyTheo ? ', tính theo ' + L.kyTheo : '') + (L.phamVi.length ? '; ' + L.phamVi.join('; ') : '') + ')', K.ngayNghieng); r++;
  if (canhan) { r++; gop(r, 0, N - 1, 'Họ và tên: ' + (opts.nguoi?.label || '') + (opts.nguoi?.position ? '; chức vụ: ' + opts.nguoi.position : ''), K.thuong); }
  // I. Tổng hợp
  r += 2; gop(r, 0, N - 1, 'I. KẾT QUẢ CHUNG', K.muc); r++;
  gop(r, 1, 2, 'Chỉ tiêu', K.dauBang); put(r, 3, 'Số lượng', K.dauBang); put(r, 4, 'Tỷ lệ (%)', K.dauBang); r++;
  const ty = (a) => s.tong ? Math.round(1000 * a / s.tong) / 10 : '';
  const chiTieu = [['Tổng số nhiệm vụ', s.tong, s.tong ? 100 : ''], ...(canhan ? [['- Chủ trì', s.chuTri, ty(s.chuTri)], ['- Phối hợp', s.phoiHop, ty(s.phoiHop)]] : []),
    ['Đã hoàn thành', s.xong, ty(s.xong)], ['- Vượt tiến độ', s.vuot, ty(s.vuot)], ['- Đúng hạn', s.dung, ty(s.dung)], ['- Trễ hạn', s.tre, ty(s.tre)], ...(s.thieu ? [['- Chưa đủ mốc đối chiếu hạn', s.thieu, ty(s.thieu)]] : []),
    ['Chưa hoàn thành', s.chua, ty(s.chua)], ['- Chờ giao việc', s.choGiao, ty(s.choGiao)], ['- Đang thực hiện', s.dang, ty(s.dang)], ['   Trong đó quá hạn', s.quaHan, ty(s.quaHan)], ['- Chờ Văn thư duyệt', s.choDuyet, ty(s.choDuyet)],
    ['Lượt phối hợp / đã hoàn thành / chủ trì đã duyệt', tg.luotPH ? tg.luotPH + ' / ' + tg.xongPH + ' / ' + tg.duyetPH : 0, ''],
    ['Thời gian phối hợp bình quân (giờ, từ khi được giao đến khi hoàn thành phần phối hợp)', tg.nPH ? soGioThuc(tg.ph / tg.nPH) : '', ''],
    ['Thời gian công đoạn chủ trì bình quân (giờ, từ khi phần phối hợp cuối cùng hoàn thành – không có phối hợp thì từ khi giao – đến khi báo hoàn thành)', tg.nCT ? soGioThuc(tg.ct / tg.nCT) : '', ''],
    ['- Tổng từ khi giao việc đến khi chủ trì báo hoàn thành, bình quân (giờ)', tg.nCTTong ? soGioThuc(tg.ctTong / tg.nCTTong) : '', '']];
  for (const [ten, v, p] of chiTieu) { gop(r, 1, 2, ten, /^[-\s]/.test(ten) ? K.chu : K.chuDam); put(r, 3, v, typeof v === 'number' && !Number.isInteger(v) ? K.soThapPhan : typeof v === 'number' ? K.soNguyen : K.chuGiua); put(r, 4, p, K.soThapPhan); r++; }
  // II. Theo người chủ trì
  if (!canhan) {
    r++; gop(r, 0, N - 1, 'II. KẾT QUẢ THEO NGƯỜI CHỦ TRÌ', K.muc); r++;
    const h2 = ['STT', 'Người chủ trì', '', 'Tổng số', 'Hoàn thành', 'Đúng hạn, vượt tiến độ', 'Trễ hạn', 'Chưa hoàn thành', 'Trong đó quá hạn', 'Thời gian công đoạn chủ trì bình quân (giờ)', 'Tổng từ khi giao, bình quân (giờ)'];
    put(r, 0, h2[0], K.dauBang); gop(r, 1, 2, h2[1], K.dauBang); h2.slice(3).forEach((h, j) => put(r, 3 + j, h, K.dauBang)); r++;
    theoNguoi.forEach((g, i) => { put(r, 0, i + 1, K.soNguyen); gop(r, 1, 2, g.ten, K.chu); [g.tong, g.xong, g.dung, g.tre, g.chua, g.quaHan].forEach((v, j) => put(r, 3 + j, v, K.soNguyen)); put(r, 9, g.nTG ? soGioThuc(g.tg / g.nTG) : '', K.soThapPhan); put(r, 10, g.nTGTong ? soGioThuc(g.tgTong / g.nTGTong) : '', K.soThapPhan); r++; });
  }
  // III. Danh sách nhiệm vụ
  r++; gop(r, 0, N - 1, (canhan ? 'II.' : 'III.') + ' DANH SÁCH NHIỆM VỤ VÀ THỜI GIAN THỰC HIỆN', K.muc); r++;
  const dauBang = r;
  C2.forEach(([h], j) => put(r, j, h, K.dauBang)); r++;
  dong.forEach((d, i) => {
    const ph = d.cd.phoiHop.filter(p => p.trangThai !== 'khong'), phXong = ph.length ? ph.filter(p => ['xong', 'duyet'].includes(p.trangThai)).length + '/' + ph.length : '';
    const v = canhan
      ? [i + 1, d.t.id, d.t.title, d.t.part || '', d.chuTri, d.phoiHop, ngay(d.t.received), ngay(d.t.assigned), ngay(d.t.deadline), ngay(d.t.phase === 'done' ? d.t.finished : ''), soGioThuc(d.tgMinh), d.tgMinh != null ? soGioThuc(d.tongMinh) : null, d.ketQua, d.lech, d.tienDo ?? '', d.vanBan, d.t.output?.title || '']
      : [i + 1, d.t.id, d.t.title, d.chuTri, d.phoiHop, ngay(d.t.received), ngay(d.t.assigned), ngay(d.t.deadline), ngay(d.t.phase === 'done' ? d.t.finished : ''), soGioThuc(d.thucHien), d.thucHien != null ? soGioThuc(d.tongCT) : null, phXong, d.ketQua, d.lech, d.tienDo ?? '', d.vanBan, d.t.output?.title || ''];
    v.forEach((val, j) => {
      const so = typeof val === 'number';
      put(r, j, val ?? '', so ? (Number.isInteger(val) ? K.soNguyen : K.soThapPhan) : /^(STT|Ngày|Hạn|Vai trò|Mã|Tiến độ|Lệch hạn|Phối hợp đã)/.test(C2[j][0]) ? K.chuGiua : K.chu);
    });
    r++;
  });
  const cuoiBang = r - 1;
  // Khối ký
  r += 2;
  if (!canhan) { put(r, 1, 'Nơi nhận:', K.noiNhan); put(r + 1, 1, '- Thường trực Đảng ủy xã (để báo cáo);', K.ghiChu); put(r + 2, 1, '- Lưu Ban Xây dựng Đảng.', K.ghiChu); }
  gop(r, ...phai, canhan ? 'NGƯỜI BÁO CÁO' : 'TRƯỞNG BAN', K.kyGiua);
  gop(r + 5, ...phai, (canhan ? opts.nguoi?.label : opts.kyTen) || '', K.kyGiua);
  r += 5;
  // chiều cao dòng ước tính theo độ dài chữ và bề rộng ô (Excel không tự giãn dòng có ô gộp)
  const rongGop = new Map();
  for (const m of merges) { const [a, b] = m.split(':'); const c1 = a.replace(/\d+/, ''), c2 = b.replace(/\d+/, ''), rr = Number(a.replace(/\D+/, '')); const i1 = [...Array(N).keys()].find(i => cot(i) === c1), i2 = [...Array(N).keys()].find(i => cot(i) === c2); rongGop.set(rr + ':' + i1, W.slice(i1, i2 + 1).reduce((p, q) => p + q, 0)); }
  for (const [rr, row] of cells) {
    if (heights.has(rr)) continue;
    let dongMax = 1;
    for (const [c, { v, st }] of row) {
      if (v === '' || v == null || ![K.thuong, K.chu, K.chuGiua, K.chuDam, K.dauBang].includes(st)) continue;
      const rong = (rongGop.get(rr + ':' + c) || W[c]) * (st === K.dauBang || st === K.chuDam ? 0.92 : 1.05);
      const soDong = String(v).split('\n').reduce((n, part) => n + Math.max(1, Math.ceil(part.length / Math.max(4, rong - 1))), 0);
      dongMax = Math.max(dongMax, soDong);
    }
    heights.set(rr, Math.min(409, Math.max(17, dongMax * 15.8 + 2)));
  }
  const maxR = Math.max(...cells.keys());
  let sheetData = '';
  for (let i = 1; i <= maxR; i++) {
    const row = cells.get(i);
    sheetData += '<row r="' + i + '"' + (heights.has(i) ? ' ht="' + heights.get(i) + '" customHeight="1"' : '') + '>';
    if (row) for (const c of [...row.keys()].sort((a, b) => a - b)) {
      const { v, st } = row.get(c), ref = cot(c) + i;
      sheetData += typeof v === 'number' ? '<c r="' + ref + '" s="' + st + '"><v>' + v + '</v></c>' : v === '' || v == null ? '<c r="' + ref + '" s="' + st + '"/>' : '<c r="' + ref + '" s="' + st + '" t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
    }
    sheetData += '</row>';
  }
  const tenTrang = 'Báo cáo';
  const sheet = '<worksheet xmlns="' + ns + 'spreadsheetml/2006/main" xmlns:r="' + rel + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:' + cot(N - 1) + maxR + '"/>' +
    '<sheetViews><sheetView workbookViewId="0" zoomScale="90" zoomScaleNormal="90"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' + W.map((w, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>' +
    '<sheetData>' + sheetData + '</sheetData>' + (dong.length ? '<autoFilter ref="A' + dauBang + ':' + cot(N - 1) + cuoiBang + '"/>' : '') +
    '<mergeCells count="' + merges.length + '">' + merges.map(m => '<mergeCell ref="' + m + '"/>').join('') + '</mergeCells>' +
    '<printOptions horizontalCentered="1"/><pageMargins left="0.45" right="0.35" top="0.55" bottom="0.55" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
    '<headerFooter><oddFooter>&amp;C&amp;"Times New Roman,Regular"&amp;11Trang &amp;P/&amp;N</oddFooter></headerFooter></worksheet>';
  const main = ns + 'spreadsheetml/2006/main';
  const z = khongThuMuc(new Zip());
  const xml = s2 => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s2;
  z.file('[Content_Types].xml', xml('<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="' + mime + 'spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + mime + 'spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="' + mime + 'spreadsheetml.styles+xml"/></Types>'));
  z.file('_rels/.rels', xml('<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'));
  z.file('xl/_rels/workbook.xml.rels', xml('<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + rel + '/styles" Target="styles.xml"/></Relationships>'));
  z.file('xl/workbook.xml', xml('<workbook xmlns="' + main + '" xmlns:r="' + rel + '"><sheets><sheet name="' + tenTrang + '" sheetId="1" r:id="rId1"/></sheets><definedNames>' +
    (dong.length ? '<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' + tenTrang + '\'!$A$' + dauBang + ':$' + cot(N - 1) + '$' + cuoiBang + '</definedName>' : '') +
    '<definedName name="_xlnm.Print_Titles" localSheetId="0">\'' + tenTrang + '\'!$' + dauBang + ':$' + dauBang + '</definedName></definedNames></workbook>'));
  z.file('xl/styles.xml', xml(kieu()));
  z.file('xl/worksheets/sheet1.xml', xml(sheet));
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

// ext: 'docx' | 'xlsx'; rows: nhiệm vụ đã lọc; q: bộ lọc; people: tài khoản; today: 'YYYY-MM-DD'
// opts: { kind: 'ban' | 'canhan', kyTen: họ tên Trưởng ban, nguoi: hồ sơ người báo cáo (cá nhân), vaiTro, chiTiet: Map id → hồ sơ đầy đủ (mốc thời gian) }
export async function office(ext, rows, q, people, today, opts = {}) {
  soHinh = 0;
  const L = soLieu(rows, q, today, { ...opts, people });
  if (ext === 'docx') return goiWord(word(L, today, opts), opts.kind === 'canhan' ? 'Báo cáo kết quả thực hiện nhiệm vụ của cá nhân' : 'Báo cáo kết quả thực hiện nhiệm vụ');
  return excel(L, today, opts);
}

// ===== v16.0 (13/12/2026): Danh sách nhiệm vụ quý gắn với sản phẩm theo danh mục 342 =====
// Word: khổ A4 ngang, thể thức HD 05-HD/VPTW (đầu văn bản 2 cột, tên loại DANH SÁCH, bảng nhóm theo khối, nhóm sản phẩm; Nơi nhận; TRƯỞNG BAN).
// Excel: một trang tính "Danh sách quý", in A4 ngang vừa bề rộng.
// ds: kết quả danhSachQuy() trong model.mjs; opts: { kyTen }
const DS_COT = [['STT', 650], ['Nhiệm vụ', 4100], ['Sản phẩm theo danh mục 342', 2100], ['Chủ trì', 1800], ['Phối hợp', 2000], ['Thời hạn', 1350], ['Định mức (giờ)', 950], ['Ghi chú', 1336]];
const gioSo = phut => phut == null ? '' : Math.round(phut / 6) / 10;
const gioChu = phut => phut == null ? '' : (Math.round(phut / 6) / 10).toLocaleString('vi-VN');
function dongDanhSach(ds) {
  const out = [];
  let stt = 0;
  for (const g of ds.khoi) {
    out.push({ kieu: 'khoi', chu: g.so + '. ' + (g.chuaMa ? g.ten.toUpperCase() + ' (cần gắn mã trước khi gửi)' : g.ten) });
    g.nhom.forEach((n, j) => {
      if (n.ten) out.push({ kieu: 'nhom', chu: (j + 1) + '. ' + n.ten });
      for (const it of n.items) out.push({ kieu: 'viec', v: [++stt, it.t.title + (it.t.id ? '\n(' + it.t.id + ')' : ''), it.p ? it.p.code + ' · ' + it.p.title + (it.qty > 1 ? ' (× ' + it.qty + ')' : '') : '—', it.chuTri || 'Chờ phân công', it.phoiHop || '', ngay(it.t.deadline) || '—', it.phut, it.ghiChu] });
    });
  }
  return out;
}
function wordDanhSach(ds, today, opts) {
  const W = DS_COT.map(c => c[1]), N = W.length, TOT = W.reduce((a, b) => a + b, 0);
  const H2 = [5600, TOT - 5600];
  let body = '';
  const trai = C(CQ_TREN, 14) + C('{b}' + CQ + '{/b}', 14) + C('*', 14);
  body += TBL(H2, TR(TC(H2[0], trai) + TC(H2[1], dcsvn(H2[1]))) + TR(TC(H2[0], C('', 14)) + TC(H2[1], C('{i}' + DIA_DANH + ', ' + ngayDang(today) + '{/i}', 14))), false);
  body += C('{b}DANH SÁCH{/b}', 16, { before: 300 }) + C('{b}nhiệm vụ ' + ds.k.day + ' của Ban Xây dựng Đảng{/b}', 14, { before: 40 }) +
    C('{i}(gắn với sản phẩm theo danh mục tại Quyết định số 342-QĐ/ĐU){/i}', 14, { before: 40 }) + C('-----', 14, { after: 160 });
  const o = (v, j, sz = 12) => P(String(v ?? ''), { jc: [0, 5, 6].includes(j) ? 'center' : 'left', sz, before: 20, after: 20 });
  let rows = TR(DS_COT.map(([h], j) => TC(W[j], P('{b}' + h + '{/b}', { jc: 'center', sz: 12, before: 20, after: 20 }), { v: 'center' })).join(''), true);
  for (const d of dongDanhSach(ds)) {
    if (d.kieu === 'viec') rows += TR(d.v.map((v, j) => TC(W[j], o(j === 6 ? gioChu(v) : v, j))).join(''));
    else rows += TR(TC(TOT, P('{b}' + d.chu + '{/b}', { sz: 12, before: 30, after: 30 }), { span: N, fill: d.kieu === 'khoi' ? 'EDEDED' : 'F7F7F7' }));
  }
  rows += TR(TC(W.slice(0, 6).reduce((a, b) => a + b, 0), P('{b}Tổng cộng: ' + so2(ds.tong.so) + ' nhiệm vụ' + (ds.tong.chuaMa ? ' (chưa gắn mã sản phẩm: ' + so2(ds.tong.chuaMa) + ')' : '') + '{/b}', { sz: 12, before: 30, after: 30, jc: 'right' }), { span: 6 }) +
    TC(W[6], P('{b}' + gioChu(ds.tong.phut) + '{/b}', { sz: 12, jc: 'center', before: 30, after: 30 })) + TC(W[7], P('', { sz: 12 })));
  body += ds.items.length ? TBL(W, rows, true) : B('Chưa có nhiệm vụ trong ' + ds.k.day + '.');
  if (ds.nguoi.length) {
    body += P('{b}Tổng hợp theo người chủ trì{/b}', { sz: 13, before: 200, after: 80, keep: true });
    const g = [700, 4600, 1800, 2000];
    body += bang(g, ['STT', 'Người chủ trì', 'Số nhiệm vụ', 'Định mức (giờ)'], ds.nguoi.map((r, i) => [i + 1, r.ten, r.so, gioChu(r.phut)]), 12, ['center', 'left', 'center', 'center']);
  }
  const noiNhan = P('{u}Nơi nhận:{/u}', { sz: 14 }) + P('- Thường trực Đảng ủy xã (để báo cáo);', { sz: 12 }) + P('- Văn phòng Đảng ủy xã (để theo dõi);', { sz: 12 }) + P('- Cán bộ, công chức Ban (để thực hiện);', { sz: 12 }) + P('- Lưu Ban Xây dựng Đảng.', { sz: 12 });
  const khoiKy = C('{b}TRƯỞNG BAN{/b}', 14) + C('', 14) + C('', 14) + C('', 14) + C('', 14) + C(opts.kyTen ? '{b}' + opts.kyTen + '{/b}' : '', 14);
  body += P('', { sz: 14, before: 160, keep: true }) + TBL(H2, TR(TC(H2[0], noiNhan) + TC(H2[1], khoiKy)), false);
  body += '<w:sectPr><w:headerReference w:type="default" r:id="rIdH"/><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="1134" w:right="851" w:bottom="1134" w:left="1701" w:header="567" w:footer="567" w:gutter="0"/><w:pgNumType w:start="1"/><w:cols w:space="720"/><w:titlePg/><w:docGrid w:linePitch="360"/></w:sectPr>';
  return body;
}
function excelDanhSach(ds, today, opts) {
  const C2 = [['STT', 5], ['Mã nhiệm vụ', 13.5], ['Nhiệm vụ', 47], ['Mã sản phẩm', 12], ['Tên sản phẩm theo danh mục 342', 34], ['Số lượng', 8], ['Chủ trì', 20], ['Phối hợp', 26], ['Thời hạn', 11], ['Định mức (giờ)', 10], ['Ghi chú', 18]];
  const W = C2.map(c => c[1]), N = W.length;
  const cells = new Map(), merges = [], heights = new Map();
  const put = (r, c, v, st) => { if (!cells.has(r)) cells.set(r, new Map()); cells.get(r).set(c, { v, st }); };
  const rongGop = new Map();
  const gop = (r, c1, c2, v, st) => { for (let j = c1; j <= c2; j++) put(r, j, j === c1 ? v : '', st); if (c2 > c1) { merges.push(cot(c1) + r + ':' + cot(c2) + r); rongGop.set(r + ':' + c1, W.slice(c1, c2 + 1).reduce((a, b) => a + b, 0)); } };
  const trai = [0, 2], phai = [6, 8];
  let r = 1;
  gop(r, ...trai, CQ_TREN, K.giua); gop(r, ...phai, 'ĐẢNG CỘNG SẢN VIỆT NAM', K.dcsvn); r++;
  gop(r, ...trai, CQ, K.giuaDam); gop(r, ...phai, DIA_DANH + ', ' + ngayDang(today), K.ngayNghieng); r++;
  gop(r, ...trai, '*', K.giua); r += 2;
  gop(r, 0, N - 1, 'DANH SÁCH NHIỆM VỤ ' + ds.k.day.toUpperCase() + ' CỦA BAN XÂY DỰNG ĐẢNG', K.tieuDe); heights.set(r, 21); r++;
  gop(r, 0, N - 1, '(gắn với sản phẩm theo danh mục tại Quyết định số 342-QĐ/ĐU)', K.ngayNghieng); r += 2;
  const dauBang = r;
  C2.forEach(([h], j) => put(r, j, h, K.dauBang)); heights.set(r, 33); r++;
  let stt = 0;
  for (const g of ds.khoi) {
    gop(r, 0, N - 1, g.so + '. ' + (g.chuaMa ? g.ten.toUpperCase() + ' (cần gắn mã trước khi gửi)' : g.ten), K.chuDam); r++;
    g.nhom.forEach((n, j) => {
      if (n.ten) { gop(r, 0, N - 1, (j + 1) + '. ' + n.ten, K.chuDam); r++; }
      for (const it of n.items) {
        const v = [++stt, it.t.id || '', it.t.title, it.p?.code || '', it.p?.title || '', it.p ? it.qty : '', it.chuTri || 'Chờ phân công', it.phoiHop || '', ngay(it.t.deadline), gioSo(it.phut), it.ghiChu];
        v.forEach((val, c) => put(r, c, val ?? '', typeof val === 'number' ? (Number.isInteger(val) ? K.soNguyen : K.soThapPhan) : [0, 1, 3, 5, 8].includes(c) ? K.chuGiua : K.chu));
        r++;
      }
    });
  }
  gop(r, 0, 8, 'Tổng cộng: ' + ds.tong.so + ' nhiệm vụ' + (ds.tong.chuaMa ? ' (chưa gắn mã sản phẩm: ' + ds.tong.chuaMa + ')' : ''), K.chuDam); put(r, 9, gioSo(ds.tong.phut) || 0, K.soThapPhan); put(r, 10, '', K.chu);
  const cuoiBang = r; r += 2;
  if (ds.nguoi.length) {
    gop(r, 0, N - 1, 'TỔNG HỢP THEO NGƯỜI CHỦ TRÌ', K.muc); r++;
    put(r, 0, 'STT', K.dauBang); gop(r, 1, 2, 'Người chủ trì', K.dauBang); put(r, 3, 'Số nhiệm vụ', K.dauBang); put(r, 4, 'Định mức (giờ)', K.dauBang); r++;
    ds.nguoi.forEach((g, i) => { put(r, 0, i + 1, K.soNguyen); gop(r, 1, 2, g.ten, K.chu); put(r, 3, g.so, K.soNguyen); put(r, 4, gioSo(g.phut) || 0, K.soThapPhan); r++; });
    r++;
  }
  put(r, 1, 'Nơi nhận:', K.noiNhan); put(r + 1, 1, '- Thường trực Đảng ủy xã (để báo cáo);', K.ghiChu); put(r + 2, 1, '- Văn phòng Đảng ủy xã (để theo dõi);', K.ghiChu); put(r + 3, 1, '- Cán bộ, công chức Ban (để thực hiện);', K.ghiChu); put(r + 4, 1, '- Lưu Ban Xây dựng Đảng.', K.ghiChu);
  gop(r, ...phai, 'TRƯỞNG BAN', K.kyGiua); gop(r + 5, ...phai, opts.kyTen || '', K.kyGiua);
  const maxR = r + 5;
  for (const [rr, row] of cells) {
    if (heights.has(rr)) continue;
    let dongMax = 1;
    for (const [c, { v, st }] of row) {
      if (v === '' || v == null || ![K.chu, K.chuGiua].includes(st)) continue;
      dongMax = Math.max(dongMax, String(v).split('\n').reduce((n, part) => n + Math.max(1, Math.ceil(part.length / Math.max(4, (rongGop.get(rr + ':' + c) || W[c]) * 1.05 - 1))), 0));
    }
    heights.set(rr, Math.min(409, Math.max(17, dongMax * 15.8 + 2)));
  }
  let sheetData = '';
  for (let i = 1; i <= maxR; i++) {
    const row = cells.get(i);
    sheetData += '<row r="' + i + '"' + (heights.has(i) ? ' ht="' + heights.get(i) + '" customHeight="1"' : '') + '>';
    if (row) for (const c of [...row.keys()].sort((a, b) => a - b)) {
      const { v, st } = row.get(c), ref = cot(c) + i;
      sheetData += typeof v === 'number' ? '<c r="' + ref + '" s="' + st + '"><v>' + v + '</v></c>' : v === '' || v == null ? '<c r="' + ref + '" s="' + st + '"/>' : '<c r="' + ref + '" s="' + st + '" t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
    }
    sheetData += '</row>';
  }
  const tenTrang = 'Danh sách quý';
  const sheet = '<worksheet xmlns="' + ns + 'spreadsheetml/2006/main" xmlns:r="' + rel + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:' + cot(N - 1) + maxR + '"/>' +
    '<sheetViews><sheetView workbookViewId="0" zoomScale="90" zoomScaleNormal="90"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' + W.map((w, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>' +
    '<sheetData>' + sheetData + '</sheetData>' + (merges.length ? '<mergeCells count="' + merges.length + '">' + merges.map(m => '<mergeCell ref="' + m + '"/>').join('') + '</mergeCells>' : '') +
    '<printOptions horizontalCentered="1"/><pageMargins left="0.45" right="0.35" top="0.55" bottom="0.55" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
    '<headerFooter><oddFooter>&amp;C&amp;"Times New Roman,Regular"&amp;11Trang &amp;P/&amp;N</oddFooter></headerFooter></worksheet>';
  const main = ns + 'spreadsheetml/2006/main';
  const z = khongThuMuc(new Zip());
  const xml = s2 => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s2;
  z.file('[Content_Types].xml', xml('<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="' + mime + 'spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + mime + 'spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="' + mime + 'spreadsheetml.styles+xml"/></Types>'));
  z.file('_rels/.rels', xml('<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'));
  z.file('xl/_rels/workbook.xml.rels', xml('<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + rel + '/styles" Target="styles.xml"/></Relationships>'));
  z.file('xl/workbook.xml', xml('<workbook xmlns="' + main + '" xmlns:r="' + rel + '"><sheets><sheet name="' + tenTrang + '" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">\'' + tenTrang + '\'!$' + dauBang + ':$' + dauBang + '</definedName></definedNames></workbook>'));
  z.file('xl/styles.xml', xml(kieu()));
  z.file('xl/worksheets/sheet1.xml', xml(sheet));
  void cuoiBang;
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
export async function danhSachQuyFile(ext, ds, today, opts = {}) {
  soHinh = 0;
  if (ext === 'docx') return goiWord(wordDanhSach(ds, today, opts), 'Danh sách nhiệm vụ ' + ds.k.day);
  return excelDanhSach(ds, today, opts);
}


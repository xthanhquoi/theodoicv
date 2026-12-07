import Zip from './zip.mjs?v=15.5';
import {completion,progressOf} from './workflow.mjs?v=15.5';
const x=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships',mime='application/vnd.openxmlformats-officedocument.';
export const types={docx:mime+'wordprocessingml.document',xlsx:mime+'spreadsheetml.sheet'};
const relations=items=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+items.map(([type,path],i)=>'<Relationship Id="r'+i+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>').join('')+'</Relationships>';
const org='BAN XÂY DỰNG ĐẢNG XÃ THẠNH QUỚI',title='BÁO CÁO TIẾN ĐỘ THỰC HIỆN NHIỆM VỤ';
const date=v=>v?.split('-').reverse().join('/')||'';
export async function office(ext,tasks,q,people,today){
 const person=id=>people.find(p=>p.name===id)?.label||id;
 const period=[({assigned:'Ngày giao',deadline:'Hạn xử lý',finished:'Ngày hoàn thành'}[q.get('by')]||'Ngày nhận')+' · '+(date(q.get('from'))||'Đầu kỳ')+' – '+(date(q.get('to'))||'Hiện có'),person(q.get('person')),q.get('status'),q.get('q'),'Lập ngày '+date(today)].filter(Boolean).join('   /   ');
 const head=['Mã','Nhiệm vụ','Chủ trì','Phối hợp','Ngày nhận','Ngày giao','Hạn','Hoàn thành','Số ngày','Lệch hạn (+ trễ)','Tiến độ (%)','Kết quả','Mã sản phẩm','Phút dự kiến','Số văn bản','Sản phẩm đầu ra','Ngày văn bản'];
 const rows=tasks.map(t=>{const r=completion(t);return [t.id,t.title,t.assignee,(t.partnerLabels||t.partners.map(person)).join(', '),date(t.received),date(t.assigned),date(t.deadline),date(t.finished),r?.days,r?.difference,progressOf(t),t.alert,t.product,t.minutes==null?'':t.minutes*t.quantity,t.output?.number,t.output?.title,date(t.output?.issued)]});
 const done=tasks.filter(t=>t.phase==='done').length,late=tasks.filter(t=>t.alert==='Quá hạn').length,review=tasks.filter(t=>t.phase==='submitted').length;
 const stats=[['Tổng nhiệm vụ',rows.length],['Đã hoàn thành',done],['Chưa hoàn thành',rows.length-done],['Trong đó chờ duyệt',review],['Trong đó quá hạn',late],['Tỷ lệ hoàn thành',rows.length?(100*done/rows.length).toFixed(1).replace('.',',')+'%':'—']];
 const groups=new Map();
 for(const r of rows){const k=r[2]||'Chờ phân công';if(!groups.has(k))groups.set(k,[k,0,0,0]);const g=groups.get(k);g[1]++;if(r[7])g[2]++;if(r[11]==='Quá hạn')g[3]++}
 const owners=[['Chủ trì','Tổng','Hoàn thành','Quá hạn chưa xong'],...groups.values()];
 const z=new Zip(),parts=[];
 function part(path,type,data){z.file(path,data);parts.push('<Override PartName="/'+path+'" ContentType="'+mime+type+'"/>')}
 const word=ext==='docx';
 z.file('_rels/.rels',relations([['officeDocument',word?'word/document.xml':'xl/workbook.xml']]));
 if(word){
 const p=(v,b=false,size=21,color='20344C',align='left')=>'<w:p><w:pPr><w:spacing w:after="90"/><w:jc w:val="'+align+'"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'+(b?'<w:b/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+x(v)+'</w:t></w:r></w:p>';
 const grid=(data,widths)=>'<w:tbl><w:tblPr><w:tblW w:w="14700" w:type="dxa"/><w:tblCellMar>'+['top','left','bottom','right'].map(k=>'<w:'+k+' w:w="85" w:type="dxa"/>').join('')+'</w:tblCellMar></w:tblPr><w:tblGrid>'+widths.map(n=>'<w:gridCol w:w="'+n+'"/>').join('')+'</w:tblGrid>'+data.map((row,i)=>'<w:tr>'+(i?'':'<w:trPr><w:tblHeader/></w:trPr>')+row.map((v,j)=>'<w:tc><w:tcPr><w:tcW w:w="'+widths[j]+'" w:type="dxa"/><w:shd w:fill="'+(!i?'85203B':i%2?'F2F5FA':'FFFFFF')+'"/></w:tcPr>'+p(v,!i,21,i?'20344C':'FFFFFF')+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
 const details=rows.map((r,i)=>[i+1,r[1]+' · '+r[0],[r[2],r[3]].filter(Boolean).join(' / '),[r[5],r[6]].join(' → '),[r[11],r[10]!=null?r[10]+'%':'',r[7],r[8]!=null?r[8]+' ngày':''].filter(Boolean).join(' · '),[r[14],r[15],r[16]].filter(Boolean).join(' · ')]);
 part('word/document.xml','wordprocessingml.document.main+xml','<w:document xmlns:w="'+ns+'wordprocessingml/2006/main"><w:body>'+p(org,true,23,'85203B','center')+p(title,true,34,'182C46','center')+p(period,false,22,'42526A','center')+p('I. Kết quả chung',true,26)+p(stats.map(([k,v])=>k+'  '+v).join('     •     '))+grid(owners,[5700,2300,3000,3700])+p('II. Chi tiết nhiệm vụ',true,26)+(rows.length?grid([['STT','Nhiệm vụ','Chủ trì / phối hợp','Ngày giao → hạn','Tiến độ và hoàn thành','Văn bản đầu ra'],...details],[650,3800,2200,1900,2850,3300]):p('Không có nhiệm vụ phù hợp.'))+p('Người lập báo cáo',true,24,'20344C','right')+'<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="950" w:bottom="950" w:left="1050" w:right="1050"/></w:sectPr></w:body></w:document>');
 }else{
 const main=ns+'spreadsheetml/2006/main',names=['Tổng hợp','Theo cán bộ','Nhiệm vụ'];
 part('xl/workbook.xml','spreadsheetml.sheet.main+xml','<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+names.map((n,i)=>'<sheet name="'+n+'" sheetId="'+(i+1)+'" r:id="r'+i+'"/>').join('')+'</sheets></workbook>');
 z.file('xl/_rels/workbook.xml.rels',relations([...names.map((_,i)=>['worksheet','worksheets/s'+i+'.xml']),['styles','styles.xml']]));
 part('xl/styles.xml','spreadsheetml.styles+xml','<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF85203B"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2">'+[0,1].map(i=>'<xf numFmtId="0" fontId="'+i+'" fillId="'+2*i+'" borderId="0" xfId="0" applyAlignment="1" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf>').join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 const col=j=>String.fromCharCode(65+j);
 const sheets=[[[org,'Số liệu'],[title],[period],...stats,['Lệch hạn âm là sớm, dương là trễ. Thời gian thực tế tính theo ngày lịch từ ngày giao.']],owners,[head,...rows]];
 const widths=[[78,21],[39,16,22,25],[23,60,25,32,17,17,17,17,14,17,16,27,20,16,24,56,17]];
 sheets.forEach((data,i)=>part('xl/worksheets/s'+i+'.xml','spreadsheetml.worksheet+xml','<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>'+widths[i].map((w,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+data.map((row,k)=>'<row r="'+(k+1)+'" ht="'+Math.min(409,Math.max(32,...row.map((v,j)=>18*(1+Math.ceil(String(v).length/(widths[i][j]*.85))))))+'" customHeight="1">'+row.map((v,j)=>'<c r="'+col(j)+(k+1)+'" s="'+(k?0:1)+'" '+(typeof v==='number'?'t="n"><v>'+v+'</v>':'t="inlineStr"><is><t xml:space="preserve">'+x(v)+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData>'+(i?'<autoFilter ref="A1:'+col(data[0].length-1)+data.length+'"/>':'')+'</worksheet>'));
 }
 z.file('[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+parts.join('')+'</Types>');
 return z.generateAsync({type:'uint8array',compression:'DEFLATE'});
}

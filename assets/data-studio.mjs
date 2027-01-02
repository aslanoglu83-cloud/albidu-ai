const SVG_NS = "http://www.w3.org/2000/svg";
const MAX_SOURCE_LENGTH = 1000000;
const MAX_ROWS = 5000;
const MAX_COLUMNS = 50;
const MAX_CHART_POINTS = 100;
const COLORS = ["#c6a15b","#5579a8","#6b9a7a","#a66b79","#7d73a8","#c17d49","#4f9eaa","#9a8b64"];

function escapeXml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"
  }[char]));
}

export function parseCsv(input) {
  const text = String(input ?? "");
  if (text.length > MAX_SOURCE_LENGTH) throw new RangeError("CSV içeriği 1 MB sınırını aşıyor.");
  const records = [];
  let row = [], cell = "", quoted = false;
  for (let i=0;i<text.length;i++) {
    const char=text[i];
    if (char === '"') {
      if (quoted && text[i+1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell); cell="";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i+1] === "\n") i++;
      row.push(cell); cell="";
      if (row.some(value=>String(value).trim()!=="")) records.push(row);
      row=[];
    } else {
      cell += char;
    }
  }
  if (quoted) throw new SyntaxError("CSV içinde kapatılmamış çift tırnak var.");
  row.push(cell);
  if (row.some(value=>String(value).trim()!=="")) records.push(row);
  if (records.length < 2) throw new TypeError("Grafik için başlık satırı ve en az bir veri satırı gerekli.");
  const headers = records[0].map((value,index)=>String(value).trim() || "Sütun " + (index+1));
  if (headers.length > MAX_COLUMNS) throw new RangeError("En fazla 50 sütun desteklenir.");
  if (records.length-1 > MAX_ROWS) throw new RangeError("En fazla 5000 veri satırı desteklenir.");
  const uniqueHeaders = headers.map((header,index)=>headers.indexOf(header)===index?header:header+" ("+(index+1)+")");
  const rows = records.slice(1).map(record=>Object.fromEntries(uniqueHeaders.map((key,index)=>[key,String(record[index] ?? "").trim()])));
  return {rows,columns:uniqueHeaders};
}

export function parseDataset(input) {
  const text=String(input ?? "").trim();
  if (!text) throw new TypeError("Önce CSV veya JSON verisi ekleyin.");
  if (text.length > MAX_SOURCE_LENGTH) throw new RangeError("Veri 1 MB sınırını aşıyor.");
  if (text.startsWith("[") || text.startsWith("{")) {
    let parsed;
    try { parsed=JSON.parse(text); }
    catch { throw new SyntaxError("JSON verisi geçerli değil."); }
    const rows=Array.isArray(parsed)?parsed:Array.isArray(parsed?.rows)?parsed.rows:null;
    if (!rows || !rows.length || rows.some(row=>!row || typeof row!=="object" || Array.isArray(row))) {
      throw new TypeError("JSON, nesnelerden oluşan bir dizi veya { rows: [...] } olmalıdır.");
    }
    if (rows.length>MAX_ROWS) throw new RangeError("En fazla 5000 veri satırı desteklenir.");
    const columns=Array.from(new Set(rows.flatMap(row=>Object.keys(row))));
    if (!columns.length || columns.length>MAX_COLUMNS) throw new RangeError("JSON 1–50 sütun içermelidir.");
    return {rows:rows.map(row=>Object.fromEntries(columns.map(key=>[key,row[key] ?? ""]))),columns};
  }
  return parseCsv(text);
}

function numeric(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  const normalized=String(value ?? "").trim().replace(/\s/g,"").replace(/,/g,"");
  if (!normalized) return NaN;
  const result=Number(normalized);
  return Number.isFinite(result) ? result : NaN;
}
function svgText(x,y,value,attributes="") {
  return '<text x="'+x+'" y="'+y+'" '+attributes+'>'+escapeXml(value)+'</text>';
}
function pointRows(rows,labelKey,valueKey) {
  return rows.slice(0,MAX_CHART_POINTS).map(row=>({label:String(row[labelKey] ?? ""),value:numeric(row[valueKey])})).filter(row=>Number.isFinite(row.value));
}

export function buildSvgChart(rows,{type="bar",labelKey,valueKey,title="Veri grafiği"}={}) {
  if (!Array.isArray(rows) || !rows.length) throw new TypeError("Grafik için veri satırı bulunamadı.");
  if (!["bar","line","pie"].includes(type)) throw new TypeError("Grafik türü desteklenmiyor.");
  if (!labelKey || !valueKey) throw new TypeError("Etiket ve sayısal sütun seçin.");
  const points=pointRows(rows,labelKey,valueKey);
  if (!points.length) throw new TypeError("Seçilen sütunda sayısal değer bulunamadı.");
  if (type==="pie" && points.some(point=>point.value<0)) throw new RangeError("Pasta grafik yalnızca sıfır veya pozitif değerleri destekler.");
  const width=820,height=420,left=70,right=30,top=58,bottom=90;
  const plotWidth=width-left-right,plotHeight=height-top-bottom;
  const max=Math.max(0,...points.map(point=>point.value));
  const min=Math.min(0,...points.map(point=>point.value));
  const range=max-min || 1;
  const y=value=>top+(max-value)/range*plotHeight;
  let content='';
  if(type==="bar"){
    const slot=plotWidth/points.length,barWidth=Math.max(3,Math.min(44,slot*.68)),zeroY=y(0);
    content+='<line x1="'+left+'" y1="'+zeroY+'" x2="'+(width-right)+'" y2="'+zeroY+'" stroke="#8290a5"/>';
    points.forEach((point,index)=>{
      const x=left+index*slot+(slot-barWidth)/2,py=y(point.value),barY=Math.min(py,zeroY),barH=Math.max(1,Math.abs(zeroY-py));
      content+='<rect x="'+x+'" y="'+barY+'" width="'+barWidth+'" height="'+barH+'" rx="3" fill="'+COLORS[0]+'"/>';
      content+=svgText(x+barWidth/2,Math.max(top+12,barY-7),point.value.toLocaleString("tr-TR"),'text-anchor="middle" font-size="10" fill="#526078"');
      content+=svgText(x+barWidth/2,height-bottom+22,point.label.slice(0,18),'text-anchor="middle" font-size="10" fill="#526078"');
    });
  } else if(type==="line"){
    const slot=points.length>1?plotWidth/(points.length-1):plotWidth;
    const coordinates=points.map((point,index)=>({x:left+(points.length>1?index*slot:plotWidth/2),y:y(point.value)}));
    content+='<line x1="'+left+'" y1="'+y(0)+'" x2="'+(width-right)+'" y2="'+y(0)+'" stroke="#8290a5"/>';
    content+='<polyline fill="none" stroke="'+COLORS[1]+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="'+coordinates.map(p=>p.x+","+p.y).join(" ")+'"/>';
    coordinates.forEach((p,index)=>{
      content+='<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="'+COLORS[1]+'"/>';
      content+=svgText(p.x,height-bottom+22,points[index].label.slice(0,18),'text-anchor="middle" font-size="10" fill="#526078"');
    });
  } else {
    const total=points.reduce((sum,point)=>sum+point.value,0);
    if(total<=0) throw new TypeError("Pasta grafik için toplam değer sıfırdan büyük olmalı.");
    const cx=width/2,cy=height/2+10,r=135;
    let angle=-Math.PI/2;
    points.forEach((point,index)=>{
      const fraction=point.value/total;
      const next=angle+fraction*Math.PI*2;
      if(fraction>=0.999999){
        content+='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+COLORS[index%COLORS.length]+'"/>';
      } else if(fraction>0){
        const x1=cx+r*Math.cos(angle),y1=cy+r*Math.sin(angle),x2=cx+r*Math.cos(next),y2=cy+r*Math.sin(next);
        const large=fraction>.5?1:0;
        const d="M "+cx+" "+cy+" L "+x1+" "+y1+" A "+r+" "+r+" 0 "+large+" 1 "+x2+" "+y2+" Z";
        content+='<path d="'+d+'" fill="'+COLORS[index%COLORS.length]+'"/>';
      }
      angle=next;
    });
    points.forEach((point,index)=>{
      const yPos=top+index*24;
      content+='<rect x="'+(width-220)+'" y="'+yPos+'" width="12" height="12" rx="2" fill="'+COLORS[index%COLORS.length]+'"/>';
      content+=svgText(width-200,yPos+11,point.label.slice(0,22)+" · "+(point.value/total*100).toFixed(1)+"%",'font-size="11" fill="#526078"');
    });
  }
  return '<svg xmlns="'+SVG_NS+'" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+escapeXml(title)+'" style="width:100%;height:auto;max-height:520px;background:#fff;border-radius:12px">' +
    svgText(width/2,30,title,'text-anchor="middle" font-size="18" font-weight="700" fill="#24334a"') +
    content + '</svg>';
}

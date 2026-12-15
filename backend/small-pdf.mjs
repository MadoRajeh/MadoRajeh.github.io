import metrics from './font-metrics.json' with {type:'json'};
export const StandardFonts={Helvetica:'Helvetica',HelveticaBold:'HelveticaBold',TimesRoman:'TimesRoman',TimesRomanItalic:'TimesRomanItalic'};
export const rgb=(r,g,b)=>({r,g,b});
const names={Helvetica:'Helvetica',HelveticaBold:'Helvetica-Bold',TimesRoman:'Times-Roman',TimesRomanItalic:'Times-Italic'},keys=Object.keys(names);
const n=value=>Number(value.toFixed(3)),color=c=>`${n(c.r)} ${n(c.g)} ${n(c.b)}`,escape=s=>String(s).replace(/[^\x20-\x7e]/g,'?').replace(/[\\()]/g,'\\$&');
export const PDFDocument={async create(){let width=595,height=842,content='';return{
 async embedFont(name){return{name,widthOfTextAtSize(s,size){return Array.from(String(s)).reduce((sum,c)=>sum+(metrics[name][c]||500),0)*size/1000;}};},
 addPage(size){[width,height]=size;return{
 drawText(text,{x,y,size,font,color:c}){content+=`q ${color(c)} rg BT /F${keys.indexOf(font.name)+1} ${n(size)} Tf ${n(x)} ${n(y)} Td (${escape(text)}) Tj ET Q\n`;},
 drawRectangle({x,y,width:w,height:h,color:c}){content+=`q ${color(c)} rg ${n(x)} ${n(y)} ${n(w)} ${n(h)} re f Q\n`;},
 drawLine({start,end,thickness,color:c}){content+=`q ${color(c)} RG ${n(thickness)} w ${n(start.x)} ${n(start.y)} m ${n(end.x)} ${n(end.y)} l S Q\n`;},
 drawSvgPath(path,{x,y,color:c}){content+=`q ${color(c)} rg `;for(const match of path.matchAll(/([MLZ])(?:\s+([\d.]+)\s+([\d.]+))?/g)){content+=match[1]==='Z'?'h f Q\n':`${n(x+Number(match[2]))} ${n(y-Number(match[3]))} ${match[1]==='M'?'m':'l'} `;}}
 };},
 async save(){const encoder=new TextEncoder(),objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> >> /Contents 8 0 R >>`,...keys.map(k=>`<< /Type /Font /Subtype /Type1 /BaseFont /${names[k]} /Encoding /WinAnsiEncoding >>`),`<< /Length ${encoder.encode(content).length} >>\nstream\n${content}endstream`];let output='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(encoder.encode(output).length);output+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`;}const xref=encoder.encode(output).length;output+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+offsets.slice(1).map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return encoder.encode(output);}
 };}};

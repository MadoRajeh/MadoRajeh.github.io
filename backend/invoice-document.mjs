const formatDate=value=>{const d=new Date(value||Date.now());return String(d.getUTCDate()).padStart(2,'0')+' '+['January','February','March','April','May','June','July','August','September','October','November','December'][d.getUTCMonth()]+' '+d.getUTCFullYear();};
import {Buffer} from 'node:buffer';
import {randomBytes} from 'node:crypto';
import {PDFDocument,StandardFonts,rgb} from './small-pdf.mjs';
import {legacyInvoice,money} from './catalog.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function invoicePdf(row){
 const doc=await PDFDocument.create(),p=doc.addPage([595,842]),font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold),serif=await doc.embedFont(StandardFonts.TimesRoman),italic=await doc.embedFont(StandardFonts.TimesRomanItalic),ink=rgb(.11,.11,.1),muted=rgb(.4,.4,.38);
 const invoice=row.items_json?JSON.parse(row.items_json):legacyInvoice();
 const text=(s,x,y,size=11,f=font,color=ink)=>p.drawText(String(s),{x,y,size,font:f,color});
 const right=(s,x,y,size=11,f=font,color=ink)=>text(s,x-f.widthOfTextAtSize(String(s),size),y,size,f,color);
 const rule=(y,thickness=.6)=>p.drawLine({start:{x:52,y},end:{x:543,y},thickness,color:ink});
 p.drawSvgPath('M 0 18 L 10 0 L 44 0 L 54 18 L 44 44 L 10 44 Z',{x:52,y:788,color:ink});text('A',66,770,18,serif,rgb(1,1,1));text('/',76,759,26,italic,rgb(1,1,1));text('R',84,751,18,serif,rgb(1,1,1));right('Invoice',543,747,48,serif);
 text('DEMO / NOT PAYABLE',52,718,8,bold,muted);
 text('Billed to:',52,664,11,bold);let emailSize=11;while(font.widthOfTextAtSize(row.email,emailSize)>295&&emailSize>5)emailSize-=.5;text(row.email,52,643,emailSize);text('Fictional purchase / no delivery',52,624,10,font,muted);
 right('Invoice No. '+row.id,543,664,10);right(formatDate(row.created),543,645,10);
 text('Item',52,581,11,bold);right('Quantity',355,581,10,bold);right('Unit Price',453,581,10,bold);right('Total',543,581,11,bold);rule(567,1.2);
 const step=invoice.lines.length>5?30:39;let y=544;for(const l of invoice.lines){text(l.name,52,y,10);right(l.quantity,355,y,10);right(money(l.unitCents),453,y,10);right(money(l.totalCents),543,y,10);rule(y-16);y-=step;}
 text('Subtotal',380,y-4,11,bold);right(money(invoice.subtotalCents),543,y-4);text('Sample tax ('+invoice.taxRate+'%)',380,y-28,10,bold);right(money(invoice.taxCents),543,y-28);
 p.drawRectangle({x:355,y:y-83,width:188,height:39,color:ink});text('Total',371,y-69,17,bold,rgb(1,1,1));right(money(invoice.totalCents),529,y-69,17,bold,rgb(1,1,1));
 text('Thank You!',52,y-86,31,italic);
 const footer=Math.min(y-126,244);
 if(row.approved_at){text('PAID - SIMULATED',52,footer,13,bold);text('NO PAYMENT RECEIVED',52,footer-17,9,bold);text('Demo sign-off: '+row.signer,52,footer-38,10,italic);text('Approved: '+row.approved_at+' UTC',52,footer-54,8);text('Typed acknowledgement; not a verified digital signature.',52,footer-70,8,font,muted);}
 else{text('Demo information',52,footer,11,bold);text('This sample is not payable. No bank details are collected.',52,footer-20,9);text('Sample tax is illustrative, not a jurisdiction-specific tax rate.',52,footer-37,8,font,muted);}
 rule(79);text('Ahmad Rajeh',52,56,15,serif);right('PORTFOLIO WORKING SAMPLE / USD',543,57,8,font,muted);
 return Buffer.from(await doc.save());
}
export function mime(row,pdf,approvalLink){
 const approved=Boolean(row.approved_at),boundary='demo_'+randomBytes(12).toString('hex');
 const messageId=`<${row.id}.${approved?'approved':'issued'}@portfolio-demo.local>`;
 const text=approved?`<h1>PAID — SIMULATED</h1><p>No payment was received. This is the same fictional invoice, ${esc(row.id)}.</p><p>Demo sign-off: ${esc(row.signer)}<br>${esc(row.email)}<br>${esc(row.approved_at)} UTC</p>`:`<h1>Demo invoice — not payable</h1><p>Invoice ${esc(row.id)} is a fictional ${esc(money((row.items_json?JSON.parse(row.items_json):legacyInvoice()).totalCents))} example. You will not be charged.</p><p><a href="${esc(approvalLink)}">Review &amp; approve this demo invoice</a></p><p>Approval records your typed sign-off and sends a simulated PAID copy. This private approval link expires in 24 hours.</p>`;
 const headers=[`From: Ahmad Rajeh <Ahmadoo.rajeh@gmail.com>`,`To: ${row.email}`,`Subject: Portfolio demo invoice ${row.id}`,`Message-ID: ${messageId}`,`Date: ${new Date().toUTCString()}`,'MIME-Version: 1.0',`Content-Type: multipart/mixed; boundary="${boundary}"`];
 if(approved)headers.push(`In-Reply-To: <${row.id}.issued@portfolio-demo.local>`,`References: <${row.id}.issued@portfolio-demo.local>`);
 return Buffer.from(headers.join('\r\n')+`\r\n\r\n--${boundary}\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(text).toString('base64')}\r\n--${boundary}\r\nContent-Type: application/pdf\r\nContent-Disposition: attachment; filename="${row.id}${approved?'-approved':''}.pdf"\r\nContent-Transfer-Encoding: base64\r\n\r\n${pdf.toString('base64').match(/.{1,76}/g).join('\r\n')}\r\n--${boundary}--\r\n`).toString('base64url');
}

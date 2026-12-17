import PDFDocument from "pdfkit";
import { createHash } from "node:crypto";
import { documentFonts } from "./document-fonts.server";
import { documentLabels, systemDocument, type SystemDocument } from "./documents-contract";

const palette = { ink: "#17211D", muted: "#4E5952", paper: "#FAF9F4", lime: "#C6E877", line: "#D6DBD2" };
type Face = keyof typeof documentFonts;
const faces = Object.keys(documentFonts) as Face[];
const coverage = Object.fromEntries(faces.map(f=>[f,new Set<number>(documentFonts[f].coverage)])) as Record<Face,Set<number>>;
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
export class DocumentRenderingError extends Error {}
const formatMoney=(value:number)=>"INR "+(value/100).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
const stamp=(value:string)=>new Date(value).toLocaleString("en-GB", {timeZone:"Asia/Kolkata",day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false})+" IST";
const bankDay=(value:string)=>new Date(value+"T00:00:00Z").toLocaleDateString("en-GB",{timeZone:"UTC",day:"2-digit",month:"short",year:"numeric"});

/** Version 1 is retained for issued snapshots. No clock, network, current catalog or profile reads. */
export async function renderSystemDocument(input:SystemDocument, synthetic=false) {
 const source=systemDocument.parse(input);
 if(Buffer.byteLength(JSON.stringify(source))>400000)throw new DocumentRenderingError("Document exceeds the supported size. Contact the studio.");
 // PDFKit accepts Buffer for its initial font; its separate type package still declares string.
 const doc=new PDFDocument({size:"A4",pdfVersion:"1.7",lang:"en-IN",margin:44,bufferPages:true,autoFirstPage:false,font:Buffer.from(documentFonts.Sans.data,"base64") as unknown as string,info:{Title:documentLabels[source.kind]+" "+source.number,Author:source.invoice.issuer.brand,Creator:"Northfield renderer northfield-v1",Producer:"Northfield / PDFKit 0.21.0",CreationDate:new Date(source.issued_at),ModDate:new Date(source.issued_at)}});
 for(const face of faces)doc.registerFont(face,Buffer.from(documentFonts[face].data,"base64"));
 const chunks:Buffer[]=[];const complete=new Promise<Buffer>((resolve,reject)=>{doc.on("data",c=>chunks.push(Buffer.from(c)));doc.on("end",()=>resolve(Buffer.concat(chunks)));doc.on("error",reject);});
 // Consume a potential stream failure even if synchronous layout rejects first.
 void complete.catch(()=>undefined);
 let y=0,pages=0;
 function runs(value:string,display=false) {
  const result:Array<{face:Face;text:string}>=[];
  for(const {segment} of graphemes.segment(value.normalize("NFC"))) {
   const chars=[...segment].map(c=>c.codePointAt(0)!).filter(c=>c!==0x200c&&c!==0x200d&&c!==0xfe0f);
   if(chars.some(c=>c<32 && c!==9))throw new DocumentRenderingError("A document field contains unsupported control characters. Contact the studio.");
   const face=([display?"Display":"Sans",...faces] as Face[]).find(f=>chars.every(c=>coverage[f].has(c)));
   if(!face)throw new DocumentRenderingError("A document field contains a script or symbol not supported by the embedded fonts. Contact the studio for an accessible document.");
   const last=result.at(-1);if(last?.face===face)last.text+=segment;else result.push({face,text:segment});
  }
  return result;
 }
 function width(value:string,size=10,display=false){return runs(value,display).reduce((sum,r)=>sum+doc.font(r.face).fontSize(size).widthOfString(r.text),0);}
 function paint(value:string,x:number,at:number,size=10,color=palette.ink,display=false){let dx=x;doc.markContent("Span",{actual:value.normalize("NFC")});for(const r of runs(value,display)){doc.font(r.face).fontSize(size).fillColor(color).text(r.text,dx,at,{lineBreak:false});dx+=doc.widthOfString(r.text);}doc.endMarkedContent();}
 function line(at:number){doc.strokeColor(palette.line).lineWidth(.6).moveTo(44,at).lineTo(551,at).stroke();}
 function newPage(){if(++pages>150)throw new DocumentRenderingError("Document exceeds the supported page count. Contact the studio.");doc.addPage();doc.rect(0,0,595.28,841.89).fill(palette.paper);doc.rect(44,36,8,24).fill(palette.lime);paint("northfield",62,34,24,palette.ink,true);paint("STUDIO / SYSTEM DOCUMENT",62,64,8,palette.muted);line(85);y=104;}
 function ensure(height:number){if(y+height>750)newPage();}
 function wrap(value:string,max=507,size=10,display=false){
  const output:string[]=[];
  for(const raw of value.replace(/\r\n?/g,"\n").replace(/\t/g,"    ").split("\n")){
   let line="";for(const token of raw.split(/( +)/u).filter(Boolean)){
    if(width(line+token,size,display)<=max){line+=token;continue;}
    if(line.trim()){output.push(line.trimEnd());line="";}
    if(width(token.trimStart(),size,display)<=max){line=token.trimStart();continue;}
    for(const {segment} of graphemes.segment(token.trimStart())){if(line&&width(line+segment,size,display)>max){output.push(line);line="";}line+=segment;}
   }output.push(line.trimEnd());
  }return output;
 }
 function paragraph(value:string,size=10,color=palette.ink,display=false){for(const l of wrap(value,507,size,display)){ensure(size*1.4);paint(l,44,y,size,color,display);y+=size*1.4;}y+=3;}
 function field(label:string,value:string){if(value)paragraph(label+": "+value);}
 function heading(value:string){ensure(42);y+=10;paragraph(value,13,palette.ink,true);}
 function tableHeader(){ensure(40);doc.rect(44,y,507,25).fill(palette.ink);paint("DESCRIPTION / FROZEN TERMS",54,y+7,8,"#FFFFFF");paint("AMOUNT (INR)",443,y+7,8,"#FFFFFF");y+=35;}
 try {
  newPage();if(synthetic)paragraph("SYNTHETIC TEST - NOT A REAL TRANSACTION",11,palette.ink,true);
  paragraph(documentLabels[source.kind],24,palette.ink,true);
  field("Document",source.number);field("Invoice",source.invoice.number);field("Issued",stamp(source.issued_at));
  field("Status",{issued:"Issued - original invoice; payment status is shown in your workspace",paid:"Paid - independently verified and fulfilled",term_confirmed:"Paid term confirmed",refund_recorded:"Refund recorded - separate from the original receipt"}[source.status]);
  if(source.kind==="invoice")field("Original due time",source.invoice.due_at?stamp(source.invoice.due_at):"Not retained for this historical invoice");
  heading("From");paragraph(source.invoice.issuer.brand,12,palette.ink,true);field("Payee",source.invoice.issuer.payee||"Not retained");
  heading("Billed to");if(!source.invoice.billing_retained)paragraph("Billing contact was not retained on this historical invoice.");
  for(const [key,label] of [["full_name","Name"],["business_name","Business"],["email","Email"],["phone","Phone"],["city","City"]] as const)field(label,source.invoice.billing[key]);
  heading("Invoice items");tableHeader();
  if(!source.invoice.lines.length)paragraph("Item detail was not retained. The authoritative invoice total follows.");
  for(const item of source.invoice.lines){
   const title=wrap(item.title,370,11,true);const details=wrap((item.license_version?"License "+item.license_version+". ":"")+item.terms,370,9);
   const rows=[...title.map(text=>({text,size:11,display:true})),...details.filter(Boolean).map(text=>({text,size:9,display:false}))];
   if(y+Math.min(rows.length*16+20,100)>750){newPage();tableHeader();}
   let first=true;
   for(const row of rows){if(y+17>750){newPage();tableHeader();paint("Item continued",44,y,8,palette.muted);y+=16;}
    paint(row.text,54,y,row.size,row.display?palette.ink:palette.muted,row.display);
    if(first){const amount=formatMoney(item.amount_paise);paint(amount,541-width(amount,10),y,10);first=false;}y+=16;
   }y+=7;line(y);y+=14;
  }
  heading("Amounts");field("Invoice total",formatMoney(source.invoice.amount_paise));
  field(source.kind==="invoice"?"Paid at invoice issuance":"Verified payment",formatMoney(source.paid_paise));
  field(source.kind==="invoice"?"Remaining at invoice issuance":"Remaining after verified payment",formatMoney(source.remaining_paise));
  if(source.kind==="refund")field("This refund",formatMoney(source.refund_paise));
  if(source.payment){heading("Verified payment");field("Bank credit date",bankDay(source.payment.bank_date));field("Verified",stamp(source.payment.verified_at));field("Masked bank reference",source.payment.reference_masked);}
  if(source.term){heading("Confirmed care term");field("Plan",source.invoice.contract?.plan_name??"Not retained");field("Starts",stamp(source.term.start));field("Paid through",stamp(source.term.end));field("Policy",source.invoice.contract?.policy_version??"Not retained");paragraph("This confirmation records this paid term. Current remaining days and access appear in your workspace.");}
  if(source.refund){heading("Refund record");field("Bank refund date",bankDay(source.refund.date));field("Masked refund reference",source.refund.reference_masked);paragraph("This records only this reconciled refund. Original payment documents remain unchanged. Current totals and access appear in your workspace.");}
  if(source.invoice.contract){heading("Accepted care terms");paragraph(source.invoice.contract.terms??"Not retained");for(const feature of source.invoice.contract.features??[])paragraph("- "+feature);}
  ensure(source.source_mode==="retained_legacy"?135:105);heading("Document notes");paragraph("Generated from retained Northfield records. This document is not a tax invoice. Legal and tax compliance approval is pending; no GST or legal address is asserted.",9,palette.muted);
  if(source.source_mode==="retained_legacy")paragraph("Historical source: retained financial records. Missing original contact, due time or issuer legal details have not been reconstructed from current profiles.",9,palette.muted);
  paragraph("Renderer northfield-v1. Original issue amounts and terms remain fixed; consult the workspace for current payment, refund and access status.",9,palette.muted);
  for(let i=0;i<pages;i++){doc.switchToPage(i);line(778);paint("Northfield Studio / "+(synthetic?"SYNTHETIC TEST":"System record"),44,790,8,palette.muted);paint("Page "+(i+1)+" of "+pages,475,790,8,palette.muted);}
  doc.end();const bytes=await complete;return {bytes,sha256:createHash("sha256").update(bytes).digest("hex"),filename:source.number.replace(/[^a-zA-Z0-9_-]/g,"_").slice(0,160)+".pdf",pages};
 }catch(error){doc.destroy();throw error;}
}

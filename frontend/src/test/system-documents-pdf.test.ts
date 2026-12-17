// @vitest-environment node
import { expect, test } from "vitest";
import { renderSystemDocument } from "../lib/document-pdf.server";
import { systemDocument, type SystemDocument } from "../lib/documents-contract";

export const sample: SystemDocument={id:"11111111-1111-4111-8111-111111111111",kind:"invoice",number:"NF-SYNTHETIC-INV-v1",issued_at:"2026-12-17T08:00:00Z",renderer_version:"northfield-v1",status:"issued",paid_paise:0,remaining_paise:29900,document_amount_paise:29900,refund_paise:0,source_mode:"captured",payment:null,term:null,refund:null,invoice:{id:"22222222-2222-4222-8222-222222222222",number:"NF-SYNTHETIC",kind:"market",issued_at:"2026-12-17T08:00:00Z",due_at:"2026-12-18T08:00:00Z",currency:"INR",amount_paise:29900,billing:{full_name:"SYNTHETIC TEST - Élodie Иванова ધ્રુવ हिन्दी",business_name:"Synthetic business only",email:"synthetic@example.invalid",phone:"+919999999999",city:"Surat"},billing_retained:true,legacy:false,lines:[{title:"SYNTHETIC TEST - Café Collection",amount_paise:29900,license_version:"test-v1",terms:"Synthetic test license. Single purchaser; no redistribution."}],issuer:{brand:"Northfield Studio",payee:"Dhruv Khirsariya",compliance:"pending",legal_name:null,address:null,gstin:null},contract:null}};

test("embedded fonts produce stable A4 text PDFs and safe filenames",async()=>{
 const first=await renderSystemDocument(sample,true),second=await renderSystemDocument(sample,true);
 expect(first.bytes.subarray(0,8).toString()).toContain("%PDF-1.");expect(first.sha256).toBe(second.sha256);expect(first.bytes.equals(second.bytes)).toBe(true);expect(first.pages).toBeGreaterThan(0);expect(first.filename).toMatch(/^[\w-]+\.pdf$/);
 expect(first.bytes.toString('latin1')).toContain('/ToUnicode');expect(first.bytes.toString('latin1')).toContain('/FontFile2');
});
test("long words and multilingual terms paginate without truncation; unsupported symbols fail visibly",async()=>{
 const long=structuredClone(sample);long.invoice.billing.full_name+=' '+('LongName'.repeat(35));long.invoice.lines=Array.from({length:12},(_,i)=>({title:'Synthetic item '+i,amount_paise:i===0?29900:0,license_version:'test-v1',terms:('Élodie Иванова ધ્રુવ हिन्दी. Long retained terms for synthetic pagination. ').repeat(35)}));
 const pdf=await renderSystemDocument(long,true);expect(pdf.pages).toBeGreaterThan(5);expect(pdf.pages).toBeLessThan(50);
 const unsupported=structuredClone(sample);unsupported.invoice.billing.full_name='Unsupported 🦄';await expect(renderSystemDocument(unsupported)).rejects.toThrow('not supported');
 if(process.env['NORTHFIELD_PDF_SAMPLES']==='1'){const {mkdir,writeFile}=await import('node:fs/promises');await mkdir('output/pdf/module-12',{recursive:true});await writeFile('output/pdf/module-12/synthetic-multipage.pdf',pdf.bytes);}
},60000);
test("source validation rejects inconsistent totals and premature verified types",()=>{
 expect(()=>systemDocument.parse({...sample,kind:'receipt'})).toThrow();const bad=structuredClone(sample);bad.invoice.lines[0]!.amount_paise=1;expect(()=>systemDocument.parse(bad)).toThrow();
});

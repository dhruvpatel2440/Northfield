import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DocumentDownloads } from '../components/app/DocumentDownloads';
const invoice=crypto.randomUUID(),id=crypto.randomUUID();const row={id,kind:'invoice',number:'NF-TEST-INV-v1',issued_at:'2026-12-17T08:00:00Z'};
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('loads only on request, shows eligible actions and preserves surrounding drafts on retry',async()=>{
 let status=503;const fetcher=vi.fn(async()=>Response.json(status===200?{status:'ok',rows:[row],next:null}:{message:'Retry needed'},{status}));vi.stubGlobal('fetch',fetcher);
 render(<><input aria-label="Payment draft" defaultValue="retained bank draft"/><input type="file" aria-label="Selected evidence"/><DocumentDownloads invoice={invoice}/></>);const file=new File(['synthetic'],'evidence.png',{type:'image/png'});fireEvent.change(screen.getByLabelText('Selected evidence'),{target:{files:[file]}});expect(fetcher).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Documents'}));await screen.findByText('Retry needed');status=200;fireEvent.click(screen.getByRole('button',{name:'Retry documents'}));await screen.findByRole('button',{name:'Download Invoice'});expect(screen.queryByRole('button',{name:'Download Receipt'})).not.toBeInTheDocument();expect(screen.getByLabelText('Payment draft')).toHaveValue('retained bank draft');expect((screen.getByLabelText('Selected evidence') as HTMLInputElement).files?.[0]).toBe(file);
});
it('download denial clears old protected buttons and does not navigate away',async()=>{
 let calls=0;vi.stubGlobal('fetch',vi.fn(async()=>++calls===1?Response.json({status:'ok',rows:[row],next:null}):Response.json({message:'Access denied'},{status:403})));
 render(<DocumentDownloads invoice={invoice} founder/>);fireEvent.click(screen.getByRole('button',{name:'Documents'}));fireEvent.click(await screen.findByRole('button',{name:'Download Invoice'}));await screen.findByText('Access denied');await waitFor(()=>expect(screen.queryByRole('button',{name:'Download Invoice'})).not.toBeInTheDocument());
});

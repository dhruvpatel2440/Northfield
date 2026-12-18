import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { type ReactNode } from "react";
vi.mock("@tanstack/react-router",async importOriginal=>({...await importOriginal<typeof import('@tanstack/react-router')>(),Link:({children}: {children:ReactNode})=><span>{children}</span>}));
vi.mock("../components/ui/heading-reveal",()=>({HeadingReveal:({text}:{text:string})=><span>{text}</span>}));
import { AccountPage } from "../routes/login";
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("replaces QR enrollment with founder email send, verify and recoverable resend errors",async()=>{
 const requests: {url:string;body:unknown}[]=[];
 vi.stubGlobal('fetch',vi.fn(async (url:string,init?:RequestInit)=>{
  requests.push({url,body:init?.body?JSON.parse(String(init.body)):undefined});
  if(requests.length===1)return Response.json({sent:true,emailHint:'f***@example.invalid',message:'Code sent.'});
  if(url.includes('mfa-send'))return Response.json({message:'Wait before resending.'},{status:429});
  return Response.json({message:'The code is invalid or expired.'},{status:400});
 }));
 render(<AccountPage initialMode="mfa"/>);
 expect(screen.queryByRole('img',{name:/QR/})).not.toBeInTheDocument();expect(screen.queryByLabelText('Setup key')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Send founder email code'}));
 const input=await screen.findByLabelText('Founder email code');expect(input).toHaveAttribute('pattern','[0-9]{8}');expect(screen.getByText(/f\*\*\*@example.invalid/)).toBeInTheDocument();
 fireEvent.change(input,{target:{value:'12345678'}});fireEvent.click(screen.getByRole('button',{name:'Verify founder email code'}));await screen.findByText('The code is invalid or expired.');
 expect(requests[0]!.url).toContain('/api/auth/mfa-send');expect(requests[1]!.url).toMatch(/\/api\/auth\/mfa$/);expect(requests[1]!.body).toMatchObject({code:'12345678'});
 fireEvent.click(screen.getByRole('button',{name:'Resend founder code'}));await screen.findByText('Wait before resending.');expect(input).toBeVisible();
 await waitFor(()=>expect(screen.getByRole('button',{name:'Verify founder email code'})).toBeEnabled());
});
it("keeps ordinary client email/password login without a founder code field",()=>{
 render(<AccountPage/>);expect(screen.getByLabelText('Email address')).toBeVisible();expect(screen.getByLabelText('Password')).toBeVisible();expect(screen.queryByLabelText('Founder email code')).not.toBeInTheDocument();
});

it("lets a reloaded page use its existing browser challenge without sending another email",()=>{
 const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);render(<AccountPage initialMode="mfa"/>);
 fireEvent.click(screen.getByRole('button',{name:'I already have a founder code'}));expect(screen.getByLabelText('Founder email code')).toBeVisible();expect(fetcher).not.toHaveBeenCalled();
});

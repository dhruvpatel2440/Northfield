import { cleanup,fireEvent,render,screen,waitFor,within } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { FounderWebsites } from "../components/app/Websites";
const org="4c2be76b-a939-4d9f-b315-3a37705bbf8d",id="4c2be76b-a939-4d9f-b315-3a37705bbf8e";
const site={id,organization_id:org,title:"Client site",live_url:"https://example.com",preview_url:null,domain_status:"Connected",hosting_status:"Active",renewal_date:null,published:false,revision:1,updated_at:"2026-12-15T00:00:00Z"};
const reply=(body:object,status=200)=>Promise.resolve(new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json"}}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("preserves an edit through refresh, reviews sharing and refuses silently rebasing a stale draft",async()=>{
 let revision=1;const fetcher=vi.fn((_url:string,init?:RequestInit)=>reply(init?.method==="POST"?{status:"saved"}:{rows:[{...site,revision}],organizations:[{id:org,name:"Client"}]}));vi.stubGlobal("fetch",fetcher);
 render(<FounderWebsites/>);fireEvent.click(await screen.findByText("Edit website and sharing"));const input=screen.getAllByLabelText("Website title")[1]!;
 fireEvent.change(input,{target:{value:"Unsaved edit"}});const form=input.closest("form")!;fireEvent.click(within(form).getByRole("checkbox"));
 fireEvent.click(screen.getByRole("button",{name:"Refresh websites"}));await waitFor(()=>expect(screen.getByRole("button",{name:"Refresh websites"})).toBeEnabled());expect(input).toHaveValue("Unsaved edit");
 fireEvent.submit(form);expect(fetcher.mock.calls.some(([,init])=>init?.method==="POST")).toBe(false);expect(within(form).getByText("Shared in Client Space")).toBeTruthy();fireEvent.click(within(form).getByRole("button",{name:"Edit details"}));
 revision=2;fireEvent.click(screen.getByRole("button",{name:"Refresh websites"}));await waitFor(()=>expect(screen.getByText(/Revision 2/)).toBeTruthy());fireEvent.submit(form);expect(await screen.findByText(/record changed while/)).toBeTruthy();expect(input).toHaveValue("Unsaved edit");expect(fetcher.mock.calls.some(([,init])=>init?.method==="POST")).toBe(false);
});
it("does not lose a draft on transient load failure and provides an honest migration error",async()=>{
 let fail=false;vi.stubGlobal("fetch",vi.fn(()=>reply(fail?{message:"Website management requires its migration"}:{rows:[site],organizations:[{id:org,name:"Client"}]},fail?503:200)));render(<FounderWebsites/>);await screen.findByText("Edit website and sharing");const input=screen.getAllByLabelText("Website title")[1]!;fireEvent.change(input,{target:{value:"Keep my draft"}});fail=true;fireEvent.click(screen.getByRole("button",{name:"Refresh websites"}));await screen.findByRole("alert");expect(input).toHaveValue("Keep my draft");
});

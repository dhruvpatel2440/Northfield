import {act,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,test,vi} from "vitest";
import {CarePlanManager} from "../components/app/CarePlanManager";
import {CareOffer,CareRequests,ClientCareCatalog} from "../components/app/CarePlans";
import {safeAuthDestination} from "../lib/auth-destination";
import type {SubscriptionData,SubscriptionRecord} from "../lib/subscriptions-contract";
import type {ManagedPlan} from "../lib/plans-contract";
vi.mock("@tanstack/react-router",()=>({Link:({children,to,search,...props}:{children:React.ReactNode;to:string;search?:Record<string,string>})=><a href={to+(search?"?"+new URLSearchParams(search):"")} {...props}>{children}</a>}));
const id="11111111-1111-4111-8111-111111111111",plan:ManagedPlan={id:"local-care",name:"Local care",description:"Synthetic care catalog description",setup_paise:0,monthly_paise:61000,yearly_paise:610000,version:"local-v1",terms:"Local accepted care terms",features:["Local scoped care"],capabilities:{care_updates:true,care_priority:false},intervals:[1,12],revision:2,enabled:true,archived_at:null,created_at:"2026-12-16T00:00:00Z"};
const base:SubscriptionData={rows:[],plans:[plan],organizations:[{id,name:"Local workspace"}],eligible_owner:true,policy:{approved:true,version:"care-access-v1",feature_grace:false},job:null};
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
test("plan editor keeps a dirty draft when a new version arrives and discards only explicitly",async()=>{
 let latest=plan;vi.stubGlobal("fetch",vi.fn(async()=>Response.json({status:"ok",rows:[latest],total:1})));
 render(<CarePlanManager changed={vi.fn().mockResolvedValue(undefined)} />);
 const summary=await screen.findByText("Edit plan details",{selector:"summary"});fireEvent.click(summary);
 const input=screen.getByLabelText("Plan name");fireEvent.change(input,{target:{value:"Unsaved private plan draft"}});
 latest={...plan,revision:3,name:"New authoritative name"};fireEvent.click(screen.getByRole("button",{name:"Refresh catalog"}));
 await screen.findByText("A newer version is available. Your draft is retained.");expect(input).toHaveValue("Unsaved private plan draft");
 fireEvent.click(screen.getByRole("button",{name:"Discard draft and load latest"}));expect(input).toHaveValue("New authoritative name");
});
test("self-service purchase uses the reviewed revision/yearly period and exposes safe temporary checkout links",async()=>{
 const fetcher=vi.fn<typeof fetch>(async input=>String(input).includes("/api/auth/profile")?Response.json({email:"local@example.invalid",profile:{full_name:"Local Buyer",business_name:"Local business",phone:"+919999999999",city:"Surat"}}):Response.json({status:"saved",id,invoice:id}));vi.stubGlobal("fetch",fetcher);
 render(<ClientCareCatalog data={base} saved={vi.fn().mockResolvedValue(undefined)} initialPlan="local-care" initialPeriod="yearly" />);
 await waitFor(()=>expect(screen.getByLabelText("Full name")).toHaveValue("Local Buyer"));
 expect(screen.getByLabelText("Local care billing period")).toHaveValue("12");
 fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(screen.getByRole("button",{name:"Review details"}));fireEvent.click(screen.getByRole("button",{name:"Create pending care invoice"}));
 const link=await screen.findByRole("link",{name:"Open secure checkout in a new tab"});expect(link).toHaveAttribute("rel","noopener noreferrer");expect(link).toHaveAttribute("target","_blank");
 const request=fetcher.mock.calls.find(call=>String(call[0])==="/api/subscriptions")!;expect(JSON.parse(String(request[1]?.body))).toMatchObject({action:"purchase",plan:"local-care",plan_revision:2,interval_months:12,billing:{full_name:"Local Buyer"}});
 expect(safeAuthDestination(link.getAttribute("href"))).toBe(link.getAttribute("href"));
});
test("paid capability UI closes on server-aligned end-exclusive time and preserves the unsent care draft",()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
 const row={id,organization_id:id,plan_name:plan.name,plan_id:plan.id,interval_months:1,amount_paise:61000,policy_version:plan.version,terms:plan.terms,grace_days:7,status:"active",accepted_at:"2026-12-16T00:00:00Z",period_start:"2026-12-16T00:00:00Z",period_end:"2026-12-16T12:00:02Z",cancel_at_period_end:false,revision:2,invoices:[],history:[],features:plan.features,capabilities:plan.capabilities} satisfies SubscriptionRecord;
 render(<CareRequests data={{...base,rows:[row],server_now:"2026-12-16T12:00:00Z",capabilities:{care_updates:true,care_priority:false}}} organization={id} saved={vi.fn()} />);
 fireEvent.click(screen.getByText("Request a care update",{selector:"summary"}));
 const title=screen.getAllByLabelText("Request title")[0]!;fireEvent.change(title,{target:{value:"Retain care draft after expiry"}});
 act(()=>vi.advanceTimersByTime(3000));expect(screen.getByText("Request a care update: currently unavailable under this paid term.")).toBeInTheDocument();expect(title).toHaveValue("Retain care draft after expiry");expect(screen.queryByRole("button",{name:"Review details"})).not.toBeInTheDocument();
});
test("published-plan handoff accepts only safe plan and billing-period values",()=>{
 const path="/space?tab=subscription&action=subscribe&plan=local-care&period=yearly";expect(safeAuthDestination(path)).toBe(path);expect(safeAuthDestination(path+"&amount=1")).toBeNull();expect(safeAuthDestination(path.replace("yearly","weekly"))).toBeNull();
});
test("an unavailable requested period cannot silently create an annual invoice",async()=>{
 const fetcher=vi.fn<typeof fetch>(async()=>Response.json({email:"local@example.invalid",profile:{full_name:"Local Buyer",business_name:"Local business",phone:"+919999999999",city:"Surat"}}));vi.stubGlobal("fetch",fetcher);
 render(<ClientCareCatalog data={{...base,plans:[{...plan,intervals:[12]}]}} saved={vi.fn()} initialPlan="local-care" initialPeriod="monthly" />);
 await waitFor(()=>expect(screen.getByLabelText("Full name")).toHaveValue("Local Buyer"));fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(screen.getByRole("button",{name:"Review details"}));
 expect(screen.getByText("Choose an available billing period.")).toBeInTheDocument();expect(fetcher.mock.calls.some(call=>String(call[0])==="/api/subscriptions")).toBe(false);
});
test("a dynamic private offer reviews the named owner and formatted term price",()=>{
 render(<CareOffer data={{...base,owners:[{id,name:"Local owner",organization_id:id}]}} saved={vi.fn()} />);
 expect(screen.getByLabelText("Care plan")).toHaveValue("local-care");fireEvent.change(screen.getByLabelText("Client organisation"),{target:{value:id}});fireEvent.change(screen.getByLabelText("Eligible organisation owner"),{target:{value:id}});fireEvent.change(screen.getByLabelText("Offer valid until · IST"),{target:{value:"2027-01-01T12:00"}});
 fireEvent.click(screen.getByLabelText(/I reviewed the intended owner/));fireEvent.click(screen.getByRole("button",{name:"Review details"}));expect(screen.getByText("Offer recipient: Local owner")).toBeInTheDocument();expect(screen.getByText("Price per term: ₹610.00")).toBeInTheDocument();
});

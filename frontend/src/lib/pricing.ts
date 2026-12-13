import type { Plan } from "./mock/types";
export type Billing = "monthly" | "yearly";
/** Recurring charge for the chosen cycle (setup is always separate). */
export const recurringPrice = (plan: Plan, billing: Billing) => (billing === "monthly" ? plan.monthlyInr : plan.yearlyInr);
/** Amount saved per year by paying yearly instead of 12 monthly payments. */
export const yearlySaving = (plan: Plan) => plan.monthlyInr * 12 - plan.yearlyInr;
/** First-year total: setup plus a year of recurring. */
export const firstYearTotal = (plan: Plan, billing: Billing) => plan.setupInr + (billing === "monthly" ? plan.monthlyInr * 12 : plan.yearlyInr);

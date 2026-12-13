export type Errors<T> = Partial<Record<keyof T, string>>;
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isEmail = (v: string) => emailRe.test(v.trim());
/** Indian or international phone: 10–15 digits, optional +, spaces and dashes. */
export const isPhone = (v: string) => /^\+?[\d\s-]{10,18}$/.test(v.trim()) && v.replace(/\D/g, "").length >= 10 && v.replace(/\D/g, "").length <= 15;

export type BriefInput = { name: string; email: string; business: string; service: string; details: string };
export function validateBrief(v: BriefInput): Errors<BriefInput> {
  const e: Errors<BriefInput> = {};
  if (v.name.trim().length < 2) e.name = "Enter your name.";
  if (!isEmail(v.email)) e.email = "Enter an email like name@business.com.";
  if (v.business.trim().length < 2) e.business = "Tell us the business or organisation name.";
  if (!v.service) e.service = "Choose what you need.";
  if (v.details.trim().length < 20) e.details = `Add a little more detail (${Math.max(0, 20 - v.details.trim().length)} more characters).`;
  return e;
}
export type BookingInput = { name: string; email: string; phone: string; date: string; slot: string };
export function validateBooking(v: BookingInput, today = new Date()): Errors<BookingInput> {
  const e: Errors<BookingInput> = {};
  if (v.name.trim().length < 2) e.name = "Enter your name.";
  if (!isEmail(v.email)) e.email = "Enter an email like name@business.com.";
  if (v.phone && !isPhone(v.phone)) e.phone = "Use 10–15 digits, e.g. +91 98765 43210.";
  if (!v.date) e.date = "Pick a date.";
  else {
    const d = new Date(v.date + "T00:00:00");
    const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (d < t) e.date = "Pick today or a later date.";
    else if (d.getDay() === 0) e.date = "The studio is closed on Sundays.";
  }
  if (!v.slot) e.slot = "Choose a time.";
  return e;
}

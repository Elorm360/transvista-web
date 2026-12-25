export function PhoneLink({ phone }: { phone: string }) {
  return <a className="font-semibold text-indigo underline" href={`tel:${phone.replace(/[^+\d]/g, "")}`}>{phone}</a>;
}

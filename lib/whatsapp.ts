import { brand } from "@/constants/config/brand";

/** Chat with TransVista on WhatsApp, with a message typed in. */
export function whatsappLink(message: string) {
  return `https://wa.me/${brand.contact.whatsapp}?text=${encodeURIComponent(message)}`;
}

/** Ghana numbers → international digits for wa.me links (0244… → 233244…). */
export function whatsappDigits(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("233")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `233${digits.slice(1)}`;
  return digits;
}

/** Open a chat with someone else's number, optionally with a message typed in. */
export function whatsappChatLink(phone: string, text?: string) {
  const base = `https://wa.me/${whatsappDigits(phone)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

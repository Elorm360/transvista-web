/** Mobile Money networks in Ghana. The values are Paystack's names for them. */
export const momoNetworks = [
  { value: "mtn", label: "MTN MoMo", prefixes: ["024", "025", "053", "054", "055", "059"] },
  { value: "vod", label: "Telecel Cash", prefixes: ["020", "050"] },
  { value: "atl", label: "AirtelTigo Money", prefixes: ["026", "027", "056", "057"] },
];

/** 024 123 4567 and +233 24 123 4567 both become 0241234567. */
export const localPhone = (value: string) => value.replace(/\D/g, "").replace(/^(00)?233/, "0").replace(/^00/, "0");
export const isMomoPhone = (value: string) => /^0[25]\d{8}$/.test(localPhone(value));

/** A first guess only: people can keep their number when they change network. */
export const guessNetwork = (value: string) => {
  const start = localPhone(value).slice(0, 3);
  return momoNetworks.find((n) => n.prefixes.includes(start))?.value ?? "";
};

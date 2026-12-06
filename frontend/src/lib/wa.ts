/** Build a WhatsApp click-to-chat URL for BD numbers. */
export function waLink(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const withCountry = digits.startsWith("880")
    ? digits
    : digits.startsWith("0")
      ? `88${digits}`
      : digits.length === 11
        ? `88${digits}`
        : digits;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

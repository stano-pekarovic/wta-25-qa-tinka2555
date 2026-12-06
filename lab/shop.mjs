// Modelová aplikácia e-shopu. Účastníčka testuje cez testy.csv.
// Požiadavka: doprava zdarma pri nákupe OD 50 € (vrátane).
// Zámerná chyba na tréning hraničnej hodnoty; neupravovať v základnom zadaní.
export function shippingCents(totalCents) {
  return totalCents > 5000 ? 0 : 490;
}

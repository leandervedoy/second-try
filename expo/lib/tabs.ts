import type { SFSymbol } from "sf-symbols-typescript";

export const accent = "#277a3a";
export const accentTint = "#d9ecdc";

export const tabs: { name: string; title: string; sf: { default: SFSymbol; selected: SFSymbol }; md: string; web: string }[] = [
  { name: "index", title: "Shop", sf: { default: "bag", selected: "bag.fill" }, md: "shopping_bag", web: "shopping_bag" },
  { name: "sell", title: "Send in", sf: { default: "shippingbox", selected: "shippingbox.fill" }, md: "inventory_2", web: "inventory_2" },
  { name: "saved", title: "Saved", sf: { default: "heart", selected: "heart.fill" }, md: "favorite", web: "favorite" },
  { name: "account", title: "Account", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];

import { useWindowDimensions, type ViewStyle } from "react-native";

import { space } from "./theme";

/** The widest a column of text and controls reads well, in points. */
export const READABLE_WIDTH = 640;

/** The widest a grid of cards grows on a desktop browser or a large tablet, in points. */
export const WIDE_WIDTH = 1200;

/** Like `readable`, for a grid or a two-column page: centred, and no wider than WIDE_WIDTH. */
export const wide: ViewStyle = { width: "100%", maxWidth: WIDE_WIDTH, alignSelf: "center" };

/** Centre text and controls in one readable column on wide screens. */
export const readable: ViewStyle = { width: "100%", maxWidth: READABLE_WIDTH, alignSelf: "center" };

/**
 * How many columns of at least `minWidth` fit the window, for grids that should grow on wide screens
 * (`numColumns={columns}`, `key={columns}` on a FlatList). `width` is each column's width inside the page margins.
 */
export function useColumns(minWidth: number, gap: number = space.item, margin: number = space.margin) {
  const { width: window } = useWindowDimensions();
  const width = Math.min(window, WIDE_WIDTH);
  const inner = width - margin * 2;
  const columns = Math.max(1, Math.floor((inner + gap) / (minWidth + gap)));
  return { columns, width: (inner - gap * (columns - 1)) / columns };
}

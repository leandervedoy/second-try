// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface ClearExampleListingsOutput {
  removed: number;
}
export function clearExampleListings(): Promise<ClearExampleListingsOutput> {
  return api.delete<ClearExampleListingsOutput>(`/api/public/listings`);
}

export interface CreatePhotoUploadInput {
  contentType: "image/jpeg" | "image/png" | "image/webp";
}
export interface CreatePhotoUploadOutput {
  path: string;
  uploadUrl: string;
}
export function createPhotoUpload(input: CreatePhotoUploadInput): Promise<CreatePhotoUploadOutput> {
  return api.post<CreatePhotoUploadOutput>(`/api/public/photo-uploads`, input);
}

export interface CreateSellRequestInput {
  title: string;
  category: "Phones" | "Laptops" | "Tablets" | "Audio" | "Cameras" | "Gaming" | "Wearables" | "Accessories";
  condition: "Like new" | "Used" | "Damaged";
  description?: string;
  askingPrice?: number | null;
  imagePath?: string | null;
  /**
   * @maxItems 2
   */
  extraImagePaths?: string[];
}
export interface CreateSellRequestOutput {
  id: string;
  title: string;
  category: string;
  condition: string;
  description: string;
  askingPrice: number | null;
  imageUrl: string | null;
  imageUrls: string[];
  status: "received" | "approved" | "declined" | "arrived" | "listed" | "sold" | "paid" | "__unknown__";
  sharePercent: number;
  proposedPrice: number | null;
  shippingCost: number | null;
  shopPrice: number | null;
  salePrice: number | null;
  payoutAmount: number | null;
  staffNote: string | null;
  contactEmail: string | null;
  createdAt: string;
}
export function createSellRequest(input: CreateSellRequestInput): Promise<CreateSellRequestOutput> {
  return api.post<CreateSellRequestOutput>(`/api/public/sell-requests`, input).then((data) => _knownEnums(data, {"props":{"status":{"enum":["received","approved","declined","arrived","listed","sold","paid"]}}}) as CreateSellRequestOutput);
}

export interface DeleteAccountOutput {
  deleted: boolean;
}
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/me`);
}

export interface GetListingInput {
  id: string;
}
export interface GetListingOutput {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: string;
  imageUrl: string | null;
  status: "available" | "reserved" | "sold" | "__unknown__";
  isExample: boolean;
  saved: boolean;
  createdAt: string;
  bidding: {
    endsAt: string;
    open: boolean;
    highestBid: number | null;
    bidCount: number;
    minNextBid: number;
    leading: boolean;
  } | null;
}
export function getListing(input: GetListingInput): Promise<GetListingOutput> {
  const { id, ...rest } = input;
  return api.get<GetListingOutput>(`/api/public/listings/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"status":{"enum":["available","reserved","sold"]}}}) as GetListingOutput);
}

export interface GetMeOutput {
  isStaff: boolean;
}
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/me`);
}

export interface ListFavoritesOutput {
  listings: {
    id: string;
    title: string;
    description: string;
    price: number;
    category: string;
    condition: string;
    imageUrl: string | null;
    status: "available" | "reserved" | "sold" | "__unknown__";
    isExample: boolean;
    saved: boolean;
    createdAt: string;
    bidding: {
      endsAt: string;
      open: boolean;
      highestBid: number | null;
      bidCount: number;
      minNextBid: number;
      leading: boolean;
    } | null;
  }[];
}
export function listFavorites(): Promise<ListFavoritesOutput> {
  return api.get<ListFavoritesOutput>(`/api/public/favorites`).then((data) => _knownEnums(data, {"props":{"listings":{"items":{"props":{"status":{"enum":["available","reserved","sold"]}}}}}}) as ListFavoritesOutput);
}

export interface ListListingsInput {
  q?: string;
  category?: string;
  /**
   * @maxItems 3
   */
  conditions?: string[];
  minPrice?: number;
  maxPrice?: number;
  availableOnly?: boolean;
  sort?: "newest" | "price_asc" | "price_desc";
  /**
   * @maxItems 12
   */
  ids?: string[];
  exclude?: string;
  limit?: number;
}
export interface ListListingsOutput {
  listings: {
    id: string;
    title: string;
    description: string;
    price: number;
    category: string;
    condition: string;
    imageUrl: string | null;
    status: "available" | "reserved" | "sold" | "__unknown__";
    isExample: boolean;
    saved: boolean;
    createdAt: string;
    bidding: {
      endsAt: string;
      open: boolean;
      highestBid: number | null;
      bidCount: number;
      minNextBid: number;
      leading: boolean;
    } | null;
  }[];
}
export function listListings(input: ListListingsInput = {}): Promise<ListListingsOutput> {
  return api.get<ListListingsOutput>(`/api/public/listings` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"listings":{"items":{"props":{"status":{"enum":["available","reserved","sold"]}}}}}}) as ListListingsOutput);
}

export interface ListMyReservationsOutput {
  listings: {
    id: string;
    title: string;
    description: string;
    price: number;
    category: string;
    condition: string;
    imageUrl: string | null;
    status: "available" | "reserved" | "sold" | "__unknown__";
    isExample: boolean;
    saved: boolean;
    createdAt: string;
    bidding: {
      endsAt: string;
      open: boolean;
      highestBid: number | null;
      bidCount: number;
      minNextBid: number;
      leading: boolean;
    } | null;
  }[];
}
export function listMyReservations(): Promise<ListMyReservationsOutput> {
  return api.get<ListMyReservationsOutput>(`/api/public/reservations`).then((data) => _knownEnums(data, {"props":{"listings":{"items":{"props":{"status":{"enum":["available","reserved","sold"]}}}}}}) as ListMyReservationsOutput);
}

export interface ListMySellRequestsOutput {
  requests: {
    id: string;
    title: string;
    category: string;
    condition: string;
    description: string;
    askingPrice: number | null;
    imageUrl: string | null;
    imageUrls: string[];
    status: "received" | "approved" | "declined" | "arrived" | "listed" | "sold" | "paid" | "__unknown__";
    sharePercent: number;
    proposedPrice: number | null;
    shippingCost: number | null;
    shopPrice: number | null;
    salePrice: number | null;
    payoutAmount: number | null;
    staffNote: string | null;
    contactEmail: string | null;
    createdAt: string;
  }[];
}
export function listMySellRequests(): Promise<ListMySellRequestsOutput> {
  return api.get<ListMySellRequestsOutput>(`/api/public/sell-requests`).then((data) => _knownEnums(data, {"props":{"requests":{"items":{"props":{"status":{"enum":["received","approved","declined","arrived","listed","sold","paid"]}}}}}}) as ListMySellRequestsOutput);
}

export interface ListSavedSearchesOutput {
  searches: {
    id: string;
    name: string;
    q: string | null;
    category: string | null;
    conditions: string[];
    minPrice: number | null;
    maxPrice: number | null;
    availableOnly: boolean;
    sort: "newest" | "price_asc" | "price_desc" | "__unknown__";
    createdAt: string;
  }[];
}
export function listSavedSearches(): Promise<ListSavedSearchesOutput> {
  return api.get<ListSavedSearchesOutput>(`/api/public/saved-searches`).then((data) => _knownEnums(data, {"props":{"searches":{"items":{"props":{"sort":{"enum":["newest","price_asc","price_desc"]}}}}}}) as ListSavedSearchesOutput);
}

export interface PlaceBidInput {
  listingId: string;
  amount: number;
}
export interface PlaceBidOutput {
  result: "placed" | "too_low" | "closed" | "__unknown__";
  listing: {
    id: string;
    title: string;
    description: string;
    price: number;
    category: string;
    condition: string;
    imageUrl: string | null;
    status: "available" | "reserved" | "sold" | "__unknown__";
    isExample: boolean;
    saved: boolean;
    createdAt: string;
    bidding: {
      endsAt: string;
      open: boolean;
      highestBid: number | null;
      bidCount: number;
      minNextBid: number;
      leading: boolean;
    } | null;
  };
}
export function placeBid(input: PlaceBidInput): Promise<PlaceBidOutput> {
  return api.post<PlaceBidOutput>(`/api/public/bids`, input).then((data) => _knownEnums(data, {"props":{"result":{"enum":["placed","too_low","closed"]},"listing":{"props":{"status":{"enum":["available","reserved","sold"]}}}}}) as PlaceBidOutput);
}

export interface RemoveSavedSearchInput {
  id: string;
}
export interface RemoveSavedSearchOutput {
  removed: boolean;
}
export function removeSavedSearch(input: RemoveSavedSearchInput): Promise<RemoveSavedSearchOutput> {
  return api.delete<RemoveSavedSearchOutput>(`/api/public/saved-searches` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ReserveListingInput {
  listingId: string;
}
export interface ReserveListingOutput {
  reserved: boolean;
}
export function reserveListing(input: ReserveListingInput): Promise<ReserveListingOutput> {
  return api.post<ReserveListingOutput>(`/api/public/reservations`, input);
}

export interface SaveSearchInput {
  name: string;
  q?: string;
  category?: string;
  /**
   * @maxItems 3
   */
  conditions?: string[];
  minPrice?: number;
  maxPrice?: number;
  availableOnly?: boolean;
  sort?: "newest" | "price_asc" | "price_desc";
}
export interface SaveSearchOutput {
  id: string;
  name: string;
  q: string | null;
  category: string | null;
  conditions: string[];
  minPrice: number | null;
  maxPrice: number | null;
  availableOnly: boolean;
  sort: "newest" | "price_asc" | "price_desc" | "__unknown__";
  createdAt: string;
}
export function saveSearch(input: SaveSearchInput): Promise<SaveSearchOutput> {
  return api.post<SaveSearchOutput>(`/api/public/saved-searches`, input).then((data) => _knownEnums(data, {"props":{"sort":{"enum":["newest","price_asc","price_desc"]}}}) as SaveSearchOutput);
}

export interface SetFavoriteInput {
  listingId: string;
  saved: boolean;
}
export interface SetFavoriteOutput {
  saved: boolean;
}
export function setFavorite(input: SetFavoriteInput): Promise<SetFavoriteOutput> {
  return api.post<SetFavoriteOutput>(`/api/public/favorites`, input);
}

export interface StaffCreateListingInput {
  id: string;
  title: string;
  description: string;
  category: "Phones" | "Laptops" | "Tablets" | "Audio" | "Cameras" | "Gaming" | "Wearables" | "Accessories";
  condition: "Like new" | "Used" | "Damaged";
  price: number;
  imagePath?: string;
  biddingDays?: number;
}
export interface StaffCreateListingOutput {
  id: string;
}
export function staffCreateListing(input: StaffCreateListingInput): Promise<StaffCreateListingOutput> {
  return api.post<StaffCreateListingOutput>(`/api/public/staff-listings`, input);
}

export interface StaffListAuctionsOutput {
  auctions: {
    listingId: string;
    title: string;
    isExample?: boolean;
    startPrice: number;
    endsAt: string;
    open: boolean;
    highestBid: number | null;
    bidCount: number;
    leaderEmail: string | null;
  }[];
}
export function staffListAuctions(): Promise<StaffListAuctionsOutput> {
  return api.get<StaffListAuctionsOutput>(`/api/public/staff-auctions`);
}

export interface StaffListRequestsOutput {
  requests: {
    id: string;
    title: string;
    category: string;
    condition: string;
    description: string;
    askingPrice: number | null;
    imageUrl: string | null;
    imageUrls: string[];
    status: "received" | "approved" | "declined" | "arrived" | "listed" | "sold" | "paid" | "__unknown__";
    sharePercent: number;
    proposedPrice: number | null;
    shippingCost: number | null;
    shopPrice: number | null;
    salePrice: number | null;
    payoutAmount: number | null;
    staffNote: string | null;
    contactEmail: string | null;
    createdAt: string;
  }[];
}
export function staffListRequests(): Promise<StaffListRequestsOutput> {
  return api.get<StaffListRequestsOutput>(`/api/public/staff-requests`).then((data) => _knownEnums(data, {"props":{"requests":{"items":{"props":{"status":{"enum":["received","approved","declined","arrived","listed","sold","paid"]}}}}}}) as StaffListRequestsOutput);
}

export interface StaffListReservationsOutput {
  reservations: {
    listingId: string;
    title: string;
    price: number;
    contactEmail: string | null;
    createdAt: string;
  }[];
}
export function staffListReservations(): Promise<StaffListReservationsOutput> {
  return api.get<StaffListReservationsOutput>(`/api/public/staff-reservations`);
}

export interface StaffResolveAuctionInput {
  listingId: string;
  outcome: "sold" | "released";
}
export interface StaffResolveAuctionOutput {
  ok: boolean;
}
export function staffResolveAuction(input: StaffResolveAuctionInput): Promise<StaffResolveAuctionOutput> {
  return api.post<StaffResolveAuctionOutput>(`/api/public/staff-auctions`, input);
}

export interface StaffResolveReservationInput {
  listingId: string;
  outcome: "sold" | "released";
}
export interface StaffResolveReservationOutput {
  ok: boolean;
}
export function staffResolveReservation(input: StaffResolveReservationInput): Promise<StaffResolveReservationOutput> {
  return api.post<StaffResolveReservationOutput>(`/api/public/staff-reservations`, input);
}

export interface StaffUpdateRequestInput {
  id: string;
  action: "approve" | "decline" | "arrived" | "list" | "sold" | "paid";
  price?: number;
  biddingDays?: number;
  shippingCost?: number;
  sharePercent?: number;
  note?: string;
}
export interface StaffUpdateRequestOutput {
  id: string;
  title: string;
  category: string;
  condition: string;
  description: string;
  askingPrice: number | null;
  imageUrl: string | null;
  imageUrls: string[];
  status: "received" | "approved" | "declined" | "arrived" | "listed" | "sold" | "paid" | "__unknown__";
  sharePercent: number;
  proposedPrice: number | null;
  shippingCost: number | null;
  shopPrice: number | null;
  salePrice: number | null;
  payoutAmount: number | null;
  staffNote: string | null;
  contactEmail: string | null;
  createdAt: string;
}
export function staffUpdateRequest(input: StaffUpdateRequestInput): Promise<StaffUpdateRequestOutput> {
  return api.post<StaffUpdateRequestOutput>(`/api/public/staff-requests`, input).then((data) => _knownEnums(data, {"props":{"status":{"enum":["received","approved","declined","arrived","listed","sold","paid"]}}}) as StaffUpdateRequestOutput);
}

export interface SuggestConditionInput {
  title?: string;
  category: "Phones" | "Laptops" | "Tablets" | "Audio" | "Cameras" | "Gaming" | "Wearables" | "Accessories";
  description?: string;
  /**
   * @maxItems 3
   */
  imagePaths?: string[];
}
export interface SuggestConditionOutput {
  condition: "Like new" | "Used" | "Damaged" | "__unknown__";
  reason: string;
}
/** Suggests one of the three condition grades from the seller's photos and description of the wear. */
export function suggestCondition(input: SuggestConditionInput): Promise<SuggestConditionOutput> {
  return api.post<SuggestConditionOutput>(`/api/public/condition-suggestions`, input).then((data) => _knownEnums(data, {"props":{"condition":{"enum":["Like new","Used","Damaged"]}}}) as SuggestConditionOutput);
}

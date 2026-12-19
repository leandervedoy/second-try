import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createShop } from "./shop.mjs";

function fixture(t) {
  const folder = mkdtempSync(join(tmpdir(), "second-try-test-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const origin = "http://127.0.0.1:4178";
  const shop = createShop(folder, origin);
  const call =
    (token) =>
    (method, route, body = {}) =>
      shop.call(method, "/api/public/" + route, body, token);
  const login = (email, password) =>
    shop.call("POST", "/auth/v1/token", { email, password }).access_token;
  const token = login("buyer@example.com", "second-try");
  return {
    shop,
    origin,
    folder,
    token,
    guest: call(null),
    buyer: call(token),
    staff: call(login("staff@example.com", "second-try-staff")),
  };
}

test("shop, filters, photo files, permissions and persistence", (t) => {
  const { guest, staff, buyer, origin, folder, token } = fixture(t);
  const all = guest("GET", "listings").listings;
  assert.equal(all.length, 8);
  for (const item of all)
    assert.ok(
      readFileSync(new URL("." + new URL(item.imageUrl).pathname, import.meta.url)).length > 1000,
    );
  assert.equal(
    guest("GET", "listings", {
      q: "phone",
      category: "Phones",
      maxPrice: 4000,
      conditions: ["Used"],
    }).listings.length,
    1,
  );
  assert.equal(guest("GET", "listings", { sort: "price_asc" }).listings[0].price, 690);
  assert.throws(() => guest("POST", "favorites", { listingId: all[0].id, saved: true }), {
    status: 401,
  });
  assert.throws(() => buyer("GET", "staff-requests"), { status: 403 });
  assert.equal(staff("GET", "me").isStaff, true);
  buyer("POST", "favorites", { listingId: all[0].id, saved: true });
  assert.equal(staff("GET", "favorites").listings.length, 0);
  const search = buyer("POST", "saved-searches", { name: "Phones", category: "Phones" });
  assert.equal(buyer("GET", "saved-searches").searches[0].id, search.id);
  assert.equal(buyer("DELETE", "saved-searches", { id: search.id }).removed, true);
  const restored = createShop(folder, origin);
  assert.equal(restored.call("GET", "/api/public/favorites", {}, token).listings[0].id, all[0].id);
});

test("bids, reservations and staff actions stay consistent across accounts", (t) => {
  const { guest, buyer, staff } = fixture(t);
  const listings = guest("GET", "listings").listings;
  const exampleId = listings.find((x) => x.bidding).id;
  assert.equal(buyer("POST", "bids", { listingId: exampleId, amount: 5990 }).result, "closed");
  assert.equal(buyer("POST", "reservations", { listingId: listings[0].id }).reserved, false);
  function newItem(title, category, biddingDays) {
    const { id } = buyer("POST", "sell-requests", { title, category, condition: "Used" });
    staff("POST", "staff-requests", { action: "approve", id, price: 5990, sharePercent: 60 });
    staff("POST", "staff-requests", { action: "arrived", id });
    staff("POST", "staff-requests", { action: "list", id, price: 5990, biddingDays });
    return guest("GET", "listings", { q: title }).listings[0].id;
  }
  const listingId = newItem("Test camera", "Cameras", 2);
  assert.equal(buyer("POST", "reservations", { listingId }).reserved, false);
  assert.equal(buyer("POST", "bids", { listingId, amount: 5900 }).result, "too_low");
  assert.equal(buyer("POST", "bids", { listingId, amount: 5990 }).listing.bidding.minNextBid, 6040);
  assert.equal(staff("POST", "bids", { listingId, amount: 6000 }).result, "too_low");
  assert.equal(staff("GET", "staff-auctions").auctions[0].leaderEmail, "buyer@example.com");
  staff("POST", "staff-auctions", { listingId, outcome: "sold" });
  assert.equal(guest("GET", "listings").listings.length, 8);
  const phone = { listingId: newItem("Test phone", "Phones") };
  assert.equal(buyer("POST", "reservations", phone).reserved, true);
  assert.equal(staff("POST", "reservations", phone).reserved, false);
  assert.equal(staff("GET", "staff-reservations").reservations[0].listingId, phone.listingId);
  staff("POST", "staff-reservations", { ...phone, outcome: "released" });
  assert.equal(buyer("GET", "reservations").listings.length, 0);
});

test("submission with photo through staff approval, sale and payout", (t) => {
  const { buyer, staff, shop } = fixture(t);
  const { path } = buyer("POST", "photo-uploads", { contentType: "image/jpeg" });
  shop.photo(path, readFileSync(new URL("samples/phone.jpg", import.meta.url)));
  const input = { title: "Example phone", category: "Phones", condition: "Used", imagePath: path };
  assert.throws(() => staff("POST", "sell-requests", input), { status: 400 });
  const { id } = buyer("POST", "sell-requests", input);
  const update = (action, params = {}) =>
    staff("POST", "staff-requests", { action, id, ...params });
  assert.throws(() => update("list", { price: 2100 }), { status: 409 });
  assert.throws(() => update("approve", { price: 2100, sharePercent: 85 }), { status: 400 });
  update("approve", { price: 2100, sharePercent: 60 });
  update("arrived", { shippingCost: 100 });
  update("list", { price: 2100, biddingDays: 3 });
  const item = buyer("GET", "listings").listings[0];
  assert.equal(item.title, input.title);
  assert.equal(item.bidding.open, true);
  buyer("POST", "bids", { listingId: item.id, amount: 2300 });
  staff("POST", "staff-auctions", { listingId: item.id, outcome: "sold" });
  assert.equal(buyer("GET", "sell-requests").requests[0].payoutAmount, 1280);
  assert.equal(update("paid").status, "paid");
});

test("new local account, session renewal, sign-out and deletion", (t) => {
  const { shop } = fixture(t);
  const credentials = { email: "new@example.com", password: "temporary" };
  const session = shop.call("POST", "/auth/v1/signup", credentials);
  const renewed = shop.call("POST", "/auth/v1/token", { refresh_token: session.refresh_token });
  const me = (token) => shop.call("GET", "/api/public/me", {}, token);
  assert.throws(() => me(session.access_token), { status: 401 });
  assert.equal(me(renewed.access_token).isStaff, false);
  shop.call("POST", "/auth/v1/logout", {}, renewed.access_token);
  assert.throws(() => me(renewed.access_token), { status: 401 });
  const signedIn = shop.call("POST", "/auth/v1/token", credentials);
  shop.call("DELETE", "/api/public/me", {}, signedIn.access_token);
  assert.throws(() => shop.call("POST", "/auth/v1/token", credentials));
});

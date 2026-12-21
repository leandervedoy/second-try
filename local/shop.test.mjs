import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createShop } from "./shop.mjs";
import { origin } from "./config.mjs";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+KDv78AAAAABJRU5ErkJggg==",
  "base64",
);
const product = (overrides = {}) => ({
  id: randomUUID(),
  title: "Test phone",
  category: "Phones",
  condition: "Used",
  description: "Test description",
  price: 2500,
  ...overrides,
});

function fixture(t) {
  const folder = mkdtempSync(join(tmpdir(), "second-try-test-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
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
  assert.deepEqual(guest("GET", "listings").listings, []);
  staff("POST", "staff-listings", product());
  staff(
    "POST",
    "staff-listings",
    product({ title: "Test camera", category: "Cameras", price: 690 }),
  );
  const all = guest("GET", "listings").listings;
  assert.equal(all.length, 2);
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
  assert.equal(guest("GET", "listings").listings.length, 0);
  const phone = { listingId: newItem("Test phone", "Phones") };
  assert.equal(buyer("POST", "reservations", phone).reserved, true);
  assert.equal(staff("POST", "reservations", phone).reserved, false);
  assert.equal(staff("GET", "staff-reservations").reservations[0].listingId, phone.listingId);
  staff("POST", "staff-reservations", { ...phone, outcome: "released" });
  assert.equal(buyer("GET", "reservations").listings.length, 0);
});

test("submission with photo through staff approval, sale and payout", (t) => {
  const { buyer, staff, shop } = fixture(t);
  const { path } = buyer("POST", "photo-uploads", { contentType: "image/png" });
  shop.photo(path, png);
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

test("only staff can publish directly, with their own image, without a seller or duplicate", (t) => {
  const { shop, guest, buyer, staff, folder, token } = fixture(t);
  const post = (body) => staff("POST", "staff-listings", body);
  const input = product();
  assert.throws(() => guest("POST", "staff-listings", input), { status: 401 });
  assert.throws(() => buyer("POST", "staff-listings", { ...input, isStaff: true }), {
    status: 403,
  });
  for (const bad of [
    { price: 0 },
    { price: 1.1 },
    { price: 1000001 },
    { title: "  " },
    { category: "Invalid" },
    { condition: "Invalid" },
    { biddingDays: 15 },
    { biddingDays: 0 },
  ]) {
    assert.throws(() => post({ ...input, ...bad }), { status: 400 });
  }
  const upload = (caller) => caller("POST", "photo-uploads", { contentType: "image/png" }).path;
  const foreign = upload(buyer);
  shop.photo(foreign, png);
  assert.throws(() => post({ ...input, imagePath: foreign }), { status: 400 });
  const imagePath = upload(staff);
  assert.throws(() => post({ ...input, imagePath }), { status: 400 });
  shop.photo(imagePath, png);
  const withPhoto = { ...input, imagePath };
  assert.deepEqual(post(withPhoto), { id: input.id });
  assert.deepEqual(post(withPhoto), { id: input.id });
  assert.throws(() => post({ ...withPhoto, price: 99 }), { status: 409 });
  assert.equal(guest("GET", "listings").listings.length, 1);
  const item = guest("GET", "listings/" + input.id);
  assert.equal(item.isExample, false);
  assert.equal(item.imageUrl, origin + "/photos/" + imagePath);
  assert.deepEqual(readFileSync(shop.photo(imagePath).target), png);
  assert.deepEqual(staff("GET", "staff-requests").requests, []);
  assert.equal(buyer("POST", "reservations", { listingId: item.id }).reserved, true);
  const auction = post(product({ biddingDays: 2 }));
  assert.equal(buyer("POST", "bids", { listingId: auction.id, amount: 2500 }).result, "placed");
  const restored = createShop(folder, origin);
  assert.equal(restored.call("GET", "/api/public/listings", {}, token).listings.length, 2);
});

test("upgrading removes only marked examples and their saved references", (t) => {
  const { folder, buyer, staff, token } = fixture(t);
  const { id } = staff("POST", "staff-listings", product());
  buyer("POST", "favorites", { listingId: id, saved: true });
  const file = join(folder, "store.json");
  const db = JSON.parse(readFileSync(file, "utf8"));
  const example = { ...db.items[0], id: randomUUID(), isExample: true };
  db.items.push(example);
  for (const user of db.users) user.saved.push(example.id);
  writeFileSync(file, JSON.stringify(db));
  const upgraded = createShop(folder, origin);
  assert.deepEqual(
    upgraded.call("GET", "/api/public/listings", {}).listings.map((i) => i.id),
    [id],
  );
  assert.deepEqual(
    upgraded.call("GET", "/api/public/favorites", {}, token).listings.map((i) => i.id),
    [id],
  );
  assert.ok(!readFileSync(file, "utf8").includes(example.id));
});

test("password changes require a valid session and keep the same account and role", (t) => {
  const { shop, buyer } = fixture(t);
  const login = (password) => shop.call("POST", "/auth/v1/token", { email: "staff@example.com", password });
  const old = login("second-try-staff");
  const active = login("second-try-staff");
  const change = (password, token) => shop.call("PUT", "/auth/v1/user", { password }, token);
  assert.throws(() => change("new test password", null), { status: 401 });
  assert.throws(() => change("short", active.access_token), { status: 400 });
  assert.equal(change("new test password", active.access_token).id, active.user.id);
  assert.throws(() => login("second-try-staff"), { status: 400 });
  assert.throws(() => shop.call("GET", "/api/public/me", {}, old.access_token), { status: 401 });
  const renewed = login("new test password");
  assert.equal(shop.call("GET", "/api/public/me", {}, renewed.access_token).isStaff, true);
  assert.equal(buyer("GET", "me").isStaff, false);
});

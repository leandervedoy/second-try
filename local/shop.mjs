// Only the loopback preview uses this store. Installed builds use the normal project API.
import { randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { minNextBid, biddingState, MAX_BIDDING_DAYS } from "../src/lib/bidding.ts";
import { CATEGORIES, CONDITIONS } from "../src/lib/catalog.ts";
import { payoutFor, isAllowedShare } from "../src/lib/payout.ts";
import { hasSearchTerms, MAX_SAVED_SEARCHES } from "../src/lib/saved-search.ts";

export function requireThat(ok, status = 400, message = "Bad request") {
  if (!ok) throw Object.assign(new Error(message), { status });
}
const stamp = (offset = 0) => new Date(Date.now() + offset).toISOString();
const between = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const round = (days) => ({
  endsAt: stamp(days * 86400000),
  highestBid: null,
  bidCount: 0,
  leader: null,
});
function account(email, password, staff = false) {
  const id = randomUUID();
  return {
    id,
    email,
    staff,
    passwordHash: scryptSync(password, id, 32).toString("hex"),
    saved: [],
    searches: [],
    created_at: stamp(),
  };
}
function initialState() {
  return {
    items: [],
    users: [
      account("staff@example.com", "second-try-staff", true),
      account("buyer@example.com", "second-try"),
    ],
    sessions: [],
    requests: [],
    photos: [],
  };
}
const publicUser = ({ id, email, created_at }) => ({
  id,
  email,
  created_at,
  aud: "authenticated",
  role: "authenticated",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  email_confirmed_at: created_at,
});

export function createShop(folder, origin) {
  mkdirSync(folder, { recursive: true });
  const file = join(folder, "store.json");
  const db = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : initialState();
  function persist() {
    writeFileSync(file + ".new", JSON.stringify(db), { mode: 0o600 });
    renameSync(file + ".new", file);
  }
  function removeExamples() {
    const ids = new Set(db.items.filter((item) => item.isExample === true).map((item) => item.id));
    if (ids.size) {
      db.items = db.items.filter((item) => !ids.has(item.id));
      for (const user of db.users) user.saved = user.saved.filter((id) => !ids.has(id));
    }
    return ids.size;
  }
  if (removeExamples() || !existsSync(file)) persist();
  function sold(item) {
    item.status = "sold";
    delete item.reservation;
    const submission = db.requests.find((r) => r.listingId === item.id);
    if (submission)
      Object.assign(submission, {
        status: "sold",
        salePrice: item.price,
        shopPrice: item.price,
        payoutAmount: payoutFor(item.price, submission.sharePercent, submission.shippingCost ?? 0),
      });
  }
  function auth(path, input, user, token, method) {
    const email = String(input.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(input.password ?? "");
    if (path === "logout") {
      db.sessions = db.sessions.filter((s) => s.access_token !== token);
      return {};
    }
    if (path === "user") {
      requireThat(user, 401);
      if (method === "PUT") {
        requireThat(typeof input.password === "string" && between(password.length, 12, 128));
        user.passwordHash = scryptSync(password, user.id, 32).toString("hex");
        db.sessions = db.sessions.filter((s) => s.id !== user.id || s.access_token === token);
      }
      return publicUser(user);
    }
    let owner;
    if (path === "token" && input.refresh_token) {
      const session = db.sessions.find((s) => s.refresh_token === input.refresh_token);
      owner = db.users.find((u) => u.id === session?.id);
      requireThat(owner, 401);
      db.sessions = db.sessions.filter((s) => s !== session);
    } else {
      requireThat(
        /^\S+@\S+\.\S+$/.test(email) && email.length < 256 && between(password.length, 6, 256),
      );
      owner = db.users.find((u) => u.email === email);
      if (path === "signup") {
        requireThat(!owner, 409, "This email is already in use");
        owner = account(email, password);
        db.users.push(owner);
      } else {
        requireThat(
          path === "token" &&
            owner &&
            timingSafeEqual(
              scryptSync(password, owner.id, 32),
              Buffer.from(owner.passwordHash, "hex"),
            ),
          400,
          "Invalid login credentials",
        );
      }
    }
    const session = {
      id: owner.id,
      access_token: "local-" + randomUUID(),
      refresh_token: randomUUID(),
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    };
    db.sessions = db.sessions.filter((s) => s.expires_at > Date.now() / 1000 - 86400 * 30);
    db.sessions.push(session);
    return { ...session, user: publicUser(owner), token_type: "bearer", expires_in: 3600 };
  }
  function handle(method, path, input, token) {
    const current = db.sessions.find(
      (s) => s.access_token === token && s.expires_at > Date.now() / 1000,
    );
    const user = db.users.find((u) => u.id === current?.id);
    if (path.startsWith("/auth/v1/")) return auth(path.slice(9), input, user, token, method);
    const operation = method + " " + path.replace(/^\/api\/public\//, "");
    const email = (id) => db.users.find((u) => u.id === id)?.email ?? null;
    function itemById(id) {
      const item = db.items.find((i) => i.id === id);
      requireThat(item, 404, "Item not found");
      return item;
    }
    function listing({ auction, image, reservation, ...item }) {
      const state = biddingState(auction?.endsAt ?? null, new Date(), auction?.bidCount ?? 0);
      return {
        ...item,
        imageUrl: image ? origin + image : null,
        saved: user?.saved.includes(item.id) ?? false,
        status: state === "won" && item.status === "available" ? "reserved" : item.status,
        bidding: auction
          ? {
              endsAt: auction.endsAt,
              open: state === "open",
              highestBid: auction.highestBid,
              bidCount: auction.bidCount,
              minNextBid: minNextBid(item.price, auction.highestBid),
              leading: auction.leader === user?.id,
            }
          : null,
      };
    }
    if (operation === "GET version") return { allowed: true, updateAvailable: false };
    if (operation.startsWith("GET listings/")) return listing(itemById(path.split("/").pop()));
    if (operation === "GET listings") {
      const q = (input.q ?? "").toLowerCase().trim();
      const found = db.items.filter(
        (i) =>
          i.status !== "sold" &&
          (!input.category || i.category === input.category) &&
          (!input.conditions?.length || input.conditions.includes(i.condition)) &&
          i.title.toLowerCase().includes(q) &&
          i.price >= (input.minPrice ?? 0) &&
          i.price <= (input.maxPrice ?? Infinity) &&
          i.id !== input.exclude &&
          (!input.ids || input.ids.includes(i.id)) &&
          (!input.availableOnly || listing(i).status === "available"),
      );
      if (input.sort === "price_asc") found.sort((a, b) => a.price - b.price);
      if (input.sort === "price_desc") found.sort((a, b) => b.price - a.price);
      return { listings: found.slice(0, input.limit ?? 100).map(listing) };
    }
    requireThat(user, 401, "Sign in first");
    if (path.includes("/staff-") || operation === "DELETE listings")
      requireThat(user.staff, 403, "Only Vedoy staff can do this");
    const requestView = ({ owner, listingId, ...r }) => r;
    switch (operation) {
      case "GET me":
        return { isStaff: user.staff };
      case "DELETE me": {
        db.sessions = db.sessions.filter((s) => s.id !== user.id);
        db.users = db.users.filter((u) => u !== user);
        db.requests = db.requests.filter(
          (r) => r.owner !== user.id || !["received", "declined", "paid"].includes(r.status),
        );
        const published = new Set(db.items.map((i) => i.image));
        const retained = new Set(db.requests.flatMap((r) => r.imageUrls));
        db.photos = db.photos.filter((photo) => {
          if (
            photo.owner !== user.id ||
            published.has("/photos/" + photo.id) ||
            retained.has(origin + "/photos/" + photo.id)
          )
            return true;
          rmSync(join(folder, photo.id), { force: true });
          return false;
        });
        for (const item of db.items) {
          if (item.reservation?.owner === user.id) {
            delete item.reservation;
            item.status = "available";
          }
          if (item.auction?.leader === user.id) item.auction.leader = null;
        }
        return { deleted: true };
      }
      case "GET favorites":
        return { listings: db.items.filter((i) => user.saved.includes(i.id)).map(listing) };
      case "POST favorites": {
        const item = itemById(input.listingId);
        user.saved = user.saved.filter((id) => id !== item.id);
        if (input.saved) user.saved.unshift(item.id);
        return { saved: !!input.saved };
      }
      case "GET saved-searches":
        return { searches: user.searches };
      case "POST saved-searches": {
        requireThat(hasSearchTerms(input) && input.name?.trim());
        requireThat(user.searches.length < MAX_SAVED_SEARCHES, 409, "Remove an old search first.");
        const {
          name,
          q = null,
          category = null,
          conditions = [],
          minPrice = null,
          maxPrice = null,
          availableOnly = false,
          sort = "newest",
        } = input;
        const search = {
          id: randomUUID(),
          name,
          q,
          category,
          conditions,
          minPrice,
          maxPrice,
          availableOnly,
          sort,
          createdAt: stamp(),
        };
        user.searches.unshift(search);
        return search;
      }
      case "DELETE saved-searches": {
        const count = user.searches.length;
        user.searches = user.searches.filter((s) => s.id !== input.id);
        return { removed: count !== user.searches.length };
      }
      case "POST bids": {
        const item = itemById(input.listingId);
        const { bidding } = listing(item);
        requireThat(between(input.amount, 1, 10000000));
        if (item.isExample || !bidding?.open || item.status !== "available")
          return { result: "closed", listing: listing(item) };
        if (input.amount < bidding.minNextBid) return { result: "too_low", listing: listing(item) };
        Object.assign(item.auction, {
          highestBid: input.amount,
          bidCount: bidding.bidCount + 1,
          leader: user.id,
        });
        return { result: "placed", listing: listing(item) };
      }
      case "GET reservations":
        return { listings: db.items.filter((i) => i.reservation?.owner === user.id).map(listing) };
      case "POST reservations": {
        const item = itemById(input.listingId);
        const view = listing(item);
        if (item.isExample || view.status !== "available" || view.bidding?.open)
          return { reserved: false };
        item.reservation = { owner: user.id, createdAt: stamp() };
        item.status = "reserved";
        return { reserved: true };
      }
      case "POST staff-listings": {
        const {
          id,
          title,
          description = "",
          category,
          condition,
          price,
          biddingDays,
          imagePath,
        } = input;
        requireThat(
          typeof id === "string" &&
            /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) &&
            typeof title === "string" &&
            between(title.trim().length, 2, 100) &&
            typeof description === "string" &&
            description.trim().length <= 1000 &&
            CATEGORIES.includes(category) &&
            CONDITIONS.includes(condition) &&
            between(price, 1, 1000000) &&
            (biddingDays === undefined || between(biddingDays, 1, MAX_BIDDING_DAYS)),
        );
        if (imagePath !== undefined) {
          requireThat(
            db.photos.some((p) => p.id === imagePath && p.owner === user.id && p.uploaded),
          );
        }
        const image = imagePath ? "/photos/" + imagePath : null;
        const existing = db.items.find((item) => item.id === id);
        if (existing) {
          requireThat(
            existing.title === title.trim() &&
              existing.price === price &&
              existing.category === category &&
              existing.condition === condition &&
              existing.description === description.trim() &&
              existing.image === image &&
              Boolean(existing.auction) === Boolean(biddingDays),
            409,
          );
          return { id };
        }
        db.items.unshift({
          id,
          title: title.trim(),
          description: description.trim(),
          category,
          condition,
          price,
          image,
          isExample: false,
          status: "available",
          createdAt: stamp(),
          auction: biddingDays ? round(biddingDays) : null,
        });
        return { id };
      }
      case "POST photo-uploads": {
        requireThat(["image/jpeg", "image/png", "image/webp"].includes(input.contentType));
        const id = randomUUID();
        db.photos.push({ id, owner: user.id, type: input.contentType, uploaded: false });
        return { path: id, uploadUrl: origin + "/photos/" + id };
      }
      case "POST condition-suggestions":
        throw Object.assign(new Error("Photo assessment is unavailable in the local preview"), {
          status: 503,
        });
      case "GET sell-requests":
        return { requests: db.requests.filter((r) => r.owner === user.id).map(requestView) };
      case "POST sell-requests": {
        const { title, category, condition, description = "", askingPrice = null } = input;
        requireThat(
          between(title?.trim().length, 2, 100) &&
            description.length <= 1000 &&
            (askingPrice === null || between(askingPrice, 0, 1000000)),
        );
        const ids = [input.imagePath, ...(input.extraImagePaths ?? [])].filter(Boolean);
        requireThat(
          ids.length <= 3 &&
            ids.every((id) =>
              db.photos.some((p) => p.id === id && p.owner === user.id && p.uploaded),
            ),
        );
        const imageUrls = ids.map((id) => origin + "/photos/" + id);
        const r = {
          id: randomUUID(),
          owner: user.id,
          title,
          category,
          condition,
          description,
          askingPrice,
          imageUrls,
          imageUrl: imageUrls[0] ?? null,
          status: "received",
          sharePercent: 60,
          proposedPrice: null,
          shippingCost: null,
          shopPrice: null,
          salePrice: null,
          payoutAmount: null,
          staffNote: null,
          contactEmail: user.email,
          createdAt: stamp(),
        };
        db.requests.unshift(r);
        return requestView(r);
      }
      case "GET staff-requests":
        return { requests: db.requests.map(requestView) };
      case "POST staff-requests": {
        const r = db.requests.find((r) => r.id === input.id);
        const { action, price, biddingDays, sharePercent, shippingCost = 0, note } = input;
        const from = {
          approve: "received",
          decline: "received",
          arrived: "approved",
          list: "arrived",
          sold: "listed",
          paid: "sold",
        };
        requireThat(r && r.status === from[action], 409, "This item has already moved on");
        if (action === "approve") {
          requireThat(
            isAllowedShare(sharePercent) && (price === undefined || between(price, 1, 1000000)),
          );
          Object.assign(r, { status: "approved", proposedPrice: price ?? null, sharePercent });
        } else if (action === "list") {
          requireThat(
            between(price, 1, 1000000) &&
              (biddingDays === undefined || between(biddingDays, 1, MAX_BIDDING_DAYS)),
          );
          const { title, description, category, condition } = r;
          const id = randomUUID();
          db.items.unshift({
            id,
            title,
            description,
            category,
            condition,
            price,
            image: r.imageUrl?.slice(origin.length) ?? null,
            status: "available",
            isExample: false,
            createdAt: stamp(),
            auction: biddingDays ? round(biddingDays) : null,
          });
          Object.assign(r, { listingId: id, shopPrice: price, status: "listed" });
        } else if (action === "arrived") {
          requireThat(between(shippingCost, 0, 100000));
          Object.assign(r, { shippingCost, status: "arrived" });
        } else if (action === "sold") sold(itemById(r.listingId));
        else r.status = action === "decline" ? "declined" : "paid";
        if (note) r.staffNote = note;
        return requestView(r);
      }
      case "GET staff-auctions":
        return {
          auctions: db.items
            .filter((i) => i.auction && i.status === "available")
            .map((i) => ({
              listingId: i.id,
              title: i.title,
              isExample: false,
              startPrice: i.price,
              endsAt: i.auction.endsAt,
              open: listing(i).bidding.open,
              highestBid: i.auction.highestBid,
              bidCount: i.auction.bidCount,
              leaderEmail: email(i.auction.leader),
            })),
        };
      case "GET staff-reservations":
        return {
          reservations: db.items
            .filter((i) => i.reservation)
            .map((i) => ({
              listingId: i.id,
              title: i.title,
              price: i.price,
              contactEmail: email(i.reservation.owner),
              createdAt: i.reservation.createdAt,
            })),
        };
      case "POST staff-reservations":
      case "POST staff-auctions": {
        const item = itemById(input.listingId);
        const bidding = operation === "POST staff-auctions";
        requireThat(bidding ? item.auction : item.reservation, 409);
        requireThat(["sold", "released"].includes(input.outcome));
        if (input.outcome === "sold") {
          if (bidding) {
            requireThat(item.auction.highestBid, 409);
            item.price = item.auction.highestBid;
          }
          sold(item);
        } else if (bidding) item.auction = null;
        else {
          delete item.reservation;
          item.status = "available";
        }
        return { ok: true };
      }
      case "DELETE listings":
        return { removed: removeExamples() };
      default:
        throw Object.assign(new Error("Unknown operation"), { status: 404 });
    }
  }
  return {
    call(method, path, input, token) {
      const result = handle(method, path, input, token);
      if (method !== "GET") persist();
      return result;
    },
    photo(id, content) {
      const photo = db.photos.find((p) => p.id === id);
      requireThat(photo, 404);
      const target = join(folder, photo.id);
      if (content) {
        requireThat(!photo.uploaded && content.length > 0 && content.length <= 10485760);
        writeFileSync(target, content, { flag: "wx", mode: 0o600 });
        photo.uploaded = true;
        persist();
      }
      requireThat(photo.uploaded, 404);
      return { type: photo.type, target };
    },
  };
}

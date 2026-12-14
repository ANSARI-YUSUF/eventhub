const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { createApp } = require("../src/app");
const { resolveJwtSecret } = require("../src/auth");
const {
  connectDb,
  disconnectDb,
  resolveMongoUri,
  seedDatabase,
} = require("../src/db");

describe("EventHub Node.js REST API (MongoDB, Customer/Organizer/Admin)", () => {
  let server;
  let baseUrl;
  let testDbUri;
  let customerToken;
  let otherCustomerToken;
  let organizerToken;
  let otherOrganizerToken;
  let adminToken;

  const request = async (method, route, { token, body } = {}) => {
    const res = await fetch(`${baseUrl}${route}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };

  before(async () => {
    testDbUri = `mongodb://127.0.0.1:27017/eventhub_test_${Date.now()}`;
    await connectDb(testDbUri);
    await seedDatabase();
    const { server: httpServer } = createApp({ jwtSecret: "test-secret-key" });
    server = httpServer;
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
    }
    await disconnectDb();
  });

  it("registers customer & organizer, blocks admin signup, and logs in seeded admin", async () => {
    const regCustomer = await request("POST", "/api/auth/register", {
      body: {
        name: "Jane Customer",
        email: "jane@example.com",
        password: "secret123",
      },
    });
    assert.equal(regCustomer.status, 201);
    assert.equal(regCustomer.data.user.role, "customer");
    assert.ok(regCustomer.data.token);
    customerToken = regCustomer.data.token;

    const dupCustomer = await request("POST", "/api/auth/register", {
      body: {
        name: "Jane Duplicate",
        email: "jane@example.com",
        password: "secret123",
      },
    });
    assert.equal(dupCustomer.status, 409);

    const regOtherCustomer = await request("POST", "/api/auth/register", {
      body: {
        name: "Bob Customer",
        email: "bob@example.com",
        password: "secret123",
        role: "customer",
      },
    });
    assert.equal(regOtherCustomer.status, 201);
    otherCustomerToken = regOtherCustomer.data.token;

    const regOrganizer = await request("POST", "/api/auth/register", {
      body: {
        name: "Sam Organizer",
        email: "sam.org@example.com",
        password: "orgpassword",
        role: "organizer",
      },
    });
    assert.equal(regOrganizer.status, 201);
    assert.equal(regOrganizer.data.user.role, "organizer");
    organizerToken = regOrganizer.data.token;

    const regOtherOrg = await request("POST", "/api/auth/register", {
      body: {
        name: "Other Organizer",
        email: "other.org@example.com",
        password: "orgpassword",
        role: "organizer",
      },
    });
    assert.equal(regOtherOrg.status, 201);
    otherOrganizerToken = regOtherOrg.data.token;

    // Public admin registration must be blocked
    const regAdminBlocked = await request("POST", "/api/auth/register", {
      body: {
        name: "Fake Admin",
        email: "fakeadmin@example.com",
        password: "adminpassword",
        role: "admin",
      },
    });
    assert.equal(regAdminBlocked.status, 403);

    // Pre-seeded admin logs in with username="admin" and password="admin"
    const loginAdmin = await request("POST", "/api/auth/login", {
      body: { username: "admin", password: "admin" },
    });
    assert.equal(loginAdmin.status, 200);
    assert.equal(loginAdmin.data.user.role, "admin");
    adminToken = loginAdmin.data.token;

    const badLogin = await request("POST", "/api/auth/login", {
      body: { username: "admin", password: "wrong" },
    });
    assert.equal(badLogin.status, 401);

    const meOrganizer = await request("GET", "/api/auth/me", {
      token: organizerToken,
    });
    assert.equal(meOrganizer.status, 200);
    assert.equal(meOrganizer.data.user.role, "organizer");
  });

  it("rejects unauthenticated access to protected endpoints", async () => {
    const res = await request("GET", "/api/events");
    assert.equal(res.status, 401);
  });

  it("enforces customer, organizer (own events), and admin (all access) permissions", async () => {
    const futureDate = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    const customerCreate = await request("POST", "/api/events", {
      token: customerToken,
      body: {
        eventCode: "CUST-01",
        name: "Unauthorized Event",
        venue: "Hall A",
        category: "conference",
        dateTime: futureDate,
        ticketPrice: 20,
        seatsAvailable: 50,
      },
    });
    assert.equal(customerCreate.status, 403);

    const orgCreated = await request("POST", "/api/events", {
      token: organizerToken,
      body: {
        eventCode: "ROCK-999",
        name: "Rock Arena Night",
        venue: "Madison Square",
        category: "concert",
        dateTime: futureDate,
        ticketPrice: 65,
        seatsAvailable: 10,
      },
    });
    assert.equal(orgCreated.status, 201);
    assert.equal(orgCreated.data.event.eventCode, "ROCK-999");

    const dupCode = await request("POST", "/api/events", {
      token: adminToken,
      body: {
        eventCode: "rock-999",
        name: "Duplicate Code Show",
        venue: "Other Venue",
        category: "concert",
        dateTime: futureDate,
        ticketPrice: 30,
        seatsAvailable: 20,
      },
    });
    assert.equal(dupCode.status, 409);

    const ownerMine = await request("GET", "/api/events?mine=true", {
      token: organizerToken,
    });
    assert.equal(ownerMine.status, 200);
    assert.equal(ownerMine.data.events.length, 1);
    assert.equal(ownerMine.data.events[0].id, orgCreated.data.event.id);
    assert.equal(ownerMine.data.events[0].organizerName, "Sam Organizer");

    const byOrganizerName = await request(
      "GET",
      `/api/events?organizerName=${encodeURIComponent("Sam Organizer")}`,
      { token: organizerToken }
    );
    assert.equal(byOrganizerName.status, 200);
    assert.equal(byOrganizerName.data.events.length, 1);
    assert.equal(byOrganizerName.data.events[0].id, orgCreated.data.event.id);

    const otherOrgMine = await request("GET", "/api/events?mine=true", {
      token: otherOrganizerToken,
    });
    assert.equal(otherOrgMine.status, 200);
    assert.equal(otherOrgMine.data.events.length, 0);

    const otherOrgUpdate = await request(
      "PUT",
      `/api/events/${orgCreated.data.event.id}`,
      {
        token: otherOrganizerToken,
        body: { name: "Hijacked Event" },
      }
    );
    assert.equal(otherOrgUpdate.status, 403);

    const otherOrgSeats = await request(
      "POST",
      `/api/events/${orgCreated.data.event.id}/add-seats`,
      {
        token: otherOrganizerToken,
        body: { seats: 5 },
      }
    );
    assert.equal(otherOrgSeats.status, 403);

    const ownerOrgSeats = await request(
      "POST",
      `/api/events/${orgCreated.data.event.id}/add-seats`,
      {
        token: organizerToken,
        body: { seats: 15 },
      }
    );
    assert.equal(ownerOrgSeats.status, 200);
    assert.equal(ownerOrgSeats.data.event.seatsAvailable, 25);

    const adminUpdateOrgEvent = await request(
      "PUT",
      `/api/events/${orgCreated.data.event.id}`,
      {
        token: adminToken,
        body: { ticketPrice: 70 },
      }
    );
    assert.equal(adminUpdateOrgEvent.status, 200);
    assert.equal(adminUpdateOrgEvent.data.event.ticketPrice, 70);

    const secondEvent = await request("POST", "/api/events", {
      token: adminToken,
      body: {
        eventCode: "SPORT-777",
        name: "City Marathon",
        venue: "Central Park",
        category: "sports",
        dateTime: futureDate,
        ticketPrice: 40,
        seatsAvailable: 30,
      },
    });
    assert.equal(secondEvent.status, 201);

    const dupUpdate = await request(
      "PUT",
      `/api/events/${secondEvent.data.event.id}`,
      {
        token: adminToken,
        body: { eventCode: "ROCK-999" },
      }
    );
    assert.equal(dupUpdate.status, 409);

    const searchByCatAndPrice = await request(
      "GET",
      "/api/events/search?category=concert&minPrice=50&maxPrice=80&venue=Madison",
      { token: customerToken }
    );
    assert.equal(searchByCatAndPrice.status, 200);
    assert.ok(
      searchByCatAndPrice.data.events.some(
        (e) => e.id === orgCreated.data.event.id
      )
    );

    const deleted = await request(
      "DELETE",
      `/api/events/${secondEvent.data.event.id}`,
      { token: adminToken }
    );
    assert.equal(deleted.status, 200);

    const orgUsersRes = await request("GET", "/api/admin/users", {
      token: organizerToken,
    });
    assert.equal(orgUsersRes.status, 403);

    const adminUsersRes = await request("GET", "/api/admin/users", {
      token: adminToken,
    });
    assert.equal(adminUsersRes.status, 200);
    assert.ok(adminUsersRes.data.users.length >= 5);
  });

  it("enforces booking rules, past-event lock, and single cancellation", async () => {
    const pastDate = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const futureDate = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    const pastEvent = await request("POST", "/api/events", {
      token: adminToken,
      body: {
        eventCode: "PAST-001",
        name: "Past Conference",
        venue: "Old Hall",
        category: "conference",
        dateTime: pastDate,
        ticketPrice: 50,
        seatsAvailable: 20,
      },
    });
    assert.equal(pastEvent.status, 201);

    const upcomingList = await request("GET", "/api/events", {
      token: customerToken,
    });
    assert.equal(upcomingList.status, 200);
    assert.equal(
      upcomingList.data.events.some((e) => e.id === pastEvent.data.event.id),
      false
    );

    const bookPast = await request(
      "POST",
      `/api/events/${pastEvent.data.event.id}/book`,
      { token: customerToken, body: { tickets: 1 } }
    );
    assert.equal(bookPast.status, 400);

    const liveEvent = await request("POST", "/api/events", {
      token: adminToken,
      body: {
        eventCode: "LIVE-202",
        name: "Live Theatre Gala",
        venue: "Grand Stage",
        category: "theatre",
        dateTime: futureDate,
        ticketPrice: 80,
        seatsAvailable: 5,
      },
    });
    assert.equal(liveEvent.status, 201);
    const liveId = liveEvent.data.event.id;

    for (const badTickets of [0, -1, 1.5, "2", 6]) {
      const invalidBook = await request("POST", `/api/events/${liveId}/book`, {
        token: customerToken,
        body: { tickets: badTickets },
      });
      assert.equal(invalidBook.status, 400);
    }

    // Confirm seatsAvailable remained 5 after all invalid requests
    const afterInvalid = await request("GET", "/api/events", {
      token: customerToken,
    });
    const liveAfterInvalid = afterInvalid.data.events.find(
      (e) => e.id === liveId
    );
    assert.equal(liveAfterInvalid.seatsAvailable, 5);

    const validBook = await request("POST", `/api/events/${liveId}/book`, {
      token: customerToken,
      body: { tickets: 3 },
    });
    assert.equal(validBook.status, 201);
    assert.equal(validBook.data.booking.tickets, 3);
    assert.equal(validBook.data.booking.totalPrice, 240);
    assert.equal(validBook.data.booking.status, "confirmed");
    assert.equal(validBook.data.event.seatsAvailable, 2);

    // Organizer-owned event bookings endpoint: owner & admin allowed, other organizer & customer forbidden
    const orgEvent = await request("POST", "/api/events", {
      token: organizerToken,
      body: {
        eventCode: "ORG-BKG-1",
        name: "Organizer Showcase",
        venue: "Studio Hall",
        category: "conference",
        dateTime: futureDate,
        ticketPrice: 40,
        seatsAvailable: 10,
      },
    });
    assert.equal(orgEvent.status, 201);
    const orgEventId = orgEvent.data.event.id;

    const custBookOrgEvent = await request(
      "POST",
      `/api/events/${orgEventId}/book`,
      { token: customerToken, body: { tickets: 2 } }
    );
    assert.equal(custBookOrgEvent.status, 201);

    const custViewBookings = await request(
      "GET",
      `/api/events/${orgEventId}/bookings`,
      { token: customerToken }
    );
    assert.equal(custViewBookings.status, 403);

    const otherOrgViewBookings = await request(
      "GET",
      `/api/events/${orgEventId}/bookings`,
      { token: otherOrganizerToken }
    );
    assert.equal(otherOrgViewBookings.status, 403);

    const ownerViewBookings = await request(
      "GET",
      `/api/events/${orgEventId}/bookings`,
      { token: organizerToken }
    );
    assert.equal(ownerViewBookings.status, 200);
    assert.equal(ownerViewBookings.data.bookings.length, 1);
    assert.equal(ownerViewBookings.data.bookings[0].user.email, "jane@example.com");
    assert.equal(ownerViewBookings.data.bookings[0].tickets, 2);

    // Updating ticketPrice later preserves totalPrice at time of booking
    const priceChange = await request("PUT", `/api/events/${liveId}`, {
      token: adminToken,
      body: { ticketPrice: 150 },
    });
    assert.equal(priceChange.status, 200);

    const myBookings = await request("GET", "/api/bookings/me", {
      token: customerToken,
    });
    assert.equal(myBookings.status, 200);
    assert.equal(myBookings.data.bookings.length, 2);
    const liveBooking = myBookings.data.bookings.find((b) => b.eventId === liveId);
    assert.ok(liveBooking);
    assert.equal(liveBooking.totalPrice, 240);

    const bookingId = validBook.data.booking.id;

    const cancelByOther = await request(
      "POST",
      `/api/bookings/${bookingId}/cancel`,
      { token: otherCustomerToken }
    );
    assert.equal(cancelByOther.status, 403);

    const cancelByOwner = await request(
      "POST",
      `/api/bookings/${bookingId}/cancel`,
      { token: customerToken }
    );
    assert.equal(cancelByOwner.status, 200);
    assert.equal(cancelByOwner.data.booking.status, "cancelled");
    assert.equal(cancelByOwner.data.event.seatsAvailable, 5);

    const cancelTwice = await request(
      "POST",
      `/api/bookings/${bookingId}/cancel`,
      { token: customerToken }
    );
    assert.equal(cancelTwice.status, 400);

    // Cannot cancel a booking once the event has already started
    const secondBook = await request("POST", `/api/events/${liveId}/book`, {
      token: customerToken,
      body: { tickets: 1 },
    });
    assert.equal(secondBook.status, 201);

    const moveToPast = await request("PUT", `/api/events/${liveId}`, {
      token: adminToken,
      body: { dateTime: pastDate },
    });
    assert.equal(moveToPast.status, 200);

    const cancelStarted = await request(
      "POST",
      `/api/bookings/${secondBook.data.booking.id}/cancel`,
      { token: customerToken }
    );
    assert.equal(cancelStarted.status, 400);
  });

  it("isolates same-name organizers, expands totalSeats on update, and rejects non-object JSON bodies", async () => {
    const futureDate = new Date(Date.now() + 96 * 60 * 60 * 1000).toISOString();

    const sameNameOrg = await request("POST", "/api/auth/register", {
      body: {
        name: "Sam Organizer",
        email: "sam.impersonator@example.com",
        password: "orgpassword",
        role: "organizer",
      },
    });
    assert.equal(sameNameOrg.status, 201);
    const sameNameToken = sameNameOrg.data.token;

    const created = await request("POST", "/api/events", {
      token: organizerToken,
      body: {
        eventCode: "ISO-101",
        name: "Original Organizer Event",
        venue: "Studio 1",
        category: "conference",
        dateTime: futureDate,
        ticketPrice: 30,
        seatsAvailable: 20,
        totalSeats: 50,
      },
    });
    assert.equal(created.status, 201);
    const evtId = created.data.event.id;

    // Increasing seatsAvailable past existing totalSeats without explicitly sending totalSeats must succeed
    const expanded = await request("PUT", `/api/events/${evtId}`, {
      token: organizerToken,
      body: { seatsAvailable: 80 },
    });
    assert.equal(expanded.status, 200);
    assert.equal(expanded.data.event.seatsAvailable, 80);
    assert.equal(expanded.data.event.totalSeats, 80);

    // Same display name must not grant ownership or access to another organizer's events
    const sameNameMine = await request(
      "GET",
      `/api/events?mine=true&includePast=true&organizerName=${encodeURIComponent("Sam Organizer")}`,
      { token: sameNameToken }
    );
    assert.equal(sameNameMine.status, 200);
    assert.ok(!sameNameMine.data.events.some((e) => e.id === evtId));

    const sameNameEdit = await request("PUT", `/api/events/${evtId}`, {
      token: sameNameToken,
      body: { name: "Hijacked" },
    });
    assert.equal(sameNameEdit.status, 403);

    const sameNameBookings = await request(
      "GET",
      `/api/events/${evtId}/bookings`,
      { token: sameNameToken }
    );
    assert.equal(sameNameBookings.status, 403);

    // Non-object JSON payloads must fail with 400 instead of 500
    const nullLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "null",
    });
    assert.equal(nullLogin.status, 400);

    const arrayBook = await fetch(`${baseUrl}/api/events/${evtId}/book`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${customerToken}`,
      },
      body: "[]",
    });
    assert.equal(arrayBook.status, 400);
  });

  it("enforces security headers, strict CORS, organizer privacy, rate limits, and production JWT checks", async () => {
    // Security headers and organizer email omission
    const eventsRes = await fetch(`${baseUrl}/api/events`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(eventsRes.status, 200);
    assert.equal(eventsRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(eventsRes.headers.get("x-frame-options"), "DENY");
    assert.equal(eventsRes.headers.get("cache-control"), "no-store");
    assert.equal(eventsRes.headers.get("access-control-allow-origin"), null);

    const eventsJson = await eventsRes.json();
    for (const evt of eventsJson.events) {
      assert.equal(evt.organizer?.email, undefined);
    }

    // Disallowed CORS preflight must be rejected
    const badCors = await fetch(`${baseUrl}/api/events`, {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example.com" },
    });
    assert.equal(badCors.status, 403);

    // Allowed CORS origin must be echoed back
    const goodCors = await fetch(`${baseUrl}/api/events`, {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:5173" },
    });
    assert.equal(goodCors.status, 204);
    assert.equal(
      goodCors.headers.get("access-control-allow-origin"),
      "http://localhost:5173"
    );

    // Reject weak registration passwords (< 8 chars)
    const shortPass = await request("POST", "/api/auth/register", {
      body: {
        name: "Short Pass",
        email: "short@example.com",
        password: "short",
      },
    });
    assert.equal(shortPass.status, 400);

    // Rate limiter blocks brute-force auth bursts with 429
    const { server: rlServer } = createApp({
      jwtSecret: "rate-limit-test-secret",
      authRateLimit: { windowMs: 60_000, maxRequests: 2 },
    });
    await new Promise((resolve) => rlServer.listen(0, "127.0.0.1", resolve));
    const rlBase = `http://127.0.0.1:${rlServer.address().port}`;
    try {
      const a1 = await fetch(`${rlBase}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: "nobody@example.com", password: "wrong" }),
      });
      const a2 = await fetch(`${rlBase}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: "nobody@example.com", password: "wrong" }),
      });
      const a3 = await fetch(`${rlBase}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: "nobody@example.com", password: "wrong" }),
      });
      assert.equal(a1.status, 401);
      assert.equal(a2.status, 401);
      assert.equal(a3.status, 429);
      assert.ok(a3.headers.get("retry-after"));
    } finally {
      await new Promise((resolve) => rlServer.close(resolve));
    }

    // Production mode must refuse missing/weak JWT_SECRET and missing MONGODB_URI
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    const prevMongoUri = process.env.MONGODB_URI;
    try {
      process.env.NODE_ENV = "production";
      delete process.env.JWT_SECRET;
      delete process.env.MONGODB_URI;
      assert.throws(() => resolveJwtSecret(), /JWT_SECRET/);
      assert.throws(() => resolveMongoUri(), /MONGODB_URI/);
      assert.equal(
        resolveMongoUri("mongodb+srv://user:pass@cluster.mongodb.net/eventhub"),
        "mongodb+srv://user:pass@cluster.mongodb.net/eventhub"
      );
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevSecret;
      if (prevMongoUri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = prevMongoUri;
    }
  });
});

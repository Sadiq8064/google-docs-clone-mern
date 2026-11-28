/* ============================================================================
   FILE 2 of 2  -  server.js

   This file is the API. It does NOT talk to MongoDB itself. It only:

       1. listens for a web address being opened
       2. reads the values out of the address
       3. calls the matching function from database.js
       4. sends the answer back as JSON

   IMPORTANT (teaching note):
   Every endpoint below is a GET request and all the data is sent through
   the address as query parameters (?email=...&title=...). Normally you would
   use POST / PUT / DELETE for this, but we keep everything as GET so that you
   can test each API by simply pasting the address into your browser.

   THE ENDPOINTS
   -------------
   GET /api/auth?email=&password=&mode=        login, or create an account
   GET /api/notes?email=                       all notes of one person
   GET /api/note/create?email=&title=&content=
   GET /api/note/open?email=&noteId=
   GET /api/note/update?email=&noteId=&title=&content=
   GET /api/note/delete?email=&noteId=
============================================================================ */

const express = require("express");
const db = require("./database");

const app = express();

// The door number this server listens on -> http://localhost:4000
const PORT = 4000;

/* ----------------------------------------------------------------------------
   RATE LIMIT SETTINGS
   Change these numbers to make the app stricter or more relaxed.
---------------------------------------------------------------------------- */
const GENERAL_MAX = 100; // at most 100 requests...
const GENERAL_WINDOW = 60; // ...every 60 seconds, from one device

const AUTH_MAX = 10; // at most 10 login attempts...
const AUTH_WINDOW = 60; // ...every 60 seconds, for one email id

/* ----------------------------------------------------------------------------
   CORS
   Our frontend runs on http://localhost:5173 and this server runs on
   http://localhost:4000. Those are two different addresses, so the browser
   blocks the calls unless we add these headers saying "this is allowed".
---------------------------------------------------------------------------- */
app.use(function (request, response, next) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");

  // The browser sends an "OPTIONS" request first to check. Just say yes.
  if (request.method === "OPTIONS") {
    return response.sendStatus(200);
  }

  next(); // carry on to the matching endpoint below
});

/* ----------------------------------------------------------------------------
   A tiny helper so every endpoint replies in the same way.
   Our database functions return { ok: false, status: 404, error: "..." }
   when something is wrong, so we use that status number.
---------------------------------------------------------------------------- */
function sendResult(response, result) {
  if (result.ok === true) {
    return response.status(200).json(result);
  }

  const statusCode = result.status || 400;

  // The status is only for us, the browser does not need to see it.
  return response.status(statusCode).json({ ok: false, error: result.error });
}

/* ============================================================================
   HOME PAGE
   Open http://localhost:4000 in your browser to check the server is alive.
============================================================================ */
app.get("/", async function (request, response) {
  response.json({
    ok: true,
    name: "Google Docs clone API",
    endpoints: [
      "/api/auth?email=&password=&mode=login|signup",
      "/api/notes?email=",
      "/api/note/create?email=&title=&content=",
      "/api/note/open?email=&noteId=",
      "/api/note/update?email=&noteId=&title=&content=",
      "/api/note/delete?email=&noteId=",
    ],
  });
});

/* ============================================================================
   1) LOGIN OR SIGN UP
      /api/auth?email=...&password=...&mode=login
      /api/auth?email=...&password=...&mode=signup
============================================================================ */
app.get("/api/auth", async function (request, response) {
  // request.query holds everything after the "?" in the address.
  const email = (request.query.email || "").trim().toLowerCase();
  const password = request.query.password || "";
  const mode = request.query.mode || "login";

  // ---- check the values make sense ----
  if (email === "" || password === "") {
    return sendResult(response, {
      ok: false,
      status: 400,
      error: "Email and password are required",
    });
  }

  if (email.includes("@") === false || email.includes(".") === false) {
    return sendResult(response, {
      ok: false,
      status: 400,
      error: "Please enter a valid email id",
    });
  }

  if (password.length < 4) {
    return sendResult(response, {
      ok: false,
      status: 400,
      error: "Password must be at least 4 characters",
    });
  }

  // ---- rate limit: 100 requests a minute from this device ----
  const deviceAllowed = await db.isAllowed("api:" + request.ip, GENERAL_MAX, GENERAL_WINDOW);

  if (deviceAllowed === false) {
    return sendResult(response, {
      ok: false,
      status: 429,
      error: "Too many requests. Please wait a minute and try again.",
    });
  }

  // ---- rate limit: only 10 login tries a minute for THIS email,
  //      so nobody can sit and guess somebody else's password ----
  const emailAllowed = await db.isAllowed("auth:" + email, AUTH_MAX, AUTH_WINDOW);

  if (emailAllowed === false) {
    return sendResult(response, {
      ok: false,
      status: 429,
      error: "Too many login attempts for this email. Please wait a minute and try again.",
    });
  }

  // ---- now do the real work ----
  if (mode === "signup") {
    const result = await db.createAccount(email, password);
    return sendResult(response, result);
  }

  const result = await db.loginToAccount(email, password);
  return sendResult(response, result);
});

/* ============================================================================
   2) ALL NOTES OF ONE PERSON
      /api/notes?email=...
============================================================================ */
app.get("/api/notes", async function (request, response) {
  const email = (request.query.email || "").trim().toLowerCase();

  if (email === "") {
    return sendResult(response, { ok: false, status: 400, error: "email is required" });
  }

  const allowed = await db.isAllowed("api:" + request.ip, GENERAL_MAX, GENERAL_WINDOW);

  if (allowed === false) {
    return sendResult(response, {
      ok: false,
      status: 429,
      error: "Too many requests. Please wait a minute and try again.",
    });
  }

  const result = await db.getAllNotes(email);
  return sendResult(response, result);
});

/* ============================================================================
   3) CREATE A NOTE
      /api/note/create?email=...&title=...&content=...
============================================================================ */
app.get("/api/note/create", async function (request, response) {
  const email = (request.query.email || "").trim().toLowerCase();
  const title = (request.query.title || "").trim();
  const content = request.query.content || "";

  if (email === "") {
    return sendResult(response, { ok: false, status: 400, error: "email is required" });
  }

  if (title === "") {
    return sendResult(response, { ok: false, status: 400, error: "Title is required" });
  }

  const allowed = await db.isAllowed("api:" + request.ip, GENERAL_MAX, GENERAL_WINDOW);

  if (allowed === false) {
    return sendResult(response, {
      ok: false,
      status: 429,
      error: "Too many requests. Please wait a minute and try again.",
    });
  }

  const result = await db.createNote(email, title, content);
  return sendResult(response, result);
});

/* ============================================================================
   4) READ ONE NOTE
      /api/note/open?email=...&noteId=...
============================================================================ */
app.get("/api/note/open", async function (request, response) {
  const email = (request.query.email || "").trim().toLowerCase();
  const noteId = request.query.noteId || "";

  if (email === "" || noteId === "") {
    return sendResult(response, {
      ok: false,
      status: 400,
      error: "email and noteId are required",
    });
  }

  const allowed = await db.isAllowed("api:" + request.ip, GENERAL_MAX, GENERAL_WINDOW);

  if (allowed === false) {
    return sendResult(response, {
      ok: false,
      status: 429,
      error: "Too many requests. Please wait a minute and try again.",
    });
  }

  const result = await db.getOneNote(email, noteId);
  return sendResult(response, result);
});

/* ============================================================================
   5) UPDATE A NOTE
      /api/note/update?email=...&noteId=...&title=...&content=...
============================================================================ */
app.get("/api/note/update", async function (request, response) {
  const email = (request.query.email || "").trim().toLowerCase();
  const noteId = request.query.noteId || "";
  const title = (request.query.title || "").trim();
  const content = request.query.content || "";

  if (email === "" || noteId === "") {
    return sendResult(response, {
      ok: false,
      status: 400,
      error: "email and noteId are required",
    });
  }

  if (title === "") {
    return sendResult(response, { ok: false, status: 400, error: "Title is required" });
  }

  const allowed = await db.isAllowed("api:" + request.ip, GENERAL_MAX, GENERAL_WINDOW);

  if (allowed === false) {
    return sendResult(response, {
      ok: false,
      status: 429,
      error: "Too many requests. Please wait a minute and try again.",
    });
  }

  const result = await db.updateNote(email, noteId, title, content);
  return sendResult(response, result);
});

/* ============================================================================
   6) DELETE A NOTE
      /api/note/delete?email=...&noteId=...
============================================================================ */
app.get("/api/note/delete", async function (request, response) {
  const email = (request.query.email || "").trim().toLowerCase();
  const noteId = request.query.noteId || "";

  if (email === "" || noteId === "") {
    return sendResult(response, {
      ok: false,
      status: 400,
      error: "email and noteId are required",
    });
  }

  const allowed = await db.isAllowed("api:" + request.ip, GENERAL_MAX, GENERAL_WINDOW);

  if (allowed === false) {
    return sendResult(response, {
      ok: false,
      status: 429,
      error: "Too many requests. Please wait a minute and try again.",
    });
  }

  const result = await db.deleteNote(email, noteId);
  return sendResult(response, result);
});

/* ============================================================================
   ANY OTHER ADDRESS
============================================================================ */
app.use(function (request, response) {
  response.status(404).json({ ok: false, error: "Route not found: " + request.path });
});

/* ============================================================================
   START THE SERVER
   First connect to MongoDB, and only then start listening. There is no point
   answering requests if the database is not ready.
============================================================================ */
async function startServer() {
  try {
    await db.connectToDatabase();

    app.listen(PORT, function () {
      console.log("Server is running on http://localhost:" + PORT);
    });
  } catch (error) {
    console.log("");
    console.log("Could not connect to MongoDB.");
    console.log("Is MongoDB running on your computer?");
    console.log("Error was: " + error.message);
    console.log("");
  }
}

startServer();

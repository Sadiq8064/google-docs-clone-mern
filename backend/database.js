/* ============================================================================
   FILE 1 of 2  -  database.js

   This file talks to MongoDB. Nothing else.

   Every function here does ONE job, for example "create an account" or
   "get all notes". Each one returns a plain object that looks like:

        { ok: true,  ...some data }        when it worked
        { ok: false, error: "...", status: 404 }   when it did not

   The second file (server.js) just takes these objects and sends them to
   the browser, so it stays very short.

   THREE COLLECTIONS ARE USED
   --------------------------
   A "collection" in MongoDB is like a table in SQL. MongoDB creates a
   collection automatically the first time you insert something into it,
   so there is nothing to set up by hand.

   1. users        -> one document for each person who signs up
   2. notes        -> one document for each note
   3. rate_limits  -> one document for each "who", used to count requests
============================================================================ */

const { MongoClient } = require("mongodb");
const crypto = require("crypto");

/* ============================================================================
   *** THIS IS THE ONLY LINE YOU MAY NEED TO CHANGE ***

   If MongoDB is running on your own computer (the normal case), leave it.
   If you are using MongoDB Atlas, paste your connection string here instead.
============================================================================ */
const MONGODB_URI = "mongodb://localhost:27017";

// The name of our database. MongoDB makes it for us the first time we write.
const DATABASE_NAME = "googledocs";

// These get filled in by connectToDatabase() below.
let client = null;
let database = null;

/* ----------------------------------------------------------------------------
   CONNECT TO MONGODB
   server.js calls this once, when the server starts.
---------------------------------------------------------------------------- */
async function connectToDatabase() {
  client = new MongoClient(MONGODB_URI);

  // Open the connection. If MongoDB is not running, this line throws an error.
  await client.connect();

  // Pick our database. If it does not exist yet, MongoDB creates it the
  // first time we insert a document.
  database = client.db(DATABASE_NAME);

  console.log("Connected to MongoDB at " + MONGODB_URI);
  console.log("Using database: " + DATABASE_NAME);
}

/* ----------------------------------------------------------------------------
   SMALL HELPERS
---------------------------------------------------------------------------- */

// The date and time right now, as text like "2026-11-28T09:15:30.000Z"
function rightNow() {
  return new Date().toISOString();
}

// Makes a random unique id for a note, for example "n_8f2k1a9x3b4c5d6e"
function makeNoteId() {
  const randomLetters = crypto.randomBytes(8).toString("hex");
  return "n_" + randomLetters;
}

// We never store the real password. We store a SHA-256 "hash" of it.
// A hash is a one way scramble: the same password always gives the same
// scramble, but you cannot turn the scramble back into the password.
function hashPassword(password) {
  return crypto.createHash("sha256").update(password).digest("hex");
}

/* ============================================================================
   RATE LIMITING

   We simply COUNT the requests. One document in the rate_limits collection
   looks like this:

       {
         rl_key: "auth:sadiq@gmail.com",   <- who we are counting
         hits: 4,                          <- how many requests so far
         window_start: 1764300000000       <- when this 60 second window began
       }

   When the 60 seconds are over we throw the old count away and start again.
============================================================================ */
async function isAllowed(key, maxRequests, windowSeconds) {
  const rateLimits = database.collection("rate_limits");

  const nowInMilliseconds = Date.now();
  const windowInMilliseconds = windowSeconds * 1000;

  // findOne() looks for ONE document whose rl_key matches.
  // It gives back null if there is no such document.
  const counter = await rateLimits.findOne({ rl_key: key });

  // Case 1: no counter yet, OR the old 60 second window has finished.
  // Either way we start a brand new window with a count of 1.
  if (counter === null || nowInMilliseconds - counter.window_start >= windowInMilliseconds) {
    // updateOne with upsert:true means "change it if it is there,
    // otherwise create it".
    await rateLimits.updateOne(
      { rl_key: key },
      { $set: { hits: 1, window_start: nowInMilliseconds } },
      { upsert: true }
    );
    return true; // allowed
  }

  // Case 2: the window is still running and they already used all their turns.
  if (counter.hits >= maxRequests) {
    return false; // blocked
  }

  // Case 3: still inside the limit, so add 1 to the counter and let them in.
  // $inc means "increase this number by".
  await rateLimits.updateOne({ rl_key: key }, { $inc: { hits: 1 } });
  return true; // allowed
}

/* ============================================================================
   1) CREATE AN ACCOUNT
   Used when the person pressed the "Create account" button.
============================================================================ */
async function createAccount(email, password) {
  const users = database.collection("users");

  // Is this email already taken? findOne gives null when nothing matches.
  const existingUser = await users.findOne({ email: email });

  if (existingUser !== null) {
    return {
      ok: false,
      status: 409,
      error: "An account with this email already exists. Please log in instead.",
    };
  }

  // insertOne() adds ONE new document to the users collection.
  // This is also the moment MongoDB creates the "users" collection,
  // if this is the very first account.
  await users.insertOne({
    email: email, // we use the email itself as the id, there is no separate user id
    password: hashPassword(password), // the scrambled password
    note_ids: [], // the list of notes this person made, empty for now
    created_at: rightNow(),
  });

  return {
    ok: true,
    mode: "signup",
    email: email,
    message: "Account created successfully",
    notes: [], // a new account has no notes yet
  };
}

/* ============================================================================
   2) LOG IN TO AN ACCOUNT
   Used when the person pressed the "Login" button.
   We also send back all their notes, so the dashboard can show them
   immediately without asking the server a second time.
============================================================================ */
async function loginToAccount(email, password) {
  const users = database.collection("users");

  const existingUser = await users.findOne({ email: email });

  if (existingUser === null) {
    return {
      ok: false,
      status: 404,
      error: "No account found with this email. Please create an account first.",
    };
  }

  // Scramble what they just typed and compare it with the stored scramble.
  if (existingUser.password !== hashPassword(password)) {
    return { ok: false, status: 401, error: "Wrong password. Please try again." };
  }

  // Password was right. Go and fetch their notes.
  const theirNotes = await getAllNotes(email);

  return {
    ok: true,
    mode: "login",
    email: email,
    message: "Login successful",
    notes: theirNotes.notes,
  };
}

/* ============================================================================
   3) GET ALL NOTES OF ONE PERSON
   Newest edited note comes first.
============================================================================ */
async function getAllNotes(email) {
  const notes = database.collection("notes");

  // find()  -> every note whose email matches
  // sort()  -> -1 means "biggest first", so the newest date is at the top
  // toArray() -> turn the result into a normal JavaScript array
  const foundNotes = await notes
    .find({ email: email })
    .sort({ updated_at: -1 })
    .toArray();

  // MongoDB adds its own "_id" field to every document. The frontend does not
  // need it, so we copy only the fields we care about into a clean list.
  const cleanNotes = [];

  for (let i = 0; i < foundNotes.length; i = i + 1) {
    const oneNote = foundNotes[i];

    cleanNotes.push({
      note_id: oneNote.note_id,
      title: oneNote.title,
      content: oneNote.content,
      email: oneNote.email,
      created_at: oneNote.created_at,
      updated_at: oneNote.updated_at,
    });
  }

  return { ok: true, count: cleanNotes.length, notes: cleanNotes };
}

/* ============================================================================
   4) CREATE A NOTE
   The title is required. The content may be empty.
============================================================================ */
async function createNote(email, title, content) {
  const users = database.collection("users");
  const notes = database.collection("notes");

  // Make sure this person really exists before making a note for them.
  const existingUser = await users.findOne({ email: email });

  if (existingUser === null) {
    return { ok: false, status: 404, error: "User not found" };
  }

  const noteId = makeNoteId();
  const timestamp = rightNow();

  // Add the note. created_at and updated_at start out exactly the same.
  await notes.insertOne({
    note_id: noteId,
    title: title,
    content: content,
    email: email,
    created_at: timestamp,
    updated_at: timestamp,
  });

  // Also remember this note's id inside the user's own document.
  // $push adds one item to the end of an array.
  await users.updateOne({ email: email }, { $push: { note_ids: noteId } });

  return {
    ok: true,
    message: "Note created",
    note: {
      note_id: noteId,
      title: title,
      content: content,
      email: email,
      created_at: timestamp,
      updated_at: timestamp,
    },
  };
}

/* ============================================================================
   5) READ ONE NOTE
   This only reads. Opening a note is not a change, so the dates stay as
   they are and the dashboard keeps its order.
============================================================================ */
async function getOneNote(email, noteId) {
  const notes = database.collection("notes");

  // Both conditions must match, so somebody cannot read another person's note.
  const foundNote = await notes.findOne({ note_id: noteId, email: email });

  if (foundNote === null) {
    return { ok: false, status: 404, error: "Note not found" };
  }

  return {
    ok: true,
    note: {
      note_id: foundNote.note_id,
      title: foundNote.title,
      content: foundNote.content,
      email: foundNote.email,
      created_at: foundNote.created_at,
      updated_at: foundNote.updated_at,
    },
  };
}

/* ============================================================================
   6) UPDATE A NOTE
   created_at never changes. Only updated_at moves.
============================================================================ */
async function updateNote(email, noteId, title, content) {
  const notes = database.collection("notes");

  const foundNote = await notes.findOne({ note_id: noteId, email: email });

  if (foundNote === null) {
    return { ok: false, status: 404, error: "Note not found" };
  }

  const timestamp = rightNow();

  // $set changes only the fields we list. Everything else is left alone,
  // which is why created_at survives.
  await notes.updateOne(
    { note_id: noteId, email: email },
    { $set: { title: title, content: content, updated_at: timestamp } }
  );

  return {
    ok: true,
    message: "Note updated",
    note: {
      note_id: noteId,
      title: title,
      content: content,
      email: email,
      created_at: foundNote.created_at, // the ORIGINAL creation time
      updated_at: timestamp,
    },
  };
}

/* ============================================================================
   7) DELETE A NOTE
============================================================================ */
async function deleteNote(email, noteId) {
  const users = database.collection("users");
  const notes = database.collection("notes");

  // deleteOne() removes ONE document.
  // The result tells us how many were actually deleted.
  const result = await notes.deleteOne({ note_id: noteId, email: email });

  if (result.deletedCount === 0) {
    return { ok: false, status: 404, error: "Note not found" };
  }

  // Now take that id out of the user's note_ids list as well.
  const existingUser = await users.findOne({ email: email });

  if (existingUser !== null) {
    // Build a new list that has everything EXCEPT the deleted id.
    const remainingIds = [];

    for (let i = 0; i < existingUser.note_ids.length; i = i + 1) {
      if (existingUser.note_ids[i] !== noteId) {
        remainingIds.push(existingUser.note_ids[i]);
      }
    }

    await users.updateOne({ email: email }, { $set: { note_ids: remainingIds } });
  }

  return { ok: true, message: "Note deleted", noteId: noteId };
}

/* ----------------------------------------------------------------------------
   Hand all of these functions over to server.js
---------------------------------------------------------------------------- */
module.exports = {
  connectToDatabase: connectToDatabase,
  isAllowed: isAllowed,
  createAccount: createAccount,
  loginToAccount: loginToAccount,
  getAllNotes: getAllNotes,
  createNote: createNote,
  getOneNote: getOneNote,
  updateNote: updateNote,
  deleteNote: deleteNote,
};

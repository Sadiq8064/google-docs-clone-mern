# 📄 Google Docs Clone — MERN (Node + Express + MongoDB + React)

A notes app that looks like Google Docs. You sign up, write notes on an A4 sheet
of paper, and everything is saved into a real **MongoDB** database.

> This is a **learning project**. It is written to be *read*, not to be clever.
> No reusable components, no routing library, no design patterns. Just plain
> code with a lot of comments.

**Everything runs on your own computer.** Nothing is deployed anywhere.

---

## 📑 Table of contents

- [What it looks like](#-what-it-looks-like)
- [How the three parts fit together](#-how-the-three-parts-fit-together)
- [Project structure](#-project-structure)
- [The API](#-the-api)
- [The database](#-the-database)
- [Every MongoDB query explained](#-every-mongodb-query-explained)
- [The frontend: React + Vite](#-the-frontend-react--vite)
- [⚙️ How to run it — Windows](#️-how-to-run-it--windows)
- [⚙️ How to run it — macOS](#️-how-to-run-it--macos)
- [Where to put your MongoDB URI](#-where-to-put-your-mongodb-uri)
- [Common problems](#-common-problems)

---

## 🖼 What it looks like

**Login and sign up** — one screen, two modes.

| Login | Create account |
|---|---|
| ![Login](screenshots/1-login.png) | ![Sign up](screenshots/2-signup.png) |

**The dashboard** — your notes as cards. On a laptop they sit in rows; on a phone
they become two columns.

| Laptop | Phone |
|---|---|
| ![Dashboard](screenshots/4-dashboard-desktop.png) | ![Mobile dashboard](screenshots/9-dashboard-mobile.png) |

**No notes yet** — what a brand new account sees.

![Empty](screenshots/3-empty-dashboard.png)

**The three dots menu** on each card — Edit or Delete.

![Card menu](screenshots/5-card-menu.png)

**Reading a note** — nothing can be changed until you press the pencil ✏️

| Laptop | Phone |
|---|---|
| ![Reading](screenshots/6-reading.png) | ![Reading on a phone](screenshots/10-mobile-reading.png) |

**Writing a note** — a real A4 sheet in the middle of the screen. Write past the
bottom and a second sheet appears.

![Editing](screenshots/7-editing.png)

**Your account** — tap the circle in the corner.

![Profile](screenshots/8-profile.png)

---

## 🧩 How the three parts fit together

There are **three** separate programs running at the same time. This is the most
important idea in the whole project.

```
   YOU (the browser)
         │
         │   http://localhost:5173
         ▼
┌─────────────────────┐
│  1. FRONTEND        │   React + Vite
│     the screens     │   What you see and click
└─────────────────────┘
         │
         │   fetch("http://localhost:4000/api/notes?email=...")
         ▼
┌─────────────────────┐
│  2. BACKEND         │   Node + Express
│     the API         │   Rules, checks, rate limiting
└─────────────────────┘
         │
         │   db.collection("notes").find(...)
         ▼
┌─────────────────────┐
│  3. DATABASE        │   MongoDB
│     the storage     │   Where the notes actually live
└─────────────────────┘
```

**Who does what**

- 🖥 **Frontend (port 5173)** — draws the buttons and the pages. It knows
  *nothing* about MongoDB. When it needs data, it asks the backend.
- ⚙️ **Backend (port 4000)** — the only program allowed to touch the database.
  It checks the email, checks the password, and stops people spamming.
- 🗄 **Database (port 27017)** — just stores documents. It has no rules of its
  own; the backend decides everything.

**A real example — pressing "Save" on a new note**

1. 🖥 You press **Save** in the browser.
2. 🖥 `api.ts` calls `http://localhost:4000/api/note/create?email=...&title=...&content=...`
3. ⚙️ `server.js` reads those values out of the address.
4. ⚙️ It checks the title is not empty, and that you are not spamming.
5. ⚙️ It calls `createNote()` inside `database.js`.
6. 🗄 `database.js` runs `notes.insertOne({...})` — the note is now in MongoDB.
7. ⚙️ The answer `{ ok: true, note: {...} }` travels back up.
8. 🖥 The dashboard adds the new card. Done.

---

## 📁 Project structure

### Backend — only **2 files** of code

```
backend/
├── database.js     ← File 1: every MongoDB operation
├── server.js       ← File 2: the API that wraps those operations
└── package.json
```

| File | What is inside | Why it is separate |
|---|---|---|
| **`database.js`** | `connectToDatabase`, `createAccount`, `loginToAccount`, `getAllNotes`, `createNote`, `getOneNote`, `updateNote`, `deleteNote`, `isAllowed` | This is the **only** file that knows MongoDB exists |
| **`server.js`** | The 6 API endpoints, the checks, CORS, rate limit settings | This is the **only** file that knows the web exists |

Every function in `database.js` gives back the same shape:

```
{ ok: true,  ...the data }                       ← it worked
{ ok: false, error: "...", status: 404 }         ← it did not
```

…so `server.js` barely has to think. It just forwards the answer.

### Frontend — only **4 files** of code

```
frontend/
├── index.html
└── src/
    ├── main.tsx          ← chooses which screen to show + holds the notes
    ├── LoginSignup.tsx   ← SCREEN 1
    ├── NotesList.tsx     ← SCREEN 2 (dashboard)
    ├── NoteEditor.tsx    ← SCREEN 3 (read / write)
    ├── api.ts            ← every call to the backend lives here
    └── index.css         ← all the styling
```

| File | Job |
|---|---|
| **`main.tsx`** | Keeps the one list of notes everybody shares, and decides which screen is on screen |
| **`LoginSignup.tsx`** | Email + password, and the Login ⇄ Create account switch |
| **`NotesList.tsx`** | The cards, the ⋮ menu, the + button, the profile box |
| **`NoteEditor.tsx`** | The A4 sheets, the title, Save, Delete |
| **`api.ts`** | The 6 functions that call the backend. **Nothing else uses `fetch`.** |

---

## 🔌 The API

> ⚠️ **Every endpoint is a `GET`** and every value is passed in the address bar.
>
> In a real app you would use `POST` to create and `DELETE` to delete. We use
> `GET` for everything so you can **test any API by pasting it into your browser**.

Base address: `http://localhost:4000`

### 1️⃣ Login or sign up

```
GET /api/auth?email=...&password=...&mode=login
GET /api/auth?email=...&password=...&mode=signup
```

- `mode=signup` → makes a new account. Fails if the email is already taken.
- `mode=login` → signs in. Fails if there is no such account, or the password is wrong.
- On success it **also sends back all your notes**, so the dashboard appears instantly.

### 2️⃣ Get all notes

```
GET /api/notes?email=...
```
Most recently edited note comes first.

### 3️⃣ Create a note

```
GET /api/note/create?email=...&title=...&content=...
```
Title is required. Content may be empty.

### 4️⃣ Read one note

```
GET /api/note/open?email=...&noteId=...
```
Only reads. Opening a note does **not** change its dates.

### 5️⃣ Update a note

```
GET /api/note/update?email=...&noteId=...&title=...&content=...
```
`created_at` never changes. Only `updated_at` moves.

### 6️⃣ Delete a note

```
GET /api/note/delete?email=...&noteId=...
```

### 📬 What every reply looks like

```json
{ "ok": true,  "notes": [ ... ] }
{ "ok": false, "error": "Wrong password. Please try again." }
```

### 🚦 Rate limiting

So nobody can spam the server or guess a password:

- **100 requests per minute** from one device
- **10 login attempts per minute** for one email

Go over the limit and you get HTTP **429 — Too Many Requests**.

---

## 🗄 The database

Database name: **`googledocs`** · three collections.

> 💡 A **collection** in MongoDB is like a table in SQL.
> A **document** is like a row. You do **not** create them by hand —
> MongoDB makes a collection the first time you insert something into it.

### 👤 Collection: `users`

The **email address is the id**. There is no separate user id.

| Field | Example | Meaning |
|---|---|---|
| `email` | `"sadiq@gmail.com"` | Who this is. Unique. |
| `password` | `"9f86d081884c7d..."` | SHA-256 **hash**, never the real password |
| `note_ids` | `["n_8f2k1a9x", "n_3b7c2d1e"]` | Ids of the notes this person made |
| `created_at` | `"2026-11-28T09:15:30.000Z"` | When they signed up |

### 📝 Collection: `notes`

| Field | Example | Meaning |
|---|---|---|
| `note_id` | `"n_8f2k1a9x3b4c5d6e"` | Random unique id |
| `title` | `"Grocery list"` | The name |
| `content` | `"Milk\nBread"` | The writing. May be empty. |
| `email` | `"sadiq@gmail.com"` | Who it belongs to |
| `created_at` | `"2026-11-28T09:15:30.000Z"` | Set once, **never changes** |
| `updated_at` | `"2026-11-28T11:02:11.000Z"` | Changes on every edit |

### 🚦 Collection: `rate_limits`

| Field | Example | Meaning |
|---|---|---|
| `rl_key` | `"auth:sadiq@gmail.com"` | Who we are counting |
| `hits` | `4` | How many requests in this window |
| `window_start` | `1764300000000` | When the 60 second window began |

---

## 🔍 Every MongoDB query explained

This is the part worth reading slowly. Every single database line in the project
is listed here.

### 🅰️ Getting started

#### Connecting

```js
const client = new MongoClient("mongodb://localhost:27017");
await client.connect();
const database = client.db("googledocs");
```

- `MongoClient` is the "phone" that calls MongoDB.
- `.connect()` dials the number. If MongoDB is not running, this throws.
- `.db("googledocs")` picks the database.
- ✅ **You do not have to create the database first.** MongoDB makes it the
  moment you insert your first document.

#### Picking a collection

```js
const users = database.collection("users");
```

- Same idea — the collection is created on the first insert.

---

### 🅱️ Reading

#### `findOne` — get **one** document, or `null`

```js
const existingUser = await users.findOne({ email: "sadiq@gmail.com" });
```

- The `{ }` part is the **filter**: "find a document where email is exactly this".
- Returns the whole document, **or `null`** if nothing matches.
- 👉 Used to check if an email is taken, and to check a password.

```js
const foundNote = await notes.findOne({ note_id: noteId, email: email });
```

- **Two** conditions, both must match.
- 👉 This is how we stop you opening someone else's note — the `email` must be yours too.

#### `find` + `sort` + `toArray` — get **many** documents

```js
const foundNotes = await notes
  .find({ email: email })
  .sort({ updated_at: -1 })
  .toArray();
```

| Piece | What it does |
|---|---|
| `.find({ email })` | Every note belonging to this person |
| `.sort({ updated_at: -1 })` | `-1` = **biggest first**, so newest date on top (`1` would be oldest first) |
| `.toArray()` | Turns the result into a normal JavaScript array you can loop over |

- 👉 This is the dashboard order.

---

### 🅲 Writing

#### `insertOne` — add a new document

```js
await users.insertOne({
  email: email,
  password: hashPassword(password),
  note_ids: [],
  created_at: rightNow(),
});
```

- Adds exactly one document.
- 👉 This is the line that **creates the `users` collection** the very first time.

```js
await notes.insertOne({
  note_id: noteId,
  title: title,
  content: content,
  email: email,
  created_at: timestamp,
  updated_at: timestamp,   // the same as created_at at the start
});
```

- 👉 Creates the `notes` collection the first time a note is made.

#### `updateOne` + `$set` — change some fields

```js
await notes.updateOne(
  { note_id: noteId, email: email },                 // which document
  { $set: { title, content, updated_at: timestamp } } // what to change
);
```

- `$set` changes **only** the fields you list.
- Everything else is left alone — ✅ **this is why `created_at` survives an edit**.

#### `updateOne` + `$push` — add to a list

```js
await users.updateOne(
  { email: email },
  { $push: { note_ids: noteId } }
);
```

- `$push` adds one item to the **end of an array**.
- 👉 Used to remember a new note's id inside the user's document.

#### `updateOne` + `$inc` — add to a number

```js
await rateLimits.updateOne(
  { rl_key: key },
  { $inc: { hits: 1 } }
);
```

- `$inc` means **increase by**. `$inc: { hits: 1 }` adds 1 to `hits`.
- 👉 Used to count requests for rate limiting.

#### `updateOne` + `upsert` — change it, or create it

```js
await rateLimits.updateOne(
  { rl_key: key },
  { $set: { hits: 1, window_start: nowInMilliseconds } },
  { upsert: true }          // ← the important bit
);
```

- `upsert: true` means: *"if a matching document exists, update it; if not, create it."*
- 👉 Perfect for a counter — the first request creates it, the rest update it.

#### `deleteOne` — remove a document

```js
const result = await notes.deleteOne({ note_id: noteId, email: email });

if (result.deletedCount === 0) {
  // nothing matched, so the note did not exist (or was not yours)
}
```

- `result.deletedCount` tells you how many were actually removed.
- 👉 We use it to reply "Note not found" instead of pretending it worked.

---

### 🅳 The full journey of one note

| Step | What you do | The MongoDB query |
|---|---|---|
| 1 | Sign up | `users.insertOne({ email, password, note_ids: [], created_at })` |
| 2 | Press **+** and Save | `notes.insertOne({ note_id, title, content, email, created_at, updated_at })` |
| 3 | …and remember it on the user | `users.updateOne({ email }, { $push: { note_ids } })` |
| 4 | Open the dashboard | `notes.find({ email }).sort({ updated_at: -1 }).toArray()` |
| 5 | Tap a card to read it | `notes.findOne({ note_id, email })` |
| 6 | Edit it and Save | `notes.updateOne({ note_id, email }, { $set: { title, content, updated_at } })` |
| 7 | Delete it | `notes.deleteOne({ note_id, email })` |
| 8 | …and forget it on the user | `users.updateOne({ email }, { $set: { note_ids: remainingIds } })` |

### 🔎 Look inside the database yourself

While the app is running, open a new terminal:

```bash
mongosh
use googledocs
db.users.find()
db.notes.find()
db.rate_limits.find()        # watch the counter go up as you click!
```

---

## ⚛️ The frontend: React + Vite

### What is Vite?

**Vite** is the tool that runs the app while you build it.

- ▶️ `npm run dev` starts a little web server on **port 5173**.
- ⚡️ Save a file and the browser updates **instantly** — no refresh needed.
  This is called *hot reload*.
- 📦 `npm run build` squashes everything into a plain `dist/` folder of
  HTML, CSS and JS that any web host can serve.

You do not have to configure it. The whole config is 8 lines in `vite.config.ts`.

### What is React doing here?

React's one big idea: **you describe what the screen should look like, and React
keeps it that way.** You never write "find that element and change its text".

Three things is all this project uses.

#### 1. `useState` — a value that, when changed, redraws the screen

```tsx
const [title, setTitle] = useState("");
```

- `title` is the current value.
- `setTitle("Hello")` changes it **and redraws the screen**.
- 👉 That is why typing in the title box updates the heading immediately.

#### 2. `useEffect` — do something *after* the screen is drawn

```tsx
useEffect(() => {
  getNotes(email).then(setNotes);
}, [email]);
```

- Runs the code **after** drawing.
- The `[email]` list means "run again only if `email` changes".
- An empty list `[]` means "run once, when the screen first appears".
- 👉 Used to quietly fetch fresh notes from the backend.

#### 3. Props — passing things down to a screen

```tsx
<NotesList email={email} notes={notes} onNewNote={handleNewNote} />
```

- `NotesList` is handed the data it needs, plus **functions to call** when
  something happens.
- 👉 This is how a button inside the dashboard can tell `main.tsx` to switch
  screens.

### 🗺 How the screens are chosen

There is **no routing library**. `main.tsx` just keeps two pieces of state:

```
Is anybody logged in?  ──no──▶  show  LoginSignup.tsx
         │ yes
         ▼
Which screen?  ──"list"────▶  show  NotesList.tsx
               ──"editor"──▶  show  NoteEditor.tsx
```

That is the entire router. 🎉

### 🏎 Why the dashboard feels instant

Two tricks, both in `main.tsx`:

1. 📨 The **login reply already contains your notes**, so the dashboard has them
   before it is even drawn.
2. 💾 A copy is kept in the browser's `localStorage`, so after a refresh the
   cards appear immediately while fresh ones are fetched quietly in the
   background.

That is why you never see a "Loading…" message.

### 📄 How the A4 pages work

In `NoteEditor.tsx`:

```tsx
const LINES_PER_PAGE = 34;
```

`splitIntoPages()` cuts your writing into chunks of 34 lines and draws **one
white sheet per chunk**. Write more and a sheet appears; delete and it goes away.

---

## ⚙️ How to run it — Windows

You need **three** terminals open. Keep all three running.

### Step 1 — Install Node.js

1. Go to <https://nodejs.org> and download the **LTS** version.
2. Run the installer, clicking Next all the way.
3. Open **Command Prompt** and check it worked:

```cmd
node --version
npm --version
```

### Step 2 — Install MongoDB

1. Go to <https://www.mongodb.com/try/download/community>
2. Pick **Windows**, package **msi**, then Download.
3. Run the installer and choose **Complete**.
4. ✅ Leave **"Install MongoDB as a Service"** ticked — this starts MongoDB
   automatically every time your PC boots.
5. Also tick **"Install MongoDB Compass"** if you want to click around your
   data in a nice window.

Check MongoDB is running:

```cmd
sc query MongoDB
```

You want to see `STATE : 4 RUNNING`. If it is stopped:

```cmd
net start MongoDB
```

Install the shell (`mongosh`) from
<https://www.mongodb.com/try/download/shell> if you want to run queries by hand.

### Step 3 — Get the code

```cmd
git clone https://github.com/Sadiq8064/google-docs-clone-mern.git
cd google-docs-clone-mern
```

### Step 4 — Terminal 1 · the backend

```cmd
cd backend
npm install
npm start
```

You should see:

```
Connected to MongoDB at mongodb://localhost:27017
Using database: googledocs
Server is running on http://localhost:4000
```

### Step 5 — Terminal 2 · the frontend

```cmd
cd frontend
npm install
npm run dev
```

You should see `Local: http://localhost:5173/`

### Step 6 — Open it

Go to **<http://localhost:5173>** and create an account. 🎉

---

## ⚙️ How to run it — macOS

### Step 1 — Install Homebrew (if you do not have it)

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

### Step 2 — Install Node.js

```bash
brew install node
node --version
```

### Step 3 — Install and start MongoDB

```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

Check it is running:

```bash
brew services list | grep mongo
```

You want to see `started`. To stop it later: `brew services stop mongodb-community`

### Step 4 — Get the code

```bash
git clone https://github.com/Sadiq8064/google-docs-clone-mern.git
cd google-docs-clone-mern
```

### Step 5 — Terminal 1 · the backend

```bash
cd backend
npm install
npm start
```

### Step 6 — Terminal 2 · the frontend

```bash
cd frontend
npm install
npm run dev
```

### Step 7 — Open it

Go to **<http://localhost:5173>** 🎉

---

## 🔑 Where to put your MongoDB URI

The connection string lives in **one place only**:

📍 `backend/database.js`, near the top — **line 35**:

```js
const MONGODB_URI = "mongodb://localhost:27017";
```

| Your situation | What to put there |
|---|---|
| MongoDB installed on your own computer (normal) | `"mongodb://localhost:27017"` — **leave it alone** ✅ |
| MongoDB Atlas (online, free tier) | `"mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net"` |
| A different port | `"mongodb://localhost:PORT"` |

The database name is the line just below it, and you can leave that alone too:

```js
const DATABASE_NAME = "googledocs";
```

> 🔐 **Never commit a real Atlas password to GitHub.** For a classroom project
> on your own machine, `mongodb://localhost:27017` has no password at all, so
> there is nothing to leak.

### 🌍 Want to use MongoDB Atlas instead?

1. Make a free account at <https://www.mongodb.com/atlas>
2. Create a free **M0** cluster.
3. **Database Access** → add a user with a username and password.
4. **Network Access** → Add IP Address → *Allow access from anywhere*.
5. **Connect** → *Drivers* → copy the string.
6. Paste it into `MONGODB_URI` and replace `<password>` with the real password.

---

## 🆘 Common problems

| What you see | What it means | Fix |
|---|---|---|
| `Could not connect to MongoDB` | MongoDB is not running | Win: `net start MongoDB` · Mac: `brew services start mongodb-community` |
| `EADDRINUSE :4000` | Something already uses port 4000 | Close the other terminal, or change `PORT` in `server.js` |
| `Port 5173 is in use` | The frontend is already running | Close the other terminal |
| Browser shows **Failed to fetch** | The backend is not running | Start Terminal 1 (`cd backend && npm start`) |
| `Too many login attempts` | You hit the rate limit | Wait 60 seconds ⏳ |
| `'npm' is not recognized` | Node.js is not installed properly | Reinstall Node.js and **reopen the terminal** |
| Cards look wrong / old | Old files cached | Hard refresh: `Ctrl`+`F5` (Win) or `Cmd`+`Shift`+`R` (Mac) |

---

## 🎓 Things worth noticing in the code

- 🔐 **Passwords are never stored.** Only a SHA-256 hash — see `hashPassword()`
  in `database.js`.
- 🚦 **Rate limiting is just counting.** `isAllowed()` keeps a number per email
  and per device, and resets it every 60 seconds.
- 🔁 **Traditional `for` loops** are used everywhere instead of `.map()` or
  `.forEach()`, so you can follow each step.
- 🧱 **Two layers, strictly.** `server.js` never touches MongoDB.
  `database.js` never touches the web. That separation is the whole point.
- 🔙 **Going back saves your note** — look at `handleBack()` in `NoteEditor.tsx`.

---

This is a learning project and is not affiliated with Google.

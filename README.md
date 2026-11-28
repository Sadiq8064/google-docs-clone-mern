# 📄 Google Docs Clone

A notes app that looks and feels like Google Docs. You sign up, write notes on a
white A4 sheet, and everything is saved into a real **MongoDB** database.

Built with the **MERN** stack — MongoDB, Express, React, Node.

> 🎓 This is a **learning project**, written to be *read*. No clever tricks, no
> design patterns, no reusable components. Just simple code with lots of comments.

### 🌐 Try it live first

👉 **https://googledocs-clone.pages.dev**

Go make an account and play with it. The app you are about to build and run on
your own computer looks and behaves exactly like this.

![Login and sign up](screenshots/1-login.png)

---

## 🧭 System design — how it works

Three programs run at the same time and talk to each other.

```
         YOU (browser)
              │
              ▼
   ┌──────────────────────┐
   │  FRONTEND            │   React + Vite      port 5173
   │  the screens         │   What you see
   └──────────────────────┘
              │  asks for data over the internet
              ▼
   ┌──────────────────────┐
   │  BACKEND             │   Node + Express    port 4000
   │  the API             │   The rules
   └──────────────────────┘
              │  reads and writes documents
              ▼
   ┌──────────────────────┐
   │  DATABASE            │   MongoDB           port 27017
   │  the storage         │   Where notes live
   └──────────────────────┘
```

- 🖥 **Frontend** draws the buttons. It knows nothing about MongoDB.
- ⚙️ **Backend** is the only one allowed to touch the database.
- 🗄 **Database** just stores things. It has no rules of its own.

### 🔄 What happens when you press "Save"

1. You press **Save** in the browser.
2. The frontend calls `http://localhost:4000/api/note/create?email=...&title=...&content=...`
3. The backend checks the title is not empty.
4. The backend asks MongoDB to store the note.
5. MongoDB says "done", the backend replies `{ ok: true }`.
6. The new card appears on your dashboard.

### 🔌 The 6 APIs

Every one is a `GET` and every value goes in the address bar, so **you can test
any of them by pasting the link into your browser**.

| # | API | What it does |
|---|---|---|
| 1 | `/api/auth?email=&password=&mode=` | `mode=signup` makes an account, `mode=login` signs in |
| 2 | `/api/notes?email=` | All your notes, newest first |
| 3 | `/api/note/create?email=&title=&content=` | Make a note |
| 4 | `/api/note/open?email=&noteId=` | Read one note |
| 5 | `/api/note/update?email=&noteId=&title=&content=` | Save changes |
| 6 | `/api/note/delete?email=&noteId=` | Delete a note |

Every reply looks like one of these:

```json
{ "ok": true,  "notes": [ ... ] }
{ "ok": false, "error": "Wrong password. Please try again." }
```

---

## ⚛️ The Frontend

Only **three screens**. Each one is a single file.

```
frontend/src/
├── main.tsx          decides which screen to show
├── LoginSignup.tsx   SCREEN 1
├── NotesList.tsx     SCREEN 2
├── NoteEditor.tsx    SCREEN 3
├── api.ts            all calls to the backend
└── index.css         all the styling
```

### Screen 1 · Login / Sign up — `LoginSignup.tsx`

One screen does both jobs. A link at the bottom flips between them.

- Type an **email** and **password**
- **Login** → fails if there is no such account, or the password is wrong
- **Create account** → fails if the email is already taken

### Screen 2 · Dashboard — `NotesList.tsx`

All your notes as cards.

![Dashboard on laptop and phone](screenshots/2-dashboard.png)

- 💻 On a laptop the cards sit in rows, starting from the left
- 📱 On a phone they become two columns, with the title on top
- Every card is exactly the same size, however much you wrote
- The blue **+** button makes a new note
- The **⋮** on each card opens Edit / Delete
- The circle in the corner shows your email and the Log out button

![Card menu and profile](screenshots/5-menu.png)

### Screen 3 · Read & Write — `NoteEditor.tsx`

Tapping a card **opens it for reading**. Nothing can be changed yet.

![Reading a note](screenshots/3-reading.png)

Press the pencil ✏️ and it becomes editable.

![Writing a note](screenshots/4-writing.png)

- 💻 On a laptop your writing sits on a real **A4 sheet** in the middle
- 📝 Fill the page and a **second sheet appears** underneath; delete the writing and it goes away
- 📱 On a phone the page simply fills the screen
- The **title** lives in the top bar. Leave it empty and the note is saved as *"Untitled document"*
- **Save** stays grey until you actually change something
- Pressing **back** also saves, so nothing is ever lost

### What are React and Vite?

**Vite** ⚡️ is the tool that runs the app while you build it.

- `npm run dev` starts it on port 5173
- Save a file and the browser updates instantly — no refresh needed

**React** ⚛️ lets you *describe* what the screen should look like, and it keeps it
that way. You never write "find that box and change its text". Only three ideas
are used in this whole project:

| Idea | Example | What it means |
|---|---|---|
| `useState` | `const [title, setTitle] = useState("")` | A value. Change it and **the screen redraws itself** |
| `useEffect` | `useEffect(() => { ... }, [])` | Run something **after** the screen is drawn |
| props | `<NotesList email={email} />` | Pass data (and functions) down to a screen |

There is **no routing library**. `main.tsx` just remembers which screen is open:

```
Logged in?  ──no──▶  LoginSignup
     │ yes
     ▼
"list"   ──▶  NotesList
"editor" ──▶  NoteEditor
```

That is the entire router. 🎉

---

## ⚙️ The Backend

Node + Express. Only **two files**.

```
backend/
├── database.js    every MongoDB operation
└── server.js      the 6 APIs
```

### 📦 `database.js` — talks to MongoDB

This is the **only** file that knows MongoDB exists. One function per job:

| Function | What it does |
|---|---|
| `connectToDatabase()` | Opens the connection when the server starts |
| `createAccount()` | Makes a new user |
| `loginToAccount()` | Checks the password, returns the user's notes |
| `getAllNotes()` | All notes of one person, newest first |
| `createNote()` | Adds a note |
| `getOneNote()` | Reads one note |
| `updateNote()` | Saves changes to a note |
| `deleteNote()` | Removes a note |
| `isAllowed()` | Counts requests, so nobody can spam |

Every function answers in the same shape, so the other file barely has to think:

```js
{ ok: true,  ...the data }                 // it worked
{ ok: false, error: "...", status: 404 }   // it did not
```

### 🌐 `server.js` — the API

This is the **only** file that knows the web exists. Each API does 4 simple steps:

1. Read the values out of the address (`request.query.email`)
2. Check they make sense (is the title empty?)
3. Call the matching function from `database.js`
4. Send the answer back as JSON

```js
app.get("/api/notes", async function (request, response) {
  const email = request.query.email;          // 1. read
  if (email === "") { ...error... }           // 2. check
  const result = await db.getAllNotes(email); // 3. call
  return sendResult(response, result);        // 4. send
});
```

### 🔐 Two safety bits

- **Passwords are never stored.** Only a SHA-256 *hash* — a one-way scramble.
- **Rate limiting:** 10 login tries per minute per email, 100 requests per minute
  per device. Go over and you get `429 Too Many Requests`.

---

## 🗄 The Database — MongoDB

Database name: **`googledocs`**

> 💡 A **collection** is like a table. A **document** is like a row.
> You never create them by hand — MongoDB makes a collection the first time you
> insert something into it.

Three collections:

| Collection | Holds |
|---|---|
| `users` | One document per person. The **email is the id**. |
| `notes` | One document per note. |
| `rate_limits` | One counter per person/device. |

**A user document**

```js
{
  email: "sadiq@gmail.com",            // this is the id
  password: "9f86d081884c7d...",       // a hash, never the real password
  note_ids: ["n_8f2k1a9x"],            // notes this person made
  created_at: "2026-11-28T09:15:30Z"
}
```

**A note document**

```js
{
  note_id: "n_8f2k1a9x3b4c5d6e",
  title: "Grocery list",
  content: "Milk\nBread",
  email: "sadiq@gmail.com",            // who owns it
  created_at: "2026-11-28T09:15:30Z",  // set once, never changes
  updated_at: "2026-11-28T11:02:11Z"   // changes on every edit
}
```

### 🔍 Every query we use

#### `findOne` — get one document, or nothing

```js
const user = await users.findOne({ email: "sadiq@gmail.com" });
```
**Output:** the whole document, or `null` if nobody matches.
👉 Used to check if an email is taken, and to check a password.

```js
const note = await notes.findOne({ note_id: noteId, email: email });
```
Two conditions, **both** must match.
👉 This is how we stop you opening someone else's note.

#### `find` + `sort` + `toArray` — get many documents

```js
const list = await notes.find({ email: email })
                        .sort({ updated_at: -1 })
                        .toArray();
```
- `find` → every note of this person
- `sort({ updated_at: -1 })` → `-1` means **newest first** (`1` would be oldest first)
- `toArray()` → turns it into a normal array you can loop over

**Output:** `[ {note}, {note}, {note} ]`
👉 This is the dashboard order.

#### `insertOne` — add a document

```js
await users.insertOne({ email, password, note_ids: [], created_at });
```
**Output:** `{ acknowledged: true, insertedId: ... }`
👉 This line **creates the `users` collection** the very first time it runs.

#### `updateOne` + `$set` — change some fields

```js
await notes.updateOne(
  { note_id: noteId },                            // which one
  { $set: { title, content, updated_at } }        // what to change
);
```
`$set` touches **only** the fields you list.
👉 That is exactly why `created_at` survives an edit.

**Output:** `{ matchedCount: 1, modifiedCount: 1 }`

#### `updateOne` + `$push` — add to a list

```js
await users.updateOne({ email }, { $push: { note_ids: noteId } });
```
`$push` adds one item to the end of an array.
👉 Remembers a new note's id inside the user document.

#### `updateOne` + `$inc` — add to a number

```js
await rateLimits.updateOne({ rl_key: key }, { $inc: { hits: 1 } });
```
`$inc` means **increase by**.
👉 Counts requests for rate limiting.

#### `updateOne` + `upsert` — change it, or create it

```js
await rateLimits.updateOne(
  { rl_key: key },
  { $set: { hits: 1, window_start: Date.now() } },
  { upsert: true }
);
```
`upsert: true` = *"update it if it exists, otherwise create it."*
👉 Perfect for a counter: the first request creates it, the rest update it.

#### `deleteOne` — remove a document

```js
const result = await notes.deleteOne({ note_id: noteId, email: email });
```
**Output:** `{ deletedCount: 1 }` — or `0` if nothing matched.
👉 We check that number to reply "Note not found" instead of pretending it worked.

### 🗺 One note, start to finish

| You do this | The query that runs |
|---|---|
| Sign up | `users.insertOne({ ... })` |
| Save a new note | `notes.insertOne({ ... })` |
| …remember it on the user | `users.updateOne({ email }, { $push: { note_ids } })` |
| Open the dashboard | `notes.find({ email }).sort({ updated_at: -1 })` |
| Tap a card | `notes.findOne({ note_id, email })` |
| Edit and save | `notes.updateOne({ note_id }, { $set: { ... } })` |
| Delete | `notes.deleteOne({ note_id, email })` |

### 👀 See your data

**MongoDB Compass** is a free app that shows your database in a window —
connect it to `mongodb://localhost:27017` and click around.

Or use the shell:

```bash
mongosh
use googledocs
db.users.find()
db.notes.find()
db.rate_limits.find()     # watch the counter go up as you click!
```

---

## 🚀 How to run it

Install **Node.js** and **MongoDB** once, then every time after that it is a
single command:

```bash
node start.js
```

That one command checks everything, installs the packages the first time,
starts MongoDB if it is not already running, then starts the backend and the
frontend together. Press **Ctrl+C** once to stop it all.

It is plain Node, so the exact same command works in **PowerShell**,
**Command Prompt**, **VS Code's terminal** and **macOS Terminal**. There is
nothing extra to install for it.

<details>
<summary>What you will see</summary>

```
> Checking Node.js and npm
  OK   Node.js v22.11.0
  OK   npm 10.9.0

> Checking MongoDB
  OK   MongoDB is already running on port 27017

> Checking packages
  OK   backend packages are already installed
  OK   frontend packages are already installed

> Starting the backend
[backend] Server is running on http://localhost:4000
  OK   Backend is ready on http://localhost:4000

> Starting the frontend
[frontend]   VITE v8.4.0  ready in 128 ms

------------------------------------------------------------
  Everything is running.

     Open this in your browser:
     http://localhost:5173
------------------------------------------------------------
```

If something is missing it stops and tells you exactly what, instead of
failing with a confusing error.

</details>

> 🙋 **Prefer to start them by hand?** Open two terminals:
> `cd backend && npm install && npm start`, and
> `cd frontend && npm install && npm run dev`.

### 🪟 Windows

**1. Install Node.js** — download the **LTS** version from <https://nodejs.org>,
run the installer, then check it:

```cmd
node --version
```

**2. Install MongoDB** — download from
<https://www.mongodb.com/try/download/community> (Windows, **msi**).
Run the installer, choose **Complete**, and keep
✅ *"Install MongoDB as a Service"* ticked so it starts automatically.
Tick **MongoDB Compass** too if you want the nice window.

Check it is running:

```cmd
sc query MongoDB
```
Want `STATE : 4 RUNNING`. If not: `net start MongoDB`

**3. Get the code** — either download the ZIP from GitHub and unzip it, or:

```cmd
git clone https://github.com/Sadiq8064/google-docs-clone-mern.git
cd google-docs-clone-mern
```

**4. Start everything with one command**

Open the project folder in VS Code, open the terminal, and run:

```cmd
node start.js
```

**5.** Open <http://localhost:5173> 🎉

---

### 🍎 macOS

**1. Install Node.js**

```bash
brew install node
```

**2. Install and start MongoDB**

```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

Check it: `brew services list | grep mongo` → should say **started**.
(To stop later: `brew services stop mongodb-community`)

**3. Get the code** — either download the ZIP from GitHub and unzip it, or:

```bash
git clone https://github.com/Sadiq8064/google-docs-clone-mern.git
cd google-docs-clone-mern
```

**4. Start everything with one command**

Open the project folder in VS Code, open the terminal, and run:

```bash
node start.js
```

**5.** Open <http://localhost:5173> 🎉

---

### 🔑 Where the MongoDB URI goes

One place only — **`backend/database.js`, line 35**:

```js
const MONGODB_URI = "mongodb://localhost:27017";
```

| Your setup | What to put |
|---|---|
| MongoDB on your own computer (normal) | leave it as it is ✅ |
| MongoDB Atlas (online) | `"mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net"` |

> 🔐 Never put a real Atlas password on GitHub. On your own machine
> `mongodb://localhost:27017` has no password at all, so there is nothing to leak.

---

### 🆘 If something breaks

| Problem | Fix |
|---|---|
| `Could not connect to MongoDB` | Start it — Win: `net start MongoDB` · Mac: `brew services start mongodb-community` |
| Browser says **Failed to fetch** | The backend is not running. Start Terminal 1. |
| `EADDRINUSE :4000` | Something else uses port 4000. Close it, or change `PORT` in `server.js`. |
| `Too many login attempts` | You hit the rate limit. Wait 60 seconds ⏳ |
| `'npm' is not recognized` | Reinstall Node.js, then **reopen the terminal**. |
| `'node' is not recognized` | Node.js is not installed, or the terminal was open before you installed it. Reopen it. |
| `Port 4000 is already being used` | The backend is running in another terminal. Close that one. |

---

This is a learning project and is not affiliated with Google.

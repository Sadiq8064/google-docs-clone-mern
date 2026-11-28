/* ============================================================================
   start.js  -  ONE command to start the whole project.

        node start.js

   Works the same on Windows, macOS and Linux, in any terminal
   (PowerShell, Command Prompt, VS Code terminal, Terminal.app).

   It uses ONLY things that come built into Node, so there is nothing extra
   to install and nothing to go wrong.

   What it does, in order:
     1. checks Node and npm are there
     2. checks MongoDB is running, and tries to start it if it is not
     3. runs "npm install" in backend and frontend, but only the first time
     4. starts the backend  -> http://localhost:4000
     5. starts the frontend -> http://localhost:5173
     6. press Ctrl+C once and it shuts everything down cleanly
============================================================================ */

const { spawn, spawnSync } = require("child_process");
const net = require("net");
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const BACKEND_DIR = path.join(ROOT, "backend");
const FRONTEND_DIR = path.join(ROOT, "frontend");

const MONGO_PORT = 27017;
const BACKEND_PORT = 4000;
const FRONTEND_PORT = 5173;

const IS_WINDOWS = process.platform === "win32";
const IS_MAC = process.platform === "darwin";

// On Windows the command is literally "npm.cmd", everywhere else it is "npm".
const NPM = IS_WINDOWS ? "npm.cmd" : "npm";

/* ----------------------------------------------------------------------------
   Pretty printing
---------------------------------------------------------------------------- */
function line() {
  console.log("------------------------------------------------------------");
}

function step(message) {
  console.log("\n> " + message);
}

function ok(message) {
  console.log("  OK   " + message);
}

function fail(message) {
  console.log("  FAIL " + message);
}

function info(message) {
  console.log("       " + message);
}

/* ----------------------------------------------------------------------------
   Is something listening on this port?
   This is how we check MongoDB, the backend and the frontend, without
   caring where any of them are installed.
---------------------------------------------------------------------------- */
function canConnect(port, host) {
  return new Promise(function (resolve) {
    const socket = new net.Socket();
    let finished = false;

    function done(answer) {
      if (finished === true) {
        return;
      }
      finished = true;
      socket.destroy();
      resolve(answer);
    }

    socket.setTimeout(1000);
    socket.once("connect", function () { done(true); });
    socket.once("timeout", function () { done(false); });
    socket.once("error", function () { done(false); });
    socket.connect(port, host);
  });
}

// We try BOTH addresses for "this computer":
//   127.0.0.1 is the old style (IPv4)
//   ::1       is the newer style (IPv6)
// Vite listens on the IPv6 one, so checking only IPv4 would wrongly say
// "not started yet".
async function isPortOpen(port) {
  if (await canConnect(port, "127.0.0.1")) {
    return true;
  }
  return await canConnect(port, "::1");
}

// Keep checking a port until it opens, or until we run out of patience.
async function waitForPort(port, seconds) {
  for (let i = 0; i < seconds; i = i + 1) {
    const open = await isPortOpen(port);
    if (open === true) {
      return true;
    }
    await sleep(1000);
  }
  return false;
}

function sleep(milliseconds) {
  return new Promise(function (resolve) {
    setTimeout(resolve, milliseconds);
  });
}

/* ----------------------------------------------------------------------------
   Run a command and wait for it to finish. Used for npm install and for
   starting MongoDB.
---------------------------------------------------------------------------- */
function runAndWait(command, args, options) {
  const result = spawnSync(command, args, Object.assign({ stdio: "inherit" }, options || {}));
  return result.status === 0;
}

// Run a command quietly, and just tell us whether it worked.
function runQuiet(command, args) {
  const result = spawnSync(command, args, { stdio: "ignore" });
  return result.status === 0;
}

/* ============================================================================
   STEP 1  -  Node and npm
============================================================================ */
function checkNodeAndNpm() {
  step("Checking Node.js and npm");

  ok("Node.js " + process.version);

  const npmVersion = spawnSync(NPM, ["--version"], { encoding: "utf8" });

  if (npmVersion.status !== 0) {
    fail("npm was not found.");
    info("npm normally comes with Node.js.");
    info("Install Node.js (the LTS version) from https://nodejs.org");
    info("then CLOSE this terminal, open a new one, and try again.");
    return false;
  }

  ok("npm " + String(npmVersion.stdout).trim());
  return true;
}

/* ============================================================================
   STEP 2  -  MongoDB

   We do not care WHERE MongoDB is installed. We only care whether something
   is listening on port 27017. That way a different install path does not
   matter at all.
============================================================================ */
async function checkMongo() {
  step("Checking MongoDB");

  if (await isPortOpen(MONGO_PORT)) {
    ok("MongoDB is already running on port " + MONGO_PORT);
    return true;
  }

  info("MongoDB is not running yet. Trying to start it...");

  if (IS_WINDOWS) {
    // The Windows installer sets MongoDB up as a service called "MongoDB".
    runQuiet("net", ["start", "MongoDB"]);
  } else if (IS_MAC) {
    // Homebrew is how almost everybody installs MongoDB on a Mac.
    runQuiet("brew", ["services", "start", "mongodb-community"]);
  } else {
    runQuiet("sudo", ["systemctl", "start", "mongod"]);
  }

  info("Waiting for MongoDB to come up...");

  if (await waitForPort(MONGO_PORT, 20)) {
    ok("MongoDB is running on port " + MONGO_PORT);
    return true;
  }

  // Could not start it. Explain clearly instead of failing silently.
  fail("Could not start MongoDB.");
  line();

  if (IS_WINDOWS) {
    info("Is MongoDB installed? Get it here:");
    info("  https://www.mongodb.com/try/download/community");
    info("  (choose Windows, package msi, and keep");
    info("   'Install MongoDB as a Service' ticked)");
    info("");
    info("If it IS installed, open PowerShell AS ADMINISTRATOR and run:");
    info("  net start MongoDB");
  } else if (IS_MAC) {
    info("Is MongoDB installed? Install it with:");
    info("  brew tap mongodb/brew");
    info("  brew install mongodb-community");
    info("");
    info("Then start it with:");
    info("  brew services start mongodb-community");
  } else {
    info("Install MongoDB, then start it with:");
    info("  sudo systemctl start mongod");
  }

  line();
  return false;
}

/* ============================================================================
   STEP 3  -  npm install, but only if it has not been done before
============================================================================ */
function installIfNeeded(folder, label) {
  const nodeModules = path.join(folder, "node_modules");

  if (fs.existsSync(nodeModules)) {
    ok(label + " packages are already installed");
    return true;
  }

  info("Installing " + label + " packages. This happens only once, please wait...");

  const worked = runAndWait(NPM, ["install"], { cwd: folder });

  if (worked === false) {
    fail("npm install failed in the " + label + " folder.");
    return false;
  }

  ok(label + " packages installed");
  return true;
}

/* ============================================================================
   STEP 4  -  Start a server and show its output
============================================================================ */
function startServer(folder, args, label) {
  const child = spawn(NPM, args, {
    cwd: folder,
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });

  // Put a tag in front of every line so you can tell the two servers apart.
  function show(data) {
    const text = String(data);
    const lines = text.split("\n");

    for (let i = 0; i < lines.length; i = i + 1) {
      if (lines[i].trim() !== "") {
        console.log("[" + label + "] " + lines[i]);
      }
    }
  }

  child.stdout.on("data", show);
  child.stderr.on("data", show);

  return child;
}

/* ----------------------------------------------------------------------------
   Stopping everything when you press Ctrl+C.
   On Windows a plain kill() leaves the real process behind, so we use
   taskkill with /T, which also kills everything it started.
---------------------------------------------------------------------------- */
const runningChildren = [];
let alreadyStopping = false;

function stopEverything() {
  if (alreadyStopping === true) {
    return;
  }
  alreadyStopping = true;

  console.log("\n\nShutting down...");

  for (let i = 0; i < runningChildren.length; i = i + 1) {
    const child = runningChildren[i];

    if (child === null || child.pid === undefined) {
      continue;
    }

    if (IS_WINDOWS) {
      runQuiet("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
    } else {
      try {
        child.kill("SIGTERM");
      } catch (error) {
        // it had already stopped, nothing to do
      }
    }
  }

  console.log("Done. MongoDB is still running in the background.");
  process.exit(0);
}

process.on("SIGINT", stopEverything);
process.on("SIGTERM", stopEverything);

/* ============================================================================
   THE MAIN SCRIPT
============================================================================ */
async function main() {
  line();
  console.log("  Google Docs Clone  -  starting everything up");
  line();

  // ---- 1. Node and npm ----
  if (checkNodeAndNpm() === false) {
    process.exit(1);
  }

  // ---- 2. MongoDB ----
  if (await checkMongo() === false) {
    console.log("\nCannot continue without MongoDB. Nothing was started.\n");
    process.exit(1);
  }

  // ---- 3. Are the folders actually here? ----
  step("Checking the project folders");

  if (fs.existsSync(BACKEND_DIR) === false || fs.existsSync(FRONTEND_DIR) === false) {
    fail("Could not find the backend and frontend folders.");
    info("Run this from the main project folder, like this:");
    info("  node start.js");
    process.exit(1);
  }

  ok("backend and frontend folders found");

  // ---- 4. Is something already using our ports? ----
  if (await isPortOpen(BACKEND_PORT)) {
    fail("Port " + BACKEND_PORT + " is already being used.");
    info("The backend may already be running in another terminal.");
    info("Close it, then run this again.");
    process.exit(1);
  }

  if (await isPortOpen(FRONTEND_PORT)) {
    fail("Port " + FRONTEND_PORT + " is already being used.");
    info("The frontend may already be running in another terminal.");
    info("Close it, then run this again.");
    process.exit(1);
  }

  // ---- 5. Packages ----
  step("Checking packages");

  if (installIfNeeded(BACKEND_DIR, "backend") === false) {
    process.exit(1);
  }

  if (installIfNeeded(FRONTEND_DIR, "frontend") === false) {
    process.exit(1);
  }

  // ---- 6. Backend ----
  step("Starting the backend");

  const backend = startServer(BACKEND_DIR, ["start"], "backend");
  runningChildren.push(backend);

  if (await waitForPort(BACKEND_PORT, 30) === false) {
    fail("The backend did not start. Look at the [backend] lines above.");
    stopEverything();
    return;
  }

  ok("Backend is ready on http://localhost:" + BACKEND_PORT);

  // ---- 7. Frontend ----
  step("Starting the frontend");

  const frontend = startServer(FRONTEND_DIR, ["run", "dev"], "frontend");
  runningChildren.push(frontend);

  if (await waitForPort(FRONTEND_PORT, 60) === false) {
    fail("The frontend did not start. Look at the [frontend] lines above.");
    stopEverything();
    return;
  }

  // ---- 8. All good ----
  console.log("");
  line();
  console.log("  Everything is running.");
  console.log("");
  console.log("     Open this in your browser:");
  console.log("     http://localhost:" + FRONTEND_PORT);
  console.log("");
  console.log("     API      : http://localhost:" + BACKEND_PORT);
  console.log("     Database : mongodb://localhost:" + MONGO_PORT);
  console.log("");
  console.log("  Press Ctrl+C to stop.");
  line();
  console.log("");
}

main();

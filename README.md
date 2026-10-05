# M3Uify

Web-based IPTV playlist manager — fetch, organise, and serve a custom-ordered M3U playlist to your IPTV player.

## Screenshots

**Overview — sidebar with playlist URL (copy button), source URL input (placeholder `http://...`), EPG Sources section, auto-sync schedule, and security section; responsive two-row toolbar with the 📺 TV / 🎬 VOD content-type toggle; collapsed group list**
![Overview](docs/overview.png)

**TV / VOD channel counts — the toolbar's count badge splits into separate 📺 TV and 🎬 VOD channel/group totals whenever the playlist actually contains VOD groups; all toolbar controls (search, counts, toggle, theme, save) share the same height**
![TV / VOD counts](docs/tv-vod-counts.png)

**Channels — expanded group with numbered channels, per-row checkbox for bulk selection, logos, move (↪), toggle (●), and drag handle**
![Channels](docs/channels.png)

**Bulk selection — checkboxes checked on multiple channels reveal the bulk-action toolbar: selected count, Enable, Disable, Move to group… dropdown, and ✕ Deselect all; shift-click selects a range**
![Bulk select](docs/bulk-select.png)

**Two-column layout — split-pane for reorganising groups side by side; each pane has its own Expand all / Collapse all toolbar**
![2 Columns](docs/2-columns.png)

**Live search — search input (placeholder `Search channels…`) filters in real time; toolbar shows total channels · groups · matching count**
![Search](docs/search.png)

**EPG Sources — add one or more EPG XML URLs; each entry shows a remove (✕) button; the input field shows the placeholder `http://epg.example.com/guide.xml`; URLs are written into the served M3U header as `url-tvg`**
![EPG](docs/epg.png)

**Security — set / change / remove dashboard password directly from the sidebar (no restart required); password inputs have show/hide (👁) toggles**
![Security](docs/security.png)

**Login — optional password-protected sign-in page with "Remember me for 30 days" checkbox; theme follows your dark/light OS preference**
![Login](docs/login.png)

## Features

**Playlist management**

- Fetch an M3U playlist from a source URL and serve a clean, reordered copy to your IPTV player
- Channels grouped automatically by `group-title`
- Channel logos displayed inline with index number and fallback placeholder
- Live search / filter across all channels with real-time match count
- **✕ Clear Playlist** — wipes the loaded playlist and source URL without touching the token

**Ordering & organisation**

- Drag & drop to reorder channels within a group
- Drag & drop to reorder groups
- Drag channels across groups (drop onto a group header)
- Move a channel to a different group via the ↪ **Move To** dropdown
- Inline group renaming (✎ button)
- Create custom groups with **＋ New Group**; delete custom groups (🗑 button) — channels are restored to their original group
- Enable/disable individual channels (● toggle per channel)
- Enable/disable entire groups (● toggle per group header) — disabled groups are excluded from the served playlist
- **Multi-select bulk actions** — click the checkbox on any channel to select it; shift-click to select a range; a bulk-action toolbar appears showing the selected count with options to **Enable**, **Disable**, **Move to group**, or **Deselect all** in one action
- **Expand All / Collapse All** buttons per pane
- Changes tracked with an unsaved-indicator; persist with **Save Changes**

**UI**

- Dark and light theme — toggle in the toolbar; preference persisted to `localStorage`
- Responsive layout — sidebar collapses into a slide-in drawer on smaller screens (☰ toggle)
- Two-column split-pane view for side-by-side group management (⊞ layout button, preference persisted)

**Sync**

- **Sync Now** — re-fetches the source and merges changes immediately
- **Auto-sync** — configurable cron schedule (default: daily at 04:00); presets: Daily 4AM · Every 6h · Hourly · Weekly Mon · Manual only
- Smart merge: adds new channels, removes deleted ones, preserves your custom ordering and disabled flags
  - Channels matched by URL, then `tvg-id`, then name — survives token rotations in the source URL
- Rate-limit: automatic background syncs are throttled to at most once every 5 minutes

**Playlist serving**

- Serves your reordered, filtered playlist at a secret token URL: `http://localhost:6767/<token>`
- Disabled groups and disabled channels are excluded from the served M3U automatically
- **EPG Sources** — add one or more EPG XML URLs from the sidebar; they are written into the `#EXTM3U` header as `url-tvg` so your IPTV player picks them up automatically; each URL can be removed individually
- Token stored in `./data/config.json`; regenerate at any time from the UI (old URL stops working immediately)
- **⬇ Download M3U** — download the current modified playlist as a `.m3u` file

**Security (optional)**

- Password-protect the dashboard — set, change, or remove a password from the **Security** section in the sidebar without restarting
- Passwords stored as PBKDF2-SHA256 hashes in `data/config.json` (your Docker volume) — no plaintext secrets on disk
- Alternatively, set the `ADMIN_PASSWORD` environment variable; when set, the UI defers to it and hides the password form
- Session cookies signed with HMAC-SHA256; invalidated automatically when the password changes
- Brute-force protection: 5 failed attempts → 15-minute lockout per IP
- "Remember me for 30 days" checkbox on the login page
- IPTV player token URLs (e.g. `/:uuid`) are always public — no cookie required

**Backup & restore**

- **⬇ Export** — download a full JSON backup of all settings (channels, groups, disabled state, custom groups, source URL, cron schedule)
- **⬆ Import** — restore from a JSON backup; all settings including the cron schedule are applied immediately without a page reload
- **Reset Everything** — re-fetches the original source, discards all customisations, and resets the schedule to daily 04:00

**Extra M3U attributes** (`timeshift`, `catchup`, etc.) are parsed and round-tripped correctly.

## Run locally

```bash
nvm use          # switches to the pinned Node version (.nvmrc)
npm install
npm start
```

Open **http://localhost:6767** in your browser.

For development with auto-restart and live browser reload:

```bash
npm run dev
```

## First-time setup

1. Open **http://localhost:6767**
2. Paste your M3U source URL into the **Source M3U** field in the sidebar
3. Click **Fetch & Set Source** — channels load, grouped by `group-title`
4. Organise to your preference:
   - Drag groups or channels to reorder; drop a channel onto a group header to move it across groups
   - Toggle groups/channels on or off with ●
   - Rename groups with ✎; create new ones with ＋ New Group
   - Click a channel checkbox to select it; shift-click to select a range; use the bulk toolbar to enable, disable, or move multiple channels at once
5. Click **Save Changes**
6. Copy the **Playlist URL** from the sidebar into your IPTV player
7. _(Optional)_ Open the **EPG Sources** section in the sidebar, paste your EPG XML URL (placeholder: `http://epg.example.com/guide.xml`), and click **Add** — the URL is written into the `#EXTM3U` header so your player loads the guide automatically
8. _(Optional)_ Scroll to the **Security** section in the sidebar and set a password to protect the dashboard

## API

| Method   | Path                    | Description                                         |
| -------- | ----------------------- | --------------------------------------------------- |
| `GET`    | `/api/playlist`         | Current playlist state + token + auth status        |
| `POST`   | `/api/source`           | Set source URL and sync                             |
| `POST`   | `/api/import`           | Import M3U text or URL (merges into existing)       |
| `POST`   | `/api/save`             | Persist channel/group order, disabled flags         |
| `POST`   | `/api/sync`             | Force re-sync from saved source URL                 |
| `POST`   | `/api/reset`            | Reset to original source; clears all customisations |
| `POST`   | `/api/clear`            | Wipe playlist and source URL; returns empty state   |
| `GET`    | `/api/download`         | Download modified playlist as `playlist.m3u`        |
| `GET`    | `/api/epg`              | Get list of EPG source URLs                         |
| `POST`   | `/api/epg`              | Add an EPG source URL (`{ url }`)                   |
| `DELETE` | `/api/epg`              | Remove an EPG source URL (`{ url }`)                |
| `GET`    | `/api/backup/export`    | Download full JSON backup of all settings           |
| `POST`   | `/api/backup/import`    | Restore from a JSON backup                          |
| `GET`    | `/api/cron`             | Get current auto-sync schedule                      |
| `POST`   | `/api/cron`             | Set auto-sync schedule (`{ expression }`)           |
| `GET`    | `/api/token`            | Get current token and playlist URL                  |
| `POST`   | `/api/token/regenerate` | Generate a new secret token                         |
| `POST`   | `/api/auth/password`    | Set / change / remove dashboard password            |
| `GET`    | `/auth/logout`          | Clear session cookie and redirect to login          |
| `GET`    | `/:token`               | Serve the filtered playlist as `audio/x-mpegurl`    |

## Docker

### Pull from Docker Hub

```bash
docker run -d \
  --name m3uify \
  -p 6767:6767 \
  -v /path/to/iptv-data:/app/data \
  --restart unless-stopped \
  mlyczko/m3uify:latest
```

### Build locally

```bash
docker build -t m3uify .

docker run -d \
  --name m3uify \
  -p 6767:6767 \
  -v /path/to/iptv-data:/app/data \
  --restart unless-stopped \
  m3uify
```

### Docker Compose

```bash
docker compose up -d
```

The secret token is stored in `/app/data/config.json`. Mount that directory to a host path to keep it across container recreations.

### Releases

Every push to `main` automatically builds and pushes a versioned image to Docker Hub via GitHub Actions (e.g. `mlyczko/m3uify:1.0.1` and `mlyczko/m3uify:latest`). The image version tracks `package.json`, which is auto-incremented on each commit.

## Configuration

| Setting            | How to set                                            | Default                    |
| ------------------ | ----------------------------------------------------- | -------------------------- |
| Port               | `PORT` env var                                        | `6767`                     |
| Data directory     | hardcoded `./data/`                                   | auto-created               |
| Timezone           | `TZ` env var (e.g. `Europe/Warsaw`)                   | system / container default |
| Auto-sync schedule | UI → Sync section, or `POST /api/cron`                | `0 4 * * *` (daily 04:00)  |
| Dashboard password | UI → Security section **or** `ADMIN_PASSWORD` env var | _(none — open access)_     |

### Password setup for Docker Hub users

No password is set by default. Two options:

**Option A — from the UI** (no restart required):

Open the dashboard → scroll to **Security** in the sidebar → enter a new password → click **Set Password**. The hash is stored in `data/config.json` (your mounted volume) and survives restarts.

**Option B — environment variable**:

```yaml
services:
  m3uify:
    image: mlyczko/m3uify:latest
    environment:
      - ADMIN_PASSWORD=yourpassword
      - TZ=Europe/Warsaw # optional — sets timezone for cron schedules
    volumes:
      - ./data:/app/data
    ports:
      - '6767:6767'
    restart: unless-stopped
```

When `ADMIN_PASSWORD` is set, the Security form in the sidebar is hidden and the env var takes precedence over any stored hash.

> **Timezone note** — the auto-sync cron schedule runs in the timezone of the container. On NAS devices (e.g. QNAP) the container is UTC by default. Set the `TZ` environment variable (e.g. `TZ=Europe/Warsaw`) so that "Daily 4AM" fires at 4 AM your local time.

## Development

```bash
npm run lint          # ESLint (flat config, eslint.config.js)
npm run lint:fix      # ESLint with autofix
npm run format        # Prettier --write
npm run format:check  # Prettier --check
npm test              # unit tests (Node's built-in test runner)
```

Unit tests live in `test/` and cover the M3U parser/serializer, the playlist merge logic, password hashing and the storage layer. They use `node:test` and `node:assert`, so no extra test dependencies are needed.

## Architecture / Technical decisions

### Overview

```mermaid
flowchart LR
    Source[(Source M3U URL)] -->|fetch + parseM3U| Server
    Browser[Web UI<br/>public/] <-->|REST /api/*| Server[server.js<br/>Express]
    Player[IPTV player] -->|GET /:token| Server
    Server --> Storage[(data/playlist.json<br/>data/config.json)]
    Cron[node-cron] -->|auto-sync| Server
```

| File               | Responsibility                                                                      |
| ------------------ | ----------------------------------------------------------------------------------- |
| `server.js`        | Express app: routes, auth middleware, login rate limiting, cron scheduling, sync    |
| `m3uParser.js`     | Pure `parseM3U` / `serializeM3U` functions                                          |
| `playlistMerge.js` | Pure `mergeChannels` / `buildGroupOrder` — reconcile a fresh source with user edits |
| `password.js`      | PBKDF2 password hashing and verification                                            |
| `storage.js`       | Synchronous JSON read/write for `data/playlist.json` and `data/config.json`         |
| `public/`          | Vanilla JS single-page UI (`app.js`), login page, styles                            |
| `test/`            | Unit tests                                                                          |

### Decisions

- **Plain JSON files instead of a database.** The app is single-user and self-hosted; two JSON files in a mounted volume keep deployment to one container and make backup/restore trivial (copy `./data`). The trade-off is that every save rewrites the whole file and there is no concurrent-writer protection, which is acceptable for one user.
- **Vanilla JS front-end, no build step.** The UI is served as static files, so there is no bundler or framework to maintain and the Docker image stays small. The cost is manual DOM management, which is why large playlists need care: group channel lists are populated lazily on first expand and in time-sliced batches, built hidden and revealed once, with `content-visibility: auto` on rows. This keeps sources with 200k+ channels usable.
- **Merge-based sync.** A sync never overwrites user edits. Channels are matched by URL, then `tvg-id`, then name, so rotating access tokens in the source URL do not lose ordering, renames or disabled flags. New channels are appended to the end of their group, channels missing from the source are dropped, and duplicates by URL are collapsed in favour of the customised entry.
- **Secret-token playlist URL.** IPTV players cannot log in, so the served playlist lives at `/<uuid>` and is exempt from cookie auth. The token can be regenerated at any time, which immediately invalidates the old URL.
- **Optional dashboard authentication, no session store.** Passwords are stored as salted PBKDF2-SHA256 hashes. The session cookie is an HMAC of the current credential keyed with a random per-install secret, so there is no server-side session state, and changing the password invalidates all existing cookies. Comparisons use `crypto.timingSafeEqual`, and login is rate-limited to 5 failures per IP before a 15-minute lockout (in memory, reset on restart). `ADMIN_PASSWORD` overrides the stored hash for env-driven deployments.
- **Round-tripping unknown attributes.** Attributes the app does not model (`timeshift`, `catchup`, …) are kept verbatim in `extraAttrs` and written back out, so the served playlist does not lose player-specific features.
- **Rate-limited background sync.** Automatic syncs are throttled to once per 5 minutes to avoid hammering IPTV providers; manual **Sync Now** bypasses the limit. The schedule is a cron expression run by `node-cron` in the container's timezone (`TZ`).
- **Large request bodies.** `express.json` is configured with a 300 MB limit because saving or importing a 200k-channel playlist can exceed 100 MB.
- **Testable core.** Logic with no I/O (parsing, merging, password hashing) lives in small modules separate from `server.js`, so it can be unit-tested without starting the server or touching the disk. The storage tests mock `fs`.
- **Tooling.** ESLint (flat config, `eslint:recommended` plus a few strictness rules) catches bugs and ESLint-Prettier conflicts are disabled via `eslint-config-prettier`; Prettier owns formatting (4-space indent, single quotes, 120 columns). A Husky pre-commit hook bumps the patch version, which CI uses to tag Docker images.

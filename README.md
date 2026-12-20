# SpecGen - AI-Powered Speculative Fiction Generator

> A unified Express.js application serving API backend with integrated React frontends for admin and user interfaces

## 🏗️ Architecture Overview

```mermaid
graph TB
    subgraph "Client Layer"
        Admin[Admin Interface<br/>Categories, Parameters, Settings]
        User[User Interface<br/>Content Generation & Viewing]
    end
    
    subgraph "Server Layer (:3000 dev / :8000 prod)"
        Express[Express.js Server]
        Routes[Route Modules]
        Middleware[Security & Validation]
        Services[Business Logic]
    end
    
    subgraph "Data Layer"
        SQLite[(SQLite Database<br/>Categories, Parameters,<br/>Stories text)]
        Images[(data/images<br/>Story pictures as files)]
        OpenAI[OpenAI API<br/>GPT & DALL-E]
    end
    
    Admin --> Express
    User --> Express
    Express --> Routes
    Routes --> Middleware
    Middleware --> Services
    Services --> SQLite
    Services --> Images
    Services --> OpenAI
    
    style Express fill:#e1f5fe
    style SQLite fill:#f3e5f5
    style OpenAI fill:#fff3e0
```

## 🛣️ API Routes Structure

```mermaid
graph LR
    subgraph "API Endpoints"
        Root["/api<br/>📋 Server Info"] 
        
        subgraph "Admin Management"
            AdminCat["/api/admin/categories<br/>📂 CRUD Categories"]
            AdminParam["/api/admin/parameters<br/>⚙️ CRUD Parameters"] 
            AdminSet["/api/admin/settings<br/>🔧 App Configuration"]
        end
        
        subgraph "Content Operations"
            Generate["/api/generate<br/>✨ Create Stories & Images"]
            ContentList["/api/content<br/>📄 List & Filter Content"]
            ContentItem["/api/content/:id<br/>📄 CRUD Single Content"]
            ContentSummary["/api/content/summary<br/>📊 Statistics"]
            ContentYears["/api/content/years<br/>📅 Available Years"]
        end
        
        subgraph "Image Serving"
            ImageOrig["/api/images/:id/original<br/>🖼️ Full Resolution"]
            ImageThumb["/api/images/:id/thumbnail<br/>🖼️ Thumbnail"]
            ImageSmall["/api/images/:id/medium · /tile<br/>🖼️ Phone size, square tile"]
        end
        
        subgraph "System & Health"
            Health["/api/system/health<br/>💚 System Status"]
            Ping["/api/health/ping<br/>🏓 Quick Check"]
            DbInit["/api/system/database/init<br/>🗄️ Initialize DB"]
            DbStatus["/api/system/database/status<br/>📊 DB Statistics"]
            Docs["/api/system/docs<br/>📚 API Documentation"]
        end
    end
    
    style Generate fill:#e8f5e8
    style Health fill:#fff3e0
    style AdminCat fill:#f3e5f5
```

## 📋 Complete API Reference

### Admin Management
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/admin/categories` | List all categories |
| `GET` | `/api/admin/categories/:id` | Get specific category |
| `POST` | `/api/admin/categories` | Create new category |
| `PUT` | `/api/admin/categories/:id` | Update category |
| `DELETE` | `/api/admin/categories/:id` | Delete category |
| `GET` | `/api/admin/parameters` | List parameters (filter by category) |
| `GET` | `/api/admin/parameters/:id` | Get specific parameter |
| `POST` | `/api/admin/parameters` | Create new parameter |
| `PUT` | `/api/admin/parameters/:id` | Update parameter |
| `DELETE` | `/api/admin/parameters/:id` | Delete parameter |
| `GET` | `/api/admin/settings` | Get application settings |
| `PUT` | `/api/admin/settings` | Update settings |

### Content Operations  
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/generate` | Generate new story + image |
| `GET` | `/api/content` | List content (with pagination/filters) |
| `GET` | `/api/content/summary` | Get content statistics |
| `GET` | `/api/content/years` | Get available years for filtering |
| `GET` | `/api/content/:id` | Get specific content item |
| `GET` | `/api/content/:id/image` | Get image information |
| `PUT` | `/api/content/:id` | Update content |
| `DELETE` | `/api/content/:id` | Delete content |

### Image Serving
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/images/:id/original` | Get original resolution image |
| `GET` | `/api/images/:id/thumbnail` | 640 wide JPEG thumbnail |
| `GET` | `/api/images/:id/medium` | 768 wide WebP, used on phones |
| `GET` | `/api/images/:id/tile` | 240 square WebP, used for archive tiles |

`/original` now returns a 1536 wide WebP. The untouched PNG from the image model is kept on disk (see [Data and storage](#-data-and-storage)) but is not served. Picture responses are cached by browsers for a year.

### System & Health
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api` | API information and available endpoints |
| `GET` | `/api/system/health` | Comprehensive system health check |
| `GET` | `/api/health/ping` | Simple ping for load balancers |
| `POST` | `/api/system/database/init` | Initialize database schema |
| `GET` | `/api/system/database/status` | Database statistics |
| `GET` | `/api/system/docs` | Interactive Swagger documentation |
| `GET` | `/api/system/docs.json` | OpenAPI specification |

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18.0.0
- npm >= 8.0.0

### Installation & Setup
```bash
# Clone repository
git clone https://github.com/gv-sh/sg2.git
cd sg2

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your configuration
```

### Development
```bash
# Start development server (builds React apps + starts server)
npm run dev

# Server will run on:
# - Development: http://localhost:3000
# - Production: http://localhost:8000 (or PORT env var)
```

### Production
```bash
# Build React applications
npm run build

# Start production server
npm run start
```

## 📁 Project Structure

```
sg2/
├── src/
│   ├── server/           # Express.js backend
│   │   ├── routes/       # Modular route handlers
│   │   │   ├── admin.ts     # Admin management endpoints
│   │   │   ├── content.ts   # Content & generation endpoints  
│   │   │   ├── system.ts    # Health & system endpoints
│   │   │   └── index.ts     # Route aggregation
│   │   ├── config.ts     # Configuration management
│   │   ├── middleware.ts # Validation & error handling
│   │   ├── services.ts   # Database & AI services
│   │   ├── schema.ts     # Database schema (tables, added columns)
│   │   ├── imageStore.ts # Story pictures as files: sizes, paths, writing
│   │   ├── archiveIndex.ts # Cached archive list, facts, background rebuild
│   │   ├── generationJobs.ts # Story generation jobs (story, picture, synopsis)
│   │   └── server.ts     # Main application entry
│   ├── shared/           # Shared components & utilities
│   ├── admin/            # Admin React interface
│   └── user/             # User React interface
├── scripts/              # One-off maintenance scripts (see below)
├── content/              # Plain-language content for Create Story (learning.json)
├── data/                 # Database and pictures, not in git (see below)
├── tests/                # Test suites
├── public/               # Static assets
└── build/                # Production builds
```

## ⚙️ Configuration

### Environment Setup

1. **Create environment file:**
```bash
# Copy example environment file
cp .env.example .env
```

2. **Add your OpenAI API key:**
```bash
# Edit .env file and add your API key
OPENAI_API_KEY=your_actual_openai_api_key_here
```

3. **Get OpenAI API Key:**
   - Visit [OpenAI Platform](https://platform.openai.com/api-keys)
   - Create new API key
   - Copy and paste into `.env` file

### Environment Variables

```env
# Server Configuration  
PORT=3000                           # Development port (prod: 8000)
NODE_ENV=development                # Environment: development/production/test
HOST=localhost                      # Server host

# AI Configuration (REQUIRED)
OPENAI_API_KEY=your_key_here        # OpenAI API key for GPT and DALL-E

# Database
DB_PATH=./data/specgen.db           # SQLite database path. Pictures go in an
                                    # images/ folder next to it (data/images)

# CORS & Security (Production)
ALLOWED_ORIGINS=https://yourdomain.com  # Comma-separated origins
API_BASE_URL=https://api.yourdomain.com # For Swagger docs

# Logging
LOG_LEVEL=info                      # Logging level: error/warn/info/debug
```

### Port Configuration
- **Development**: Single port 3000 (API + React apps served together)
- **Production**: Port 8000 behind nginx proxy
- **Testing**: Port 3000 with rate limiting disabled

## 🧪 Testing

```bash
# Run all tests
npm test

# Server-specific tests
npm run test:server

# Admin interface tests  
npm run test:admin

# User interface tests
npm run test:user

# Type checking
npm run type-check
npm run type-check:server
```

## 📦 Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build React applications for production |
| `npm run start` | Start production server |
| `npm test` | Run all test suites |
| `npm run lint` | Lint all source code |
| `npm run type-check` | TypeScript type checking |
| `npm run clean` | Remove node_modules, build and dist (never touches data/) |

## 🎯 Key Features

### 🤖 AI-Powered Generation
- **OpenAI** text model for stories and synopses (gpt-4o-mini at the time of writing; set in admin settings)
- **OpenAI** image model for the accompanying picture
- **Smart prompting** with cultural context for India/Global South
- **Configurable parameters** via admin interface

### 🛡️ Security & Performance
- **Rate limiting** with configurable windows
- **Request validation** with Zod schemas
- **Error handling** with detailed logging
- **CORS protection** for cross-origin requests
- **Helmet.js** security headers
- **Response compression**

### 📊 Administration
- **Category management** for story parameters
- **Parameter configuration** with validation rules
- **Content moderation** and editing capabilities
- **System health monitoring**
- **Settings management**

### 🎨 User Experience
- **Two ways to create**: Simple (a hand of cards) and Advanced (every building block)
- **Interactive content generation** with real-time feedback
- **Pictures** stored as files in four sizes, so phones and the archive load small images
- **PDF export** capabilities  
- **Responsive design** for all devices
- **3D visualizations** with Three.js

## 🧭 The public site

| Page | Address | Code |
|------|---------|------|
| Home | `/` | `src/user/pages/Landing.jsx`. On a phone: press and hold to travel to a random future (`landing/HoldToTravel.jsx`) |
| Create Story | `/parameters` | `src/user/pages/CreateStory.jsx`, with Simple mode in `create/SimpleDeck.jsx` |
| Story | `/story?id=…` | Story text, picture, and the choices that made it |
| Archive | `/library` | Desktop: grid and galaxy views. Phone: a photo-gallery mosaic you scroll through time (`archive/ArchivePhone.jsx`) |
| About | `/about` | `src/user/pages/About.jsx`; the "did you know" questions are in `about/questions.json` |

### Create Story: Simple and Advanced
The header of Create ("Make a future in 2089", the year timeline) is the same in both modes. A switch next to **Take the tour** changes mode. Simple is the default; the choice is remembered for the browser session (`specgen-create-mode` in sessionStorage).

**Simple: a table of picture cards** (`create/SimpleDeck.jsx`), made with 12 to 16 year olds and kiosks in mind
- Six cards are dealt **face up**, one per layer (Environment, Society, Economics, Politics, Legal, Technology), laid out as a table, three across. Each card is one building block: its question over a small **scene drawn in code**.
- **Which blocks can be cards:** blocks with a plain-language `question` and named answers (options, or slider words). A layer with no written questions yet deals its blocks that have named answers.
- **Tap a card** and it opens larger in place. **Tap an answer** (pick-one blocks) or **set the slider** (range blocks; tap or drag), and it is kept: the meaning shows, the scene moves to the answer, and after a moment the next unanswered card opens. No Keep button.
- **Shuffle** (top right of the open card, or the small ↻ on an unanswered card) deals another card from the same layer. Each layer is a shuffled deck: every card comes up once before any repeats. The new question arrives like the phone home page's quantum odometer (`create/QuantumText.jsx`) while the scene flickers.
- Answered cards show the answer and its meaning on the table.
- **Deal another card** adds up to 3 extra cards, from any layer or a chosen one. Extra cards can be removed from their open card.
- When every card is answered: **How should the story feel?** (the Tone & Mood block, optional) and **Write my story**. The small Write button at the top works from the first answer; unanswered cards are left for the story to decide.
- Answered cards (and the mood) become the selected building blocks, so generation is the same as in Advanced.

**Card scenes** (`create/scenes.js`, drawn on a canvas by `create/Scene.jsx`)
- Each building block maps to a scene type and a subject in `SCENES` in `scenes.js`. The chosen answer becomes a level from 0 to 1; the scene eases to it in about half a second, then idles with slow motion (trees sway, specks drift, eyes blink). Positions come from a seed, so each deal looks a little different. With reduced motion turned on, scenes change without moving.
- Every building block has a scene. Scene types: **grow**, **fill**, **crowd**, **symbol** (a small picture per answer, drawn from the `GLYPH` pieces), **weather**, **gather**, **stack**, **network**, **flow**, **light**, **veil**, **wall**, **pulse**, **ripple**, **balance**, **ink**, **orbit**, **skyline**. A block missing from `SCENES` falls back to **ambient**, a soft glow in its layer's colour.
- To give a new block a scene, add an entry to `SCENES` (type, subject, and `inv` if the picture should grow towards the first answer). A new kind of picture means a new subject in that type's draw function, or new `GLYPH` pieces for symbol scenes.

**Advanced** is the full builder: layers on the left, building blocks in the middle, your world (up to 6 blocks) on the right, and How it's told above Generate.

**Take the tour** (`src/shared/components/user/GuidedTour.jsx`) runs a 7-step tour for whichever mode is on screen. Steps point at elements marked with `data-tour="…"`.

On a phone, Create shows a "needs a bigger screen" note instead of either mode.

## 💾 Data and storage

Everything the site creates lives in `data/` (gitignored). On the server that is `/home/ubuntu/sg2/data/`.

```
data/
├── specgen.db                  # SQLite: layers, building blocks, settings, story text
└── images/
    ├── master/<story id>.png   # original picture from the image model, untouched
    └── <story id>/
        ├── full.webp           # 1536 wide, story page        -> /api/images/<id>/original
        ├── medium.webp         # 768 wide, phones             -> /api/images/<id>/medium
        ├── tile.webp           # 240 square, archive tiles    -> /api/images/<id>/tile
        └── thumb.jpg           # 640 wide                     -> /api/images/<id>/thumbnail
```

- The database holds text only and is small (about 1 MB for 240 stories). The pictures are about 2.3 MB per story, most of it the PNG master.
- `generated_content.image_file` holds the story id once its picture files exist. The server checks the files, not this column, when serving a picture.
- **A full backup is the database plus `data/images`.** Neither is enough alone. `./backup-database.sh backup` and the deploy script do both (see DEPLOYMENT.md).
- To make the smaller sizes again, for example after changing a size, re-run `writeImageFiles()` from `src/server/imageStore.ts` on each master. The masters are why this is possible, so never delete `images/master`.

### How a new story is saved
1. `generationJobs.ts` writes the story text to `generated_content`.
2. The picture comes back from the image model. `attachImage()` in `services.ts` writes the master and the four sizes to `data/images`, then sets `image_file`.
3. A synopsis (up to 35 words) is generated and saved to `synopsis`.
4. The cached archive list (`archiveIndex.ts`) notices the change and rebuilds in the background.

### Older databases
Before Dec 2026, pictures were stored inside the database (`image_blob`, `image_thumbnail`). Those columns still exist so an old copy can be opened, and the server still serves pictures from them for any story without files. `scripts/move-images-to-files.ts` moves them out (below).

### Schema changes (Dec 2026)
| Table | Column / index | Purpose |
|-------|----------------|---------|
| `categories` | `summary` | One-line description of a layer on Create Story |
| `parameters` | `question`, `today` | Plain-language question for a building block, and where the world is today |
| `generated_content` | `synopsis` | Up to 35 words, shown on archive cards and the phone home page |
| `generated_content` | `image_file` | Set to the story id once its picture files are written |
| `generated_content` | `image_blob`, `image_thumbnail` | Old: now empty. Kept so older copies still open |
| index | `idx_content_synopsis` | Archive change check without reading whole rows |
| index | `idx_content_has_picture` | Same, for "has a picture" (database or file) |

Option meanings are stored in each parameter's existing `parameter_values` JSON, and slider words and end labels in its `parameter_config` JSON. Both are written by `scripts/apply-content.ts`; no new columns were needed for them.

## 🧰 Maintenance scripts

All live in `scripts/`, run with `npx tsx`, and read `DB_PATH`. On the server run them from `~/sg2`. Each has `--dry-run`, backs up the database next to itself before writing (`<db>.before-<name>-<time>`), and is safe to run again. Delete those backups once you are happy, they are full copies.

| Script | What it does |
|--------|--------------|
| `move-images-to-files.ts` | One-time: moves pictures out of the database into `data/images`. Run without flags to write the files, check the site, back up `data/images`, then `--clear` to empty the database copies and shrink the file. Done on the live server on 10 Dec 2026. |
| `write-synopses.ts` | Writes a synopsis for every story without one. New stories get one automatically. Needs the OpenAI key. `--limit N` to try a few. |
| `merge-duplicate-blocks.ts` | One-time (Dec 2026): folds the second Economic Ideology block into the first (adding Mixed and Post-Scarcity) and renames Legal's Moral Basis to Legal Approach. Run before `apply-content.ts`. |
| `apply-content.ts <file>` | Loads plain-language layer summaries, building-block questions and option meanings from `content/learning.json`. Only what the file mentions changes. |

Long runs on the server: use `nohup ... > run.log 2>&1 &` and `tail -f run.log`, so a dropped connection does not stop the script.

## 🔧 Development

### Database Schema
SQLite, defined in `src/server/schema.ts`. Main tables:
- **categories**: the layers on Create Story
- **parameters**: the building blocks inside each layer
- **generated_content**: stories, with their choices, year, synopsis and picture reference
- **settings**: application configuration (models, prompts)

Columns added after the first release are listed in `ADDED_COLUMNS` in `schema.ts`. The server adds any that are missing when it starts, so an older database keeps working without a manual migration. See [Schema changes](#schema-changes-dec-2026) for what was added and why.

### API Documentation
Interactive API documentation is available at `/api/system/docs` when the server is running.

### Code Organization
- **Routes** - Modular endpoint handlers in `/src/server/routes/`
- **Services** - Business logic in `/src/server/services.ts`
- **Validation** - Zod schemas in `/src/server/middleware.ts`
- **Configuration** - Centralized config in `/src/server/config.ts`

## 🚀 Deployment

### With Nginx (Recommended)
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    location / {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Environment Setup
1. Set `NODE_ENV=production`
2. Configure `ALLOWED_ORIGINS` for CORS
3. Set `API_BASE_URL` for documentation
4. Use `PORT=8000` or custom port
5. Start with `npm run start`

## 📝 License

ISC

## 🔗 Links

- **Repository**: https://github.com/gv-sh/sg2
- **Issues**: https://github.com/gv-sh/sg2/issues
- **API Docs**: Available at `/api/system/docs` when server is running

---

**Previous repositories** (archived):
- https://github.com/gv-sh/specgen-server  
- https://github.com/gv-sh/specgen-admin
- https://github.com/gv-sh/specgen-user
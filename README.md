# CampusCart Backend

A RESTful API for a campus marketplace application built with Node.js, Express, and MongoDB.

## Core Features

| Feature | Description |
|---|---|
| **Listings** | Create, browse, search, update, and delete marketplace listings |
| **Messaging** | Buyer ↔ seller conversations scoped to a listing |
| **Offers** | Buyers submit price offers; sellers accept or decline |

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB (via Mongoose)
- **Auth**: JWT (jsonwebtoken) + bcryptjs

---

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env and fill in MONGO_URI and JWT_SECRET
```

### 3. Run locally
```bash
npm start
# Server starts on http://localhost:3000
```

---

## Deploying to Render (free tier)

1. Push this folder to a GitHub repo.
2. Go to [render.com](https://render.com) → New → Web Service → connect your repo.
3. Set **Build Command**: `npm install`
4. Set **Start Command**: `node server.js`
5. Add environment variables in the Render dashboard:
   - `MONGO_URI` — your MongoDB Atlas connection string
   - `JWT_SECRET` — any long random string
6. Deploy. Render gives you a public URL like `https://campuscart-api.onrender.com`.
7. Update the `base_url` variable in `postman_collection.json` to your Render URL.

---

## API Overview

### Auth
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | No | Register new user |
| POST | `/api/auth/login` | No | Login, returns JWT |
| GET | `/api/auth/me` | Yes | Get current user profile |

### Listings (Feature 1)
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/listings` | Yes | Create a listing |
| GET | `/api/listings` | No | Browse all active listings (supports `?search=`, `?category=`, `?maxPrice=`) |
| GET | `/api/listings/:id` | No | Get a single listing |
| PUT | `/api/listings/:id` | Yes (seller only) | Update listing |
| DELETE | `/api/listings/:id` | Yes (seller only) | Delete listing |
| GET | `/api/listings/user/me` | Yes | Get your own listings |

### Messaging (Feature 2)
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/messages` | Yes | Send a message about a listing |
| GET | `/api/messages/listing/:listingId` | Yes | Get conversation thread (`?with=<userId>`) |
| GET | `/api/messages/inbox` | Yes | Get inbox summary (all conversations) |
| DELETE | `/api/messages/:id` | Yes (sender only) | Delete a message |

### Offers (Feature 3)
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/offers` | Yes (buyer only) | Submit a price offer |
| GET | `/api/offers/listing/:listingId` | Yes (seller only) | View all offers on a listing |
| GET | `/api/offers/my` | Yes | View your submitted offers |
| GET | `/api/offers/:id` | Yes (buyer or seller) | Get a single offer |
| PATCH | `/api/offers/:id/status` | Yes | Accept/decline (seller) or withdraw (buyer) |

---

## Seed Data

The `/seed` directory contains JSON files you can import into MongoDB Atlas:

```
seed/users.json     – 3 sample users (password for all: password123)
seed/listings.json  – 3 sample listings
seed/messages.json  – 2 sample messages
seed/offers.json    – 2 sample offers
```

To import via mongoimport:
```bash
mongoimport --uri "<MONGO_URI>" --collection users    --file seed/users.json    --jsonArray
mongoimport --uri "<MONGO_URI>" --collection listings --file seed/listings.json --jsonArray
mongoimport --uri "<MONGO_URI>" --collection messages --file seed/messages.json --jsonArray
mongoimport --uri "<MONGO_URI>" --collection offers   --file seed/offers.json   --jsonArray
```

---

## Security Notes

- Passwords are hashed with bcrypt (cost factor 10).
- JWT tokens expire in 24 hours.
- All protected routes verify the token via the `middleware/auth.js` middleware.
- Sellers can only modify/delete their own listings and offers.
- Buyers cannot offer on their own listings.
- Email inputs are sanitised (lowercased, trimmed, regex-validated).
- Search queries escape regex special characters to prevent ReDoS.

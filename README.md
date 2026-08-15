# Railway Ticket Booking System

A full-stack railway reservation platform with a **Spring Boot REST API** and a **React (Vite) web client**. Users can register, search trains by route, and book tickets. Administrators manage the train schedule and view all bookings across the platform.

The backend is designed for read-heavy traffic: train search results are cached in **Redis**, and concurrent seat booking is handled safely with **JPA optimistic locking**. Authentication is **stateless JWT** with role-based access control.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Data Model](#data-model)
- [Core Flows](#core-flows)
  - [Authentication](#authentication)
  - [Train Search & Caching](#train-search--caching)
  - [Ticket Booking & Concurrency](#ticket-booking--concurrency)
- [API Reference](#api-reference)
- [Frontend Application](#frontend-application)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Security Notes](#security-notes)
- [Design Decisions & Trade-offs](#design-decisions--trade-offs)

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend** | Spring Boot 4.1, Java 21 |
| **Persistence** | Spring Data JPA, Hibernate, MySQL |
| **Caching** | Spring Cache + Redis |
| **Security** | Spring Security, JJWT (HS256) |
| **Frontend** | React 18, Vite 5, React Router 6, Axios |
| **Build** | Maven (backend), npm (frontend) |
| **Utilities** | Lombok |

---

## System Architecture

The application follows a classic **three-tier, layered architecture**: the React SPA talks to REST controllers, which delegate to services and JPA repositories backed by MySQL. Redis sits alongside as a read-through cache for train searches.

```mermaid
flowchart TB
    subgraph Client["Browser (React SPA)"]
        UI[Pages & Components]
        AuthCtx[AuthContext + localStorage]
        API[Axios Client]
    end

    subgraph Backend["Spring Boot API :8080"]
        SC[SecurityConfig + JwtAuthFilter]
        PC[Public_Login Controller]
        AC[admin_train_controller]
        US[User_login / CustomUserDetailsService]
        TS[Train_services]
        TBS[Ticket_booking_service]
        JWT[JwtService]
    end

    subgraph Data["Data Stores"]
        MySQL[(MySQL — Users, Trains, Tickets)]
        Redis[(Redis — Train search cache)]
    end

    UI --> AuthCtx
    UI --> API
    API -->|"/public/*, /admin/*"| SC
    SC --> PC
    SC --> AC
    PC --> US
    PC --> TS
    PC --> TBS
    PC --> JWT
    AC --> TS
    AC --> TBS
    US --> MySQL
    TS --> MySQL
    TS --> Redis
    TBS --> MySQL
    US --> Redis
```

### Request lifecycle (authenticated admin call)

1. The browser sends `Authorization: Bearer <JWT>`.
2. `JwtAuthFilter` parses the token, loads the user via `CustomUserDetailsService`, and sets the Spring Security context.
3. `SecurityConfig` enforces route rules: `/public/**` is open; `/admin/**` requires `ROLE_ADMIN`.
4. The controller invokes the appropriate service, which reads/writes MySQL (and Redis where cached).

---

## Project Structure

```
Railway_Ticket_Booking/
├── pom.xml                          # Maven dependencies & build
├── src/main/java/com/example/Railway_Ticket_Booking/
│   ├── RailwayTicketBookingApplication.java
│   ├── Configuration/
│   │   ├── SecurityConfig.java      # JWT filter chain, RBAC rules
│   │   ├── JwtAuthFilter.java       # Bearer token extraction & validation
│   │   └── RedisConfiguration.java  # Cache manager, TTL (1 min default)
│   ├── Controller/
│   │   ├── Public_Login.java        # /public/* — auth, search, booking
│   │   └── admin_train_controller.java  # /admin/* — train & ticket admin
│   ├── Services/
│   │   ├── User_login.java          # Registration (BCrypt passwords)
│   │   ├── CustomUserDetailsService.java
│   │   ├── JwtService.java          # Token generation & validation
│   │   ├── Train_services.java      # CRUD + cached search
│   │   └── Ticket_booking_service.java  # Booking + optimistic locking
│   ├── Entity/                      # JPA entities (User__, Train, Ticket_booking)
│   ├── Repos/                       # Spring Data JPA repositories
│   └── DTO/                         # Request/response transfer objects
├── src/main/resources/
│   └── application.properties       # DB, Redis, JPA settings
└── frontend/
    ├── package.json
    ├── vite.config.js               # Dev proxy → localhost:8080
    └── src/
        ├── App.jsx                  # Routes
        ├── api/client.js            # Axios + JWT interceptor
        ├── context/AuthContext.jsx  # Login state, token decode
        ├── components/              # Navbar, ProtectedRoute, Alert
        └── pages/                   # Login, Register, Dashboard, Search, Book, Admin
```

---

## Data Model

```mermaid
erDiagram
    Users ||--o{ Tickets : "books"
    Trains ||--o{ Tickets : "has"

    Users {
        bigint id PK
        string username UK
        string password
        string email
        string phone
        time createAt
        string role
    }

    Trains {
        bigint id PK
        string trainNumber UK
        string trainName
        bigint version "optimistic lock"
        string source
        string destination
        time departureTime
        time arrivalTime
        int totalSeats
        int availableSeats
    }

    Tickets {
        bigint id PK
        string pnr UK
        bigint user_id FK
        bigint train_id FK
        string passengerName
        int passengerAge
        date journeyDate
        enum status "CONFIRMED | CANCELLED"
        datetime bookingDate
    }
```

| Entity | Table | Notes |
|--------|-------|-------|
| `User__` | `Users` | Passwords stored BCrypt-hashed. New registrations get `ROLE_CLIENT`. |
| `Train` | `Trains` | `@Version` column enables optimistic locking on seat updates. |
| `Ticket_booking` | `Tickets` | 10-character uppercase PNR generated from UUID. |

---

## Core Flows

### Authentication

Registration and login are exposed under `/public`. All other routes that require a token rely on the JWT filter.

```mermaid
sequenceDiagram
    participant U as User
    participant F as React App
    participant A as /public/login
    participant J as JwtService

    U->>F: Enter credentials
    F->>A: POST { username, password }
    A->>A: AuthenticationManager validates (BCrypt)
    A->>J: generateToken(username, role, userId)
    J-->>F: JWT string (10h expiry)
    F->>F: Store token in localStorage (rb_token)
    F->>F: Decode claims → username, role, userId
```

**JWT claims:** `sub` (username), `role` (`ROLE_CLIENT` or `ROLE_ADMIN`), `userId` (numeric ID for booking).

**Roles:**

| Role | Capabilities |
|------|--------------|
| `ROLE_CLIENT` | Search trains, book tickets, access dashboard |
| `ROLE_ADMIN` | Everything above + create trains, view all trains/tickets |

> **Creating an admin:** Registration always assigns `ROLE_CLIENT`. To bootstrap an admin, insert or update a user row in MySQL with `role = 'ROLE_ADMIN'` and a BCrypt-encoded password.

### Train Search & Caching

Train search is a **read-heavy** operation. Results for a given `{source}-{destination}` pair are cached in Redis.

- **`@Cacheable(value = "Train", key = "#train.source + '-' + #train.destination")`** — first search hits MySQL; subsequent searches within the TTL return from Redis.
- **`@CacheEvict` on `createTrain`** — invalidates cache entries when an admin adds a train so stale schedules are not served.
- Default cache TTL is **1 minute** (`RedisConfiguration`).

When a cache miss occurs, the service logs `"Fetching data from the slow SQL Database..."` to stdout — useful when verifying cache behavior locally.

### Ticket Booking & Concurrency

Booking decrements `availableSeats` on the `Train` row and creates a `Ticket_booking` record inside a single `@Transactional` block.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Ticket_booking_service
    participant DB as MySQL

    C->>S: POST /public/bookTicket
    S->>DB: Load Train by trainId
    alt availableSeats <= 0
        S-->>C: 500 — fully booked
    else seats available
        S->>DB: Decrement seats, saveAndFlush (version check)
        alt Optimistic lock conflict
            S-->>C: 500 — seat taken by another user
        else success
            S->>DB: Insert Ticket (PNR, CONFIRMED)
            S-->>C: TicketResponseDto
        end
    end
```

The `Train.version` field (JPA `@Version`) ensures that if two users book the last seat simultaneously, one transaction succeeds and the other receives an `ObjectOptimisticLockingFailureException`, surfaced as a user-friendly error message.

---

## API Reference

Base URL: `http://localhost:8080`

### Public endpoints (no token required)

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/public/register` | Create a new client account |
| `POST` | `/public/login` | Authenticate; returns JWT string |
| `POST` | `/public/getTrain` | Search trains by source & destination (cached) |
| `POST` | `/public/bookTicket` | Book one seat on a train |

#### Register

```json
POST /public/register
{
  "username": "johndoe",
  "password": "securepassword",
  "email": "john@example.com",
  "phone": "1234567890"
}
```

Response: `{ "id": 1, "username": "johndoe" }`

#### Login

```json
POST /public/login
{
  "username": "johndoe",
  "password": "securepassword"
}
```

Response: `"eyJhbGciOiJIUzI1NiIs..."` (raw JWT string)

#### Search trains

```json
POST /public/getTrain
{
  "source": "New York",
  "destination": "Boston"
}
```

Response: array of train objects with `id`, `trainNumber`, `trainName`, `departureTime`, `arrivalTime`, `availableSeats`.

#### Book ticket

```json
POST /public/bookTicket
{
  "userId": 1,
  "trainId": 1,
  "passengerName": "John Doe",
  "age": 30,
  "startDate": "2026-06-25"
}
```

Response: `{ "pnr", "trainName", "passengerName", "source", "destination", "startDate", "status" }`

### Admin endpoints (JWT + `ROLE_ADMIN` required)

Include header: `Authorization: Bearer <token>`

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/admin/createTrain` | Add a new train to the schedule |
| `POST` | `/admin/getTrain` | Search trains (same as public, but authenticated) |
| `GET` | `/admin/allTrains` | List every train |
| `GET` | `/admin/allTickets` | List every booking |

#### Create train

```json
POST /admin/createTrain
{
  "trainNumber": "EXP123",
  "trainName": "Express 123",
  "source": "New York",
  "destination": "Boston",
  "departureTime": "08:00:00",
  "arrivalTime": "12:00:00",
  "totalSeats": 100
}
```

---

## Frontend Application

The React client lives in `frontend/` and runs on **http://localhost:5173** during development. Vite proxies `/public` and `/admin` requests to the Spring Boot backend on port 8080, avoiding CORS issues in local dev.

### Routes

| Path | Access | Purpose |
|------|--------|---------|
| `/` | Public | Redirects to `/dashboard` or `/login` |
| `/login` | Public | Sign in |
| `/register` | Public | Create account |
| `/dashboard` | Authenticated | Home hub with quick links |
| `/search` | Authenticated | Search trains by route |
| `/book` | Authenticated | Book a ticket (train ID pre-filled from search) |
| `/admin` | Admin only | Manage trains and view all tickets |

### Auth state

- JWT stored in `localStorage` under `rb_token`.
- `AuthContext` decodes the token with `jwt-decode` to extract `sub`, `role`, and `userId`.
- `ProtectedRoute` guards authenticated pages; `adminOnly` routes redirect non-admins to the dashboard.
- Axios interceptors attach the Bearer token to every request and clear storage on `401` responses.

### User journey

1. **Register** → redirect to login.
2. **Login** → land on dashboard.
3. **Search Trains** → pick a route → click **Book** on a result (passes `trainId` via router state).
4. **Book Ticket** → fill passenger details → receive PNR confirmation card.
5. **Admin Panel** (admins only) → view all trains/tickets or add a new train.

See also: [`frontend/README.md`](frontend/README.md) for frontend-specific setup notes.

---

## Getting Started

### Prerequisites

- **Java 21**
- **Maven 3.9+**
- **Node.js 18+** and npm
- **MySQL 8** running on port 3306
- **Redis** (local instance or cloud-hosted)

### 1. Database setup

Create the MySQL database (Hibernate will create tables on first run with `ddl-auto=update`):

```sql
CREATE DATABASE Railways;
```

### 2. Backend

```bash
# From project root
./mvnw spring-boot:run
```

The API starts on **http://localhost:8080**.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

### 4. Smoke test

1. Register a user at `/register`.
2. Log in at `/login`.
3. (Optional) Promote the user to admin in MySQL: `UPDATE Users SET role = 'ROLE_ADMIN' WHERE username = 'johndoe';`
4. As admin, create a train via `/admin` → **Add Train**.
5. Search for the route at `/search` and book a ticket.

---

## Configuration

Edit `src/main/resources/application.properties` (or override with environment variables):

```properties
# Application
spring.application.name=Railway_Ticket_Booking
server.port=8080

# MySQL
spring.datasource.url=jdbc:mysql://localhost:3306/Railways
spring.datasource.username=root
spring.datasource.password=YOUR_MYSQL_PASSWORD
spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=true

# Redis caching
spring.cache.type=redis
spring.data.redis.host=localhost
spring.data.redis.port=6379
spring.data.redis.password=YOUR_REDIS_PASSWORD
```

> **Recommendation:** Do not commit real credentials. Use environment variables or a local-only `application-local.properties` (gitignored) for secrets.

---

## Security Notes

| Topic | Current behavior | Recommendation for production |
|-------|------------------|-------------------------------|
| JWT secret | Hardcoded in `JwtService` | Externalize via env var / secrets manager |
| Redis credentials | In `application.properties` | Use env vars; rotate if exposed |
| Public booking/search | `/public/bookTicket` and `/public/getTrain` require no auth | Consider requiring JWT for booking to tie tickets to authenticated users server-side |
| CSRF | Disabled (stateless API) | Acceptable for token-based SPA; enable if using cookies |
| Password storage | BCrypt via `BCryptPasswordEncoder` | Good — keep as-is |
| Admin bootstrap | Manual DB update | Add a secure seed script or admin-only registration |

---

## Design Decisions & Trade-offs

**Stateless JWT over sessions** — Scales horizontally without server-side session storage. Trade-off: tokens cannot be revoked until expiry without a blocklist.

**Optimistic locking over pessimistic locks** — Better throughput under normal load; under extreme contention on the last seat, one client gets a retry message instead of blocking.

**Redis cache with short TTL (1 min)** — Balances freshness and performance. Train schedules change infrequently, so a longer TTL with explicit eviction on writes would also work.

**Public endpoints for search and booking** — Simplifies the frontend and allows unauthenticated API testing. In production, booking should likely require authentication so `userId` is derived from the token rather than trusted from the request body.

**Monolithic deployment** — Backend and frontend are separate projects but deploy independently. The frontend builds to static assets (`npm run build`) that can be served by any static host or proxied through the Spring Boot app.

---

## License

This project is provided as-is for educational and portfolio use. Add a license file if you plan to open-source it.

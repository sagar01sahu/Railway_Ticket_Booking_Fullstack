# Railway Ticket Booking System

A full-stack railway ticket booking application with a **Spring Boot REST API** backend and a **React (Vite)** frontend. Supports JWT-based authentication, role-based access control (client vs admin), optimistic locking to prevent double-booking, and Redis caching for fast train search.

---

## 🏗️ Tech Stack

**Backend**
- Java 17+, Spring Boot 3.x
- Spring Security + JJWT (JSON Web Tokens)
- Spring Data JPA / Hibernate
- MySQL
- Redis (caching)
- Lombok

**Frontend**
- React 18 + Vite
- React Router v6
- Axios
- jwt-decode

---

## 📁 Project Structure

```
railway-ticket-booking/
├── backend/                # Spring Boot application
│   └── src/main/java/com/example/Railway_Ticket_Booking/
│       ├── Configuration/  # Security config, JWT filter
│       ├── Controller/     # REST controllers (public + admin)
│       ├── DTO/            # Request/response DTOs
│       ├── Entity/         # JPA entities
│       ├── Repos/          # Spring Data repositories
│       └── Services/       # Business logic
└── frontend/                # React + Vite client
    └── src/
        ├── api/             # Axios client with JWT interceptor
        ├── context/         # AuthContext (login/register/session state)
        ├── components/      # Navbar, ProtectedRoute, Alert
        └── pages/           # Login, Register, Dashboard, Search, Book, Admin
```

---

## 🚀 Getting Started

### Prerequisites
- Java 17+
- Node.js 18+
- MySQL running locally (or update the connection string)
- Redis instance (local or cloud)

### 1. Backend Setup

```bash
cd backend
```

Configure `src/main/resources/application.properties`:

```properties
server.port=8080

spring.datasource.url=jdbc:mysql://localhost:3306/railway_db
spring.datasource.username=root
spring.datasource.password=your_mysql_password
spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=true

spring.cache.type=redis
spring.data.redis.host=your-redis-host
spring.data.redis.port=6379
spring.data.redis.username=default
spring.data.redis.password=your_redis_password
```

Run it:

```bash
mvn spring-boot:run
```

Backend starts on `http://localhost:8080`.

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend starts on `http://localhost:5173` and proxies `/public` and `/admin` API calls to the backend.

---

## 🔐 Authentication & Roles

- New registrations default to `ROLE_CLIENT`.
- To create an admin account, register normally, then promote it directly in MySQL:
  ```sql
  UPDATE Users SET role = 'ROLE_ADMIN' WHERE username = 'your_username';
  ```
- On login, the JWT includes `sub` (username), `role`, and `userId` as claims, so the frontend can route/gate features without extra API calls.

---

## 📡 API Reference

### Public (no token required)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/public/register` | Create a new account (`ROLE_CLIENT`) |
| POST | `/public/login` | Authenticate, returns a JWT string |
| POST | `/public/getTrain` | Search trains by source/destination |
| POST | `/public/bookTicket` | Book a ticket (requires `userId`, `trainId`) |

### Admin (JWT + `ROLE_ADMIN` required)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/admin/createTrain` | Add a new train to the schedule |
| POST | `/admin/getTrain` | Search trains (admin variant) |
| GET | `/admin/allTrains` | List all trains |
| GET | `/admin/allTickets` | List every booked ticket |

All authenticated requests must include:
```
Authorization: Bearer <token>
```

---

## ⚙️ Key Engineering Decisions

**Optimistic locking (concurrency safety)**
`Train` uses JPA's `@Version` field. If two users try to book the last seat at the same time, the second transaction fails with `ObjectOptimisticLockingFailureException`, which is caught and returned as a clean error instead of corrupting seat counts.

**Redis caching**
Train searches (`/public/getTrain`) are cached per source/destination pair with `@Cacheable`. Adding a train evicts the relevant cache entries with `@CacheEvict`, keeping search results consistent.

**Stateless JWT auth**
No server-side sessions. `JwtAuthFilter` validates the token on every request and populates the Spring Security context; `SecurityConfig` restricts `/admin/**` to `ROLE_ADMIN`.

---

## 🧪 Manual Test Flow

1. Register two users; promote one to `ROLE_ADMIN` in MySQL.
2. Log in as admin → create 2–3 trains on the same route.
3. Log in as the client user → search that route → book a ticket → confirm PNR is returned and available seats decrement.
4. Log in as admin → check **Admin → Tickets** to confirm the booking is visible platform-wide.
5. Try hitting an `/admin/**` endpoint as the client user → should get `403 Forbidden`, confirming RBAC works.

---

## 📌 Known Limitations / Next Steps

- No endpoint to update/cancel a booking (only create + list).
- No pagination on `/admin/allTickets` or `/admin/allTrains`.
- No global `@ControllerAdvice` exception handler yet — errors currently surface as generic Spring 500s with the exception message; a proper `@ExceptionHandler` layer would return cleaner, consistent error responses.
- No Swagger/OpenAPI docs generated yet.
- No automated tests.

---

## 📄 License

This project was built as part of a backend developer internship assignment.

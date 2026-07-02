# Railway Booking — Frontend

React + Vite client for the Railway Ticket Booking Spring Boot API.

## Setup

```bash
npm install
npm run dev
```

Runs on `http://localhost:5173`, proxying `/public` and `/admin` to `http://localhost:8080`.

## Pages

- `/login`, `/register` — auth
- `/dashboard` — landing page after login
- `/search` — search trains by source/destination
- `/book` — book a ticket (needs `userId`, see gap below)
- `/admin` — admin-only: create trains, view all trains, view all tickets

## Two backend gaps this frontend depends on

1. **No way to get the logged-in user's `id` after login.**
   `/public/login` returns only a JWT string, and `UserResponseDto` (with `id`) is
   only returned from `/public/register`. Booking requires a numeric `userId`.

   Simplest fix — add to `JwtService`:
   ```java
   public String generateToken(String userName, String role, Long userId) {
       Map<String, Object> claims = new HashMap<>();
       claims.put("role", role);
       claims.put("userId", userId);
       return createToken(claims, userName);
   }
   ```
   and update the `/public/login` call in `Public_Login` to pass the user's role and id
   (fetch the `User__` via `User_details` after `authenticationManager.authenticate(...)`
   succeeds). The frontend already decodes `role` and will pick up `userId` too once
   it's in the claims — update `AuthContext.jsx` to read `decoded.userId` if you go this
   route instead of adding a `/public/me` endpoint.

2. **`Train_response_dto` doesn't include the train's `id`**, only `trainNumber`.
   `bookTicket` needs `trainId`. Either add `id` to `Train_response_dto` and map it in
   `Train_services.getTrain(...)`, or add a lookup-by-trainNumber endpoint. Until then,
   the booking form takes `Train ID` as manual input.

Until #1 is fixed, the app decodes `role` from the JWT (falls back to `ROLE_CLIENT`)
and tries `/public/me` for the id, which will silently fail if that endpoint doesn't exist.

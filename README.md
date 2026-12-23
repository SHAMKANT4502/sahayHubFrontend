# SahayHubClient

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

## Authentication

Users log in with their phone number and a 6-digit OTP. In development, the OTP is printed in the backend terminal, because real SMS is not set up yet.

### Protected pages
| Page | Who can open it |
|---|---|
| `/login` | Visitors only (logged-in users are sent to Home) |
| `/account` | Any logged-in user |
| `/admin` | Users with the `ADMIN` role |

Visitors who open a protected page are sent to `/login`, and returned to that page after logging in. Users without the right role are sent to `/forbidden`. Page guards are only a convenience. The backend checks the token and role on every request.

### Tokens
- The **access token** (short-lived) is kept in memory only.
- The **refresh token** is saved in `localStorage`, so a page reload keeps the user logged in.
- The HTTP interceptor adds the access token to requests for **our API only**, never to other websites, and skips `/auth/...` endpoints.
- When the API answers `401` with the code `TOKEN_EXPIRED`, the interceptor refreshes the session **once** and retries the request. Requests that expire together share a single refresh call. If the refresh fails, the user is logged out and sent to `/login`.

### Running the tests
```
ng test
```

## Profile

New users log in with only a phone number, so they start with the placeholder name "SahayHub User" and an incomplete profile. They must add a real name before using the app's features.

### Flow
1. A new user verifies their OTP and is sent to `/complete-profile`.
2. They enter their full name (2 to 60 characters; letters in any language, spaces, dots, hyphens and apostrophes).
3. After saving, they continue to the page they originally wanted.
4. On later logins, users with a completed profile go straight to that page.

### Rules
- `/account` and all future feature pages need a completed profile. Anyone with an incomplete profile is redirected to `/complete-profile`, then returned to the page they asked for.
- The navbar shows a "Complete profile" button until the profile is done, and then shows the user's name.
- Users can change their name later by opening `/complete-profile` again.
- Only the name can be changed. The backend rejects any attempt to change role, phone number or other fields. The form validation in the browser is for convenience only, and the backend validates the name again.
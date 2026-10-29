# Roles (admin / user) with Clerk

## 1. Make a user admin
Clerk Dashboard -> Users -> select user -> **Public metadata** -> save:

```json
{ "role": "admin" }
```
Users without this are normal users (go to `/dashboard`).

## 2. (Recommended) put role in the session token
Clerk Dashboard -> **Sessions** -> **Customize session token** -> Claims:

```json
{ "metadata": "{{user.public_metadata}}" }
```
Without this, proxy.ts still works (it calls Clerk API to read the role), just slower.
After changing metadata, sign out and sign in again so the token refreshes.

## Routing
- admin signs in -> `/dashboard` -> auto redirect to `/admin/dashboard`
- user signs in  -> `/dashboard`
- user opens `/admin/*` -> redirected to `/dashboard`
- admin opens user pages -> redirected to `/admin/dashboard`
- signed out -> `/sign-in`

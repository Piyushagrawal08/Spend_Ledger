# Email templates

The only two emails SpendLedger sends. Paste each file's HTML (below the
comment) into **Supabase → Authentication → Emails → Templates**:

| File | Supabase template | Link lands on |
|---|---|---|
| `confirm-signup.html` | Confirm signup | `/auth/confirm` → signed in → `/` |
| `reset-password.html` | Reset password | `/auth/confirm` → `/reset-password` |

Both links carry a `token_hash` that `/auth/confirm` verifies on the server,
so they work in any browser or device. The Magic Link template is unused:
sign-in is email + password only.

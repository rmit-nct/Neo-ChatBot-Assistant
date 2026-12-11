"""Create admin accounts in Supabase Auth and register them in public.admins.

Usage (from backend/):
    uv run python -m scripts.add_admins "minh@example.com:Truong Kiem Minh" other@example.com
    uv run python -m scripts.add_admins --env ../.env.hosted --invite a@example.com

Default: creates each user with a random temporary password (email already confirmed) and
prints it once, so the leader can send it privately. Supabase's built-in email service only
sends a few emails per hour, so this avoids hitting that limit.
--invite: sends a Supabase invite email instead (subject to that limit).

Users that already exist are only added to public.admins. Needs SUPABASE_SERVICE_ROLE_KEY.
"""

import argparse
import secrets

from supabase import create_client

from app.core.config import Settings


def find_user_id(sb, email: str) -> str | None:
    page = 1
    while True:
        users = sb.auth.admin.list_users(page=page, per_page=1000)
        for user in users:
            if (user.email or "").lower() == email:
                return user.id
        if len(users) < 1000:
            return None
        page += 1


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawTextHelpFormatter
    )
    parser.add_argument("entries", nargs="+", help="email or email:Full Name")
    parser.add_argument("--env", default=None, help="env file to read (default: repo-root .env)")
    parser.add_argument("--invite", action="store_true", help="send an invite email instead")
    args = parser.parse_args()

    settings = Settings(_env_file=args.env) if args.env else Settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise SystemExit("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set.")
    sb = create_client(settings.supabase_url, settings.supabase_service_role_key)
    print(f"Supabase: {settings.supabase_url}\n")

    for entry in args.entries:
        email, _, full_name = entry.partition(":")
        email = email.strip().lower()
        full_name = full_name.strip() or None

        user_id = find_user_id(sb, email)
        note = "already had an account"
        if user_id is None:
            if args.invite:
                user_id = sb.auth.admin.invite_user_by_email(email).user.id
                note = "invite email sent"
            else:
                password = secrets.token_urlsafe(12)
                user_id = sb.auth.admin.create_user(
                    {"email": email, "password": password, "email_confirm": True}
                ).user.id
                note = f"temporary password: {password}"

        row = {"id": user_id}
        if full_name:
            row["full_name"] = full_name
        sb.table("admins").upsert(row).execute()
        print(f"{email:<35} admin OK  ({note})")


if __name__ == "__main__":
    main()

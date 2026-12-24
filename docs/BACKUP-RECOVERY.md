# Production backup and recovery

The Supabase Free project does not have automatic daily backups. A source-code
commit is not a database backup, and the logical database backup does not
contain uploaded Storage objects. Do not claim a backup exists until a dump
and a separate restore test have actually completed.

## Free local export (owner's trusted machine)

Use the official Supabase CLI. This runbook was checked against CLI 3.8.0
(`supabase db dump --help`); current v3 uses `--remote` instead of legacy
link-only flags. Sign into the owner's CLI securely and use a restricted local
directory outside the repository, with encrypted storage and private access.
Never paste the database password or connection URL into chat, GitHub files,
shell history, or a public log. Use the CLI credential flow/secure local
credential configuration. A direct database or session pooler connection and
the actual database password/authorization are required.

Example from a private, encrypted backup directory, with the correct project
ref and owner CLI authentication already configured:

```sh
npx --yes supabase@3.8.0 db dump --remote=negjfiphkawgzoyyrqog --role-only -f roles.sql
npx --yes supabase@3.8.0 db dump --remote=negjfiphkawgzoyyrqog -f schema.sql
npx --yes supabase@3.8.0 db dump --remote=negjfiphkawgzoyyrqog --data-only --use-copy -f data.sql
```

Check actual exit codes, non-empty expected files and private access. Supabase
managed schemas and roles have product-specific export/restore behavior; read
the official migration and backup documentation. Back up actual media objects
separately using authorized Storage export, including private attachments; never
make private media public just to copy it. Keep at least one encrypted offsite
copy in an owner-approved location with access restricted to the operator.
Store database credentials and encryption keys separately. Do not put SQL dumps
or media backups into the application repository, deployment, or public bucket.

Test restoration into a separate non-production environment, including custom
schemas, auth/storage configuration, RLS and real media recovery. Compare
non-sensitive row counts and run the QA SQL suites. Record the successful
restore date. Never test restoration over the live Photogram database.

References:
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/local-development/restoring-downloaded-backup

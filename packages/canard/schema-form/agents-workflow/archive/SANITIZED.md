# Sanitization

Repository, outside work, verification worktree and outside-work worktree paths use symbolic roots. Other home and system absolute paths use a generic symbolic path. Email addresses and session identifiers or URLs are replaced. Long ASCII alphanumeric sequences are redacted, including hashes and ordinary words when necessary to meet the final zero-match scan. The given name Vincent is retained; no other personal name was identified in the name-candidate review. Binary and cache files are excluded.

## Replacement counts

- repo: 145
- outside: 211
- verify: 83
- archive_worktree: 6
- home: 2
- other_path: 7
- email: 0
- long_string: 2
- session: 0
- other personal names: 0 identified

## Final scan

- home-root: 0
- private-root: 0
- email-domain: 0
- long-alphanumeric: 0

No matching lines.

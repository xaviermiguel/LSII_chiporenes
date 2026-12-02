#!/bin/sh
set -eu

password_file=/run/protube-secrets/db_password
if [ ! -s "$password_file" ]; then
    temp_file="$(mktemp /run/protube-secrets/db_password.XXXXXX)"
    trap 'rm -f "$temp_file"' EXIT
    if [ -n "${BOOTSTRAP_DB_PASSWORD:-}" ]; then
        printf '%s' "$BOOTSTRAP_DB_PASSWORD" > "$temp_file"
    else
        od -An -N32 -tx1 /dev/urandom | tr -d ' \n' > "$temp_file"
    fi
    test -s "$temp_file"
    chown 10001:10001 "$temp_file"
    chmod 400 "$temp_file"
    mv "$temp_file" "$password_file"
    trap - EXIT
fi
unset BOOTSTRAP_DB_PASSWORD
exec docker-entrypoint.sh "$@"

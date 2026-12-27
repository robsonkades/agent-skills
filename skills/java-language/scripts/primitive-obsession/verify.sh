#!/bin/sh
# Compare the same amount and accounts with string IDs and checked ID types.
# Requires a POSIX shell (Git Bash or WSL on Windows) and a JDK 21+ on PATH.
set -eu
cd "$(dirname "$0")"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT

javac -version
javac --release 21 -proc:none -Xlint:all -Werror -cp "$out" -d "$out" Before.java After.java

run_example() {
    java -cp "$out" "$1" >"$out/$1.log"
    cat "$out/$1.log"
    # A Windows JVM may print CRLF even when invoked from a POSIX shell.
    if ! tr -d '\r' <"$out/$1.log" | grep -Fxq "$2"; then
        echo "FAIL: $1 did not report the expected transfer"
        exit 1
    fi
}

echo "--- Before.java: compiles, runs, transposes silently"
run_example Before "moved 50.00 GBP from CUST-7 to ACCT-92"

echo
echo "--- After.java: compiles, runs, rejects the currency mismatch"
run_example After "moved 50.00 GBP from ACCT-31 to ACCT-92"
if ! tr -d '\r' <"$out/After.log" | grep -Fxq 'rejected: cannot add EUR to GBP'; then
    echo "FAIL: expected rejection of EUR added to GBP"
    exit 1
fi

echo
echo "--- AfterTransposed.java: MUST fail to compile"
if javac --release 21 -proc:none -Xlint:all -XDrawDiagnostics -cp "$out" -d "$out" AfterTransposed.java 2>"$out/err"; then
    echo "FAIL: the transposition compiled"
    exit 1
fi
# Require one error with the cause on that same diagnostic. Both names can
# also appear in a wrong-arity error, or alongside an unrelated failure.
if ! awk '
    /compiler\.err\./ {
        errors++
        if (index($0, "compiler.err.cant.apply.symbol: kindname.method, transfer,") &&
            index($0, "compiler.misc.inconvertible.types: After.CustomerId, After.AccountId"))
            expected = $0
    }
    END {
        if (errors != 1 || !expected) exit 1
        print "OK: " expected
    }
' "$out/err"; then
    echo "FAIL: expected only the CustomerId to AccountId mismatch at transfer. Inspect the javac diagnostic below."
    cat "$out/err"
    exit 1
fi

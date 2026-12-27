#!/bin/sh
# Run in a disposable fixture copy with a POSIX shell and JDK 21+.
set -eu
cd "$(dirname "$0")"
root=$(pwd -P)
out=$(mktemp -d "$root/.verify.XXXXXX")
cleanup() {
    case "$out" in
        "$root"/.verify.*) rm -rf -- "$out" ;;
        *) echo "Refusing cleanup outside fixture: $out" >&2; return 1 ;;
    esac
}
trap cleanup EXIT

javac --release 21 -Xlint:all -d "$out" Before.java After.java
if java -cp "$out" Before >"$out/before.log" 2>&1; then
    echo "FAIL: expected acquisition to prevent construction"
    exit 1
fi
grep -Fq 'IllegalStateException: RateGateway: cannot connect to policy-db' "$out/before.log" || {
    cat "$out/before.log"
    exit 1
}
echo "OK: original gateway prevented construction"
java -cp "$out" After

# A compilation error, unrelated exception or surviving mutant fails verification.
check_mutation() {
    variant="$out/$1"
    mkdir "$variant"
    sed "$2" After.java >"$variant/After.java"
    javac --release 21 -Xlint:all -d "$variant" "$variant/After.java"
    if java -cp "$variant" After >"$variant/result.log" 2>&1; then
        echo "FAIL: $1 escaped detection"
        exit 1
    fi
    grep -Fq "AssertionError: $3" "$variant/result.log" || {
        echo "FAIL: $1 failed for a different reason"
        cat "$variant/result.log"
        exit 1
    }
    echo "OK: $1 detected"
}

check_mutation wrong-id \
    's/rates\.rateFor(p\.id())/rates.rateFor("WRONG-ID")/' \
    'unexpected rate lookup: WRONG-ID'
check_mutation bypassed-default \
    's/this(new RateGateway(), Clock\.systemDefaultZone());/this(id -> 1.0, Clock.systemDefaultZone());/' \
    'default constructor bypassed RateGateway'
check_mutation exclusive-cutoff \
    's/!p\.expiry()\.isAfter(today\.plusDays(30))/p.expiry().isBefore(today.plusDays(30))/' \
    'expected inclusive 30-day cutoff'
check_mutation zero-rate \
    's/rates\.rateFor(p\.id()) > 0/rates.rateFor(p.id()) >= 0/' \
    'zero-rate policy must not be due'

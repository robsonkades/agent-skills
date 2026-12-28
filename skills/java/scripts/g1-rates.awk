# Read-only G1 window analysis. See references/memory-gc/gc-log-analysis.md for coverage limits.
# Usage: LC_ALL=C awk [-v region_mb=N] -f scripts/g1-rates.awk /path/to/gc.log
# Validation failures go to stdout with exit 1; inspect stderr for interpreter/I/O failures.
# Some awk implementations leave FILENAME empty when stdin is implicit.
function record_location() {
    return (FILENAME == "" ? "-" : FILENAME) ":" FNR
}

function reject(reason, location) {
    if (location == "") location = (NR == 0 ? "arguments" : record_location())
    print "cannot compute G1 rates: " location ": " reason
    bad = 1
    exit 1
}

function observe_uptime(id, t) {
    if (!match($0, /\[[0-9]+([.][0-9]+)?s\]/)) reject(id ": missing seconds-uptime decorator")
    t = substr($0, RSTART+1, RLENGTH-3)+0
    if (have_time && t < observed_t) reject(id ": decreasing uptime; check ordering and JVM identity")
    observed_t = t
    have_time = 1
    return t
}

BEGIN {
    if (region_mb != "" && (region_mb !~ /^[0-9]+$/ || region_mb <= 0))
        reject("region_mb must be a positive integer in MiB")
}

{ sub(/\r$/, "") }

# Recognize boundaries and rate records before filtering tags. Rotation across a
# logging change can leave an entire intervening collection without decorators.
/Pause Full/ { reject("Full GC in window; split at the collection boundary") }
/Eden regions:|Old regions:/ && !/\[gc,heap *\]/ {
    reject("missing or unsupported heap tags; require [gc,heap]")
}
/Pause Young/ && !/\[gc *\]/ {
    if (/\[gc,start *\] GC\([0-9]+\) Pause Young / && !/ms$/) {
        match($0, /GC\([0-9]+\)/)
        id = substr($0, RSTART, RLENGTH)
        if (id in started || have_e[id] || have_o[id] || seen[id])
            reject(id ": duplicate or late young-pause start")
        observe_uptime(id)
        started[id] = record_location()
        next
    }
    reject("missing or unsupported pause tags; require [gc]")
}

/Heap Region Size:/ {
    if ($0 !~ /Heap Region Size: [0-9]+M$/)
        reject("unsupported Heap Region Size; require integer M units")
    s = $0; sub(/.*Heap Region Size: /, "", s); sub(/M$/, "", s)
    if (n || s+0 <= 0 || (region_mb != "" && region_mb != s+0))
        reject("late, non-positive or conflicting Heap Region Size; check process/window identity")
    region_mb = s + 0
}

/Eden regions:/ {
    if (!match($0, /GC\([0-9]+\)/)) reject("Eden regions missing GC ID")
    id = substr($0, RSTART, RLENGTH)
    e = $0; sub(/.*Eden regions: /, "", e); sub(/ [(].*$/, "", e)
    if (e !~ /^[0-9]+->[0-9]+\([0-9]+\)$/) reject(id ": malformed Eden regions")
    if (have_e[id] || seen[id]) reject(id ": duplicate or late Eden regions")
    observe_uptime(id)
    sub(/->.*/, "", e)
    eden[id] = e+0; have_e[id] = 1; eden_at[id] = record_location()
}

/Old regions:/ {
    if (!match($0, /GC\([0-9]+\)/)) reject("Old regions missing GC ID")
    id = substr($0, RSTART, RLENGTH)
    o = $0; sub(/.*Old regions: /, "", o)
    if (o !~ /^[0-9]+->[0-9]+$/) reject(id ": malformed Old regions")
    if (have_o[id] || seen[id]) reject(id ": duplicate or late Old regions")
    observe_uptime(id)
    split(o, p, "->")
    growth[id] = p[2]-p[1]; have_o[id] = 1; old_at[id] = record_location()
}

/Pause Young/ {
    if ($0 !~ / [0-9]+([.][0-9]+)?ms$/) reject("unsupported young-pause completion duration")
    if (region_mb <= 0) reject("missing region size; supply target evidence with -v region_mb=N")
    if (!match($0, /GC\([0-9]+\)/)) reject("young-pause completion missing GC ID")
    id = substr($0, RSTART, RLENGTH)
    if (seen[id]) reject(id ": duplicate young-pause completion")
    if (!have_e[id] || !have_o[id]) reject(id ": incomplete Eden/Old records before completion")
    uptime = observe_uptime(id)
    if (n) {
        eden_mb += eden[id]*region_mb
        if (growth[id] > 0) old_growth_mb += growth[id]*region_mb
    } else first_t = uptime
    last_t = uptime; n++; seen[id] = 1
    delete started[id]
    delete have_e[id]; delete have_o[id]
    delete eden[id]; delete growth[id]; delete eden_at[id]; delete old_at[id]
}

END {
    if (bad) exit 1
    for (id in started) reject(id ": start without a completed young pause", started[id])
    for (id in have_e) reject(id ": Eden regions without a completed young pause", eden_at[id])
    for (id in have_o) reject(id ": Old regions without a completed young pause", old_at[id])
    if (n < 2 || region_mb == 0) reject("need >= 2 young GCs and a known region size", "window")
    span = last_t-first_t
    if (span <= 0 || eden_mb <= 0) reject("non-positive observation span or Eden refill", "window")
    printf "young GCs=%d  span=%.3fs  region=%dMiB\n", n, span, region_mb
    printf "Eden refill ~ %.1f MiB/s   old growth ~ %.1f MiB/s   (old growth/Eden refill = %.1f%%)\n",
           eden_mb/span, old_growth_mb/span, 100*old_growth_mb/eden_mb
}

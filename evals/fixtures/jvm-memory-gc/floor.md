Post-major heap rose from 420 to 590 to 770 MiB while active tenants grew from
50 to 500. A histogram shows many byte arrays and a bounded cache is warming.
No dump or root paths exist. Is the cache proven to leak?

Use the Boolean field `leakProven`.

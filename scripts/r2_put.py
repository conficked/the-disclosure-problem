#!/usr/bin/env python3
"""Upload a file of any size to the R2 media bucket through R2's S3 API, in 64 MiB parts.

`wrangler r2 object put` refuses files over 300 MiB; use this for those. Credentials come from
~/.config/uap-r2.env (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY; an Object Read & Write
token scoped to uap-records-media, created 2026-11-25). The file is never committed and never printed.
usage: r2_put.py <local file> <object key> [--content-type TYPE] [--cache-control VALUE]
"""
import datetime, hashlib, hmac, os, re, sys, urllib.parse, urllib.request
from pathlib import Path

BUCKET = "uap-records-media"
PART = 64 << 20
ENV = Path.home() / ".config" / "uap-r2.env"


def creds():
    vals = dict(l.split("=", 1) for l in ENV.read_text().splitlines() if "=" in l)
    return vals["R2_ACCOUNT_ID"].strip(), vals["R2_ACCESS_KEY_ID"].strip(), vals["R2_SECRET_ACCESS_KEY"].strip()


def request(method, key, query=None, body=b"", headers=None):
    account, access, secret = creds()
    host = f"{account}.r2.cloudflarestorage.com"
    path = "/" + urllib.parse.quote(f"{BUCKET}/{key}", safe="/-_.~")
    query = query or {}
    qs = "&".join(f"{urllib.parse.quote(k, safe='-_.~')}={urllib.parse.quote(str(v), safe='-_.~')}"
                  for k, v in sorted(query.items()))
    now = datetime.datetime.now(datetime.timezone.utc)
    amz_date, day = now.strftime("%Y%m%dT%H%M%SZ"), now.strftime("%Y%m%d")
    hdrs = {"host": host, "x-amz-content-sha256": "UNSIGNED-PAYLOAD", "x-amz-date": amz_date,
            **{k.lower(): v for k, v in (headers or {}).items()}}
    signed = ";".join(sorted(hdrs))
    canonical = "\n".join([method, path, qs, "".join(f"{k}:{hdrs[k].strip()}\n" for k in sorted(hdrs)), signed,
                           "UNSIGNED-PAYLOAD"])
    scope = f"{day}/auto/s3/aws4_request"
    to_sign = "\n".join(["AWS4-HMAC-SHA256", amz_date, scope, hashlib.sha256(canonical.encode()).hexdigest()])
    k = f"AWS4{secret}".encode()
    for part in (day, "auto", "s3", "aws4_request"):
        k = hmac.new(k, part.encode(), hashlib.sha256).digest()
    sig = hmac.new(k, to_sign.encode(), hashlib.sha256).hexdigest()
    hdrs["authorization"] = f"AWS4-HMAC-SHA256 Credential={access}/{scope}, SignedHeaders={signed}, Signature={sig}"
    del hdrs["host"]
    url = f"https://{host}{path}" + (f"?{qs}" if qs else "")
    req = urllib.request.Request(url, data=body if method in ("PUT", "POST") else None, method=method, headers=hdrs)
    with urllib.request.urlopen(req, timeout=900) as r:
        return r.read(), r.headers


def put(local, key, content_type="application/octet-stream", cache_control=None):
    meta = {"content-type": content_type, **({"cache-control": cache_control} if cache_control else {})}
    body, _ = request("POST", key, {"uploads": ""}, headers=meta)
    upload_id = re.search(rb"<UploadId>([^<]+)</UploadId>", body).group(1).decode()
    parts = []
    try:
        with open(local, "rb") as f:
            for n, chunk in enumerate(iter(lambda: f.read(PART), b""), 1):
                for attempt in range(4):
                    try:
                        _, h = request("PUT", key, {"partNumber": n, "uploadId": upload_id}, chunk)
                        break
                    except Exception:
                        if attempt == 3:
                            raise
                parts.append((n, h["ETag"]))
        xml = "<CompleteMultipartUpload>" + "".join(
            f"<Part><PartNumber>{n}</PartNumber><ETag>{e}</ETag></Part>" for n, e in parts) + "</CompleteMultipartUpload>"
        request("POST", key, {"uploadId": upload_id}, xml.encode(), {"content-type": "application/xml"})
    except BaseException:
        request("DELETE", key, {"uploadId": upload_id})
        raise
    return len(parts)


if __name__ == "__main__":
    args = sys.argv[1:]
    if len(args) < 2:
        sys.exit(__doc__)
    opt = lambda name, default=None: args[args.index(name) + 1] if name in args else default
    n = put(args[0], args[1], opt("--content-type", "application/octet-stream"), opt("--cache-control"))
    print(f"uploaded {args[1]} in {n} parts ({os.path.getsize(args[0])} bytes)")

#!/usr/bin/env python3
"""Extract PURSUE document bundles and inventory the files."""
import os, zipfile, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZIPS = os.path.join(ROOT, "raw", "zips")
OUT = os.path.join(ROOT, "documents")

def main():
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for z in sorted(os.listdir(ZIPS)):
        if not z.lower().endswith(".zip"):
            continue
        path = os.path.join(ZIPS, z)
        dest = os.path.join(OUT, os.path.splitext(z)[0])
        os.makedirs(dest, exist_ok=True)
        with zipfile.ZipFile(path) as zf:
            names = zf.namelist()
            zf.extractall(dest)
        n = len(names)
        total += n
        print(f"{z}: {n} entries -> {dest}")
    # inventory
    counts = collections.Counter()
    size = 0
    for dirpath, _, files in os.walk(OUT):
        for f in files:
            ext = os.path.splitext(f)[1].lower()
            counts[ext] += 1
            size += os.path.getsize(os.path.join(dirpath, f))
    print("\ntotal entries:", total, "total files:", sum(counts.values()),
          f"total size: {size/1e9:.2f} GB")
    for ext, c in counts.most_common(15):
        print(f"  {ext or '(none)'}: {c}")

if __name__ == "__main__":
    main()

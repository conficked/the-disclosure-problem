import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import prepare_site_data as prep  # noqa: E402
import verify_site_data as verify  # noqa: E402


class ParseIncidentTest(unittest.TestCase):
    def test_pivot(self):
        self.assertEqual(prep.parse_incident("2065-06-09"), ("1965-06-09", 1965, "pivot_fixed"))

    def test_ok(self):
        self.assertEqual(prep.parse_incident("2021-09-08"), ("2021-09-08", 2021, "ok"))

    def test_partial(self):
        self.assertEqual(prep.parse_incident("2020"), ("2020", 2020, "partial"))
        self.assertEqual(prep.parse_incident("October, 2023"), ("2023-10", 2023, "partial"))

    def test_free_text(self):
        self.assertEqual(prep.parse_incident("Late 2025"), (None, 2025, "free_text"))
        self.assertEqual(prep.parse_incident("1950, 1952"), (None, 1950, "free_text"))

    def test_none(self):
        for v in (None, "N/A", "Undated"):
            self.assertEqual(prep.parse_incident(v), (None, None, "none"))


class HelpersTest(unittest.TestCase):
    def test_strip_api_key(self):
        self.assertEqual(prep.strip_api_key("https://x.test/v.m3u8?api_key=abc&a=1"), "https://x.test/v.m3u8?a=1")
        self.assertEqual(prep.strip_api_key("https://x.test/v.mp4"), "https://x.test/v.mp4")

    def test_media_kind(self):
        self.assertEqual(prep.media_kind("video/mp4", "AUD"), "audio_video")
        self.assertEqual(prep.media_kind("video/mp4", "VID"), "video")
        self.assertEqual(prep.media_kind("image/png", "IMG"), "image")
        self.assertEqual(prep.media_kind("application/pdf", "PDF"), "pdf")

    def test_norm(self):
        self.assertIsNone(prep.norm(""))
        self.assertIsNone(prep.norm(" \xa0"))
        self.assertEqual(prep.norm(0), 0)

    def test_local_save_note(self):
        s = "PROSAIC_EXPLANATION. Saved at data/raw/gov/x.pdf."
        self.assertEqual(prep.LOCAL_SAVE_NOTE.sub("", s), "PROSAIC_EXPLANATION.")


@unittest.skipUnless(Path(os.environ.get("UAP_DB", prep.DEFAULT_SRC)).exists(), "source uap.db not present")
class BuildTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.build = Path(cls.tmp.name) / "build"
        env = dict(os.environ, SITE_BUILD=str(cls.build))
        subprocess.run([sys.executable, "-I", str(ROOT / "scripts" / "prepare_site_data.py")],
                       check=True, env=env, stdout=subprocess.DEVNULL)
        cls.db = sqlite3.connect(cls.build / "site.db")

    @classmethod
    def tearDownClass(cls):
        cls.db.close()
        cls.tmp.cleanup()

    def one(self, sql):
        return self.db.execute(sql).fetchone()[0]

    def test_invariants(self):
        self.assertEqual(verify.check(self.build), [])

    def test_overrides_applied(self):
        self.assertEqual(self.one("SELECT record_key FROM records WHERE id = 474"), "NASA-UAP-D003A")
        roles = dict(self.db.execute(
            "SELECT m.media_key, rm.role FROM record_media rm JOIN media m ON m.id = rm.media_id "
            "WHERE rm.record_id = 474").fetchall())
        self.assertEqual(roles, {"NASA-UAP-D003A": "primary", "NASA-UAP-D003": "variant"})
        self.assertEqual(self.one("SELECT count(*) FROM record_media WHERE record_id = 429"), 2)

    def test_pr057_case(self):
        self.assertEqual(self.one("SELECT count(*) FROM records WHERE slug IN ('dow-uap-pr057a', 'dow-uap-pr057b')"), 2)

    def test_dvids_join(self):
        self.assertEqual(self.one("SELECT count(*) FROM records WHERE dvids_id IS NOT NULL"), 166)
        self.assertEqual(self.one("SELECT count(DISTINCT dvids_id) FROM records"), 155)

    def test_fts(self):
        n = self.one("SELECT count(*) FROM search_fts WHERE search_fts MATCH 'nimitz'")
        self.assertGreater(n, 0)

    def test_report(self):
        report = json.loads((self.build / "prepare_report.json").read_text())
        self.assertEqual(report["incident_dates_corrected"], 135)
        self.assertNotIn("none", report["media_resolution"])

    def test_idempotent_content(self):
        tmp2 = Path(self.tmp.name) / "build2"
        env = dict(os.environ, SITE_BUILD=str(tmp2))
        subprocess.run([sys.executable, "-I", str(ROOT / "scripts" / "prepare_site_data.py")],
                       check=True, env=env, stdout=subprocess.DEVNULL)
        a = sorted(p.name for p in (self.build / "sql").glob("*.sql"))
        b = sorted(p.name for p in (tmp2 / "sql").glob("*.sql"))
        self.assertEqual(a, b)
        for name in a:
            if name.endswith("site_meta.sql"):
                continue
            self.assertEqual((self.build / "sql" / name).read_bytes(), (tmp2 / "sql" / name).read_bytes(), name)


if __name__ == "__main__":
    unittest.main()

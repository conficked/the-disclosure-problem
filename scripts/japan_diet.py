"""Japan's National Diet minutes on UFOs and UAP, from the National Diet Library's minutes API, as text files.

Usage: python3 -I scripts/japan_diet.py <api_dir> <out_dir> <manifest.json>

<api_dir> holds speech_hits.json (the API's speech search for the UFO/UAP terms) and meetings/<issueID>.json
(each matching meeting's full minutes). MEETINGS lists the meetings kept after reading them: real questions
about UFOs or UAP and the government's answers. The many passing uses of "UFO" as a figure of speech are left
out. Each file keeps the matching speeches with the speech before and the two after (the answer), in the
original Japanese; [...] marks speeches left out. Japanese Copyright Act art. 40(1) lets statements made in
public in the Diet be used freely, except collections of one person's statements.
"""
import hashlib, json, re, sys, unicodedata
from pathlib import Path

TERMS = re.compile(r"未確認空中現象|未確認異常現象|未確認飛行物体|UFO|UAP|空飛ぶ円盤", re.I)

MEETINGS = [
    "1975-03-29 予算委員会第四分科会", "1988-03-24 沖縄及び北方問題に関する特別委員会", "1995-03-10 科学技術特別委員会",
    "2005-03-10 総務委員会", "2009-04-09 安全保障委員会", "2013-11-01 国家安全保障に関する特別委員会",
    "2014-02-19 予算委員会", "2014-05-30 外務委員会", "2015-04-01 予算委員会", "2015-04-22 国際経済・外交に関する調査会",
    "2016-03-10 外交防衛委員会", "2017-03-13 予算委員会", "2018-02-07 予算委員会", "2021-03-30 外交防衛委員会",
    "2022-02-04 内閣委員会", "2022-03-09 国土交通委員会", "2022-04-08 内閣委員会", "2022-04-19 消費者問題に関する特別委員会",
    "2022-04-19 総務委員会", "2022-04-27 内閣委員会", "2023-03-23 安全保障委員会", "2023-04-06 安全保障委員会",
    "2023-04-14 安全保障委員会", "2023-04-25 安全保障委員会", "2023-11-09 安全保障委員会", "2023-12-07 安全保障委員会",
    "2024-02-08 予算委員会", "2024-03-12 安全保障委員会", "2024-04-09 安全保障委員会", "2024-04-18 安全保障委員会",
    "2024-05-13 決算行政監視委員会第二分科会", "2024-06-13 安全保障委員会", "2024-07-30 安全保障委員会",
]

HOUSE = {"衆議院": "House of Representatives", "参議院": "House of Councillors"}
COMMITTEE = {
    "予算委員会第四分科会": "Budget Committee, Fourth Subcommittee",
    "沖縄及び北方問題に関する特別委員会": "Special Committee on Okinawa and Northern Problems",
    "科学技術特別委員会": "Special Committee on Science and Technology",
    "総務委員会": "Committee on Internal Affairs and Communications",
    "安全保障委員会": "Committee on Security",
    "国家安全保障に関する特別委員会": "Special Committee on National Security",
    "予算委員会": "Budget Committee",
    "外務委員会": "Committee on Foreign Affairs",
    "国際経済・外交に関する調査会": "Research Committee on International Economy and Foreign Affairs",
    "外交防衛委員会": "Committee on Foreign Affairs and Defense",
    "内閣委員会": "Committee on Cabinet",
    "国土交通委員会": "Committee on Land, Infrastructure, Transport and Tourism",
    "消費者問題に関する特別委員会": "Special Committee on Consumer Affairs",
    "決算行政監視委員会第二分科会": "Committee on Audit and Oversight of Administration, Second Subcommittee",
}


def hit(text):
    return TERMS.search(unicodedata.normalize("NFKC", text))


def main(api_dir, out_dir, manifest):
    api_dir, out_dir = Path(api_dir), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    hits = json.loads((api_dir / "speech_hits.json").read_text())
    meetings = {}
    for issue in sorted({h["issueID"] for h in hits}):
        m = json.loads((api_dir / "meetings" / f"{issue}.json").read_text())["meetingRecord"][0]
        meetings.setdefault(f"{m['date']} {m['nameOfMeeting']}", []).append(m)
    items = []
    for key in MEETINGS:
        for m in meetings.pop(key):
            speeches = [s for s in m["speechRecord"] if int(s["speechOrder"]) > 0]
            idx = [i for i, s in enumerate(speeches) if hit(s["speech"])]
            keep = sorted({j for i in idx for j in range(max(0, i - 1), min(len(speeches), i + 3))})
            parts, last = [], None
            for j in keep:
                if (last is None and j > 0) or (last is not None and j != last + 1):
                    parts.append("[…]")
                parts.append(speeches[j]["speech"].strip())
                last = j
            if keep and keep[-1] < len(speeches) - 1:
                parts.append("[…]")
            header = (f"{m['nameOfHouse']} {m['nameOfMeeting']} {m['issue']} {m['date']}\n"
                      f"国会会議録検索システム: {m['meetingURL']}\n")
            text = header + "\n" + "\n\n".join(parts) + "\n"
            house = "hr" if m["nameOfHouse"] == "衆議院" else "hc"
            name = f"diet-{m['date']}-{house}-{m['issueID'].lower()}.txt"
            data = text.encode("utf-8")
            (out_dir / name).write_bytes(data)
            speakers = []
            for j in keep:
                s = speeches[j]
                if s["speaker"] in ("会議録情報",) or not s["speaker"]:
                    continue
                label = f"{s['speaker']}{'（' + s['speakerPosition'] + '）' if s.get('speakerPosition') else ''}"
                if label not in speakers:
                    speakers.append(label)
            items.append({
                "issue_id": m["issueID"], "date": m["date"], "session": m["session"],
                "house": m["nameOfHouse"], "house_en": HOUSE[m["nameOfHouse"]],
                "meeting": m["nameOfMeeting"], "meeting_en": COMMITTEE[m["nameOfMeeting"]], "issue": m["issue"],
                "speeches_kept": len(keep), "speeches_matching": len(idx), "speakers": speakers,
                "slug": name[:-4], "file": name, "path": f"japan-diet/{name}", "bytes": len(data),
                "sha256": hashlib.sha256(data).hexdigest(), "meeting_url": m["meetingURL"],
                "speech_urls": [speeches[i]["speechURL"] for i in idx],
            })
    Path(manifest).write_text(json.dumps(items, indent=1, ensure_ascii=False) + "\n")
    print(f"{len(items)} meetings kept, {sum(i['bytes'] for i in items)} bytes; {len(meetings)} left out")


if __name__ == "__main__":
    main(*sys.argv[1:4])

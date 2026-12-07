"""Check historical file bodies, commit messages and selected review text."""
import collections
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RULES = {
    "private-key": r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----",
    "provider-token": r"\b(?:gh[pousr]_[a-zA-Z0-9]{25,}|github_pat_[a-zA-Z0-9_]{40,}|AKIA[0-9A-Z]{16}|xox[baprs]-[0-9A-Za-z-]{15,}|sk-(?:live-|proj-)[A-Za-z0-9_-]{20,})\b",
    "bearer-jwt": r"\beyJ[a-zA-Z0-9_-]{15,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{15,}\b",
    "database-credential": r"(?:postgres(?:ql)?|mongodb(?:\+srv)?)://[^\s:'\"\x60/\x24]+:(?!replace-me@)[^\s@/'\"\x60\x24{]{5,}@",
    "phone-like": r"(?<!\d)(?:\+62[\s-]?|08\d{2}[\s-])(?:\d[\s-]?){7,12}\d(?!\d)",
}
EMAIL = re.compile(r"\b[\w.+-]+@(?:[\w-]+\.)+[a-zA-Z]{2,}\b")
counts = collections.Counter()
findings = []


def git(*args):
    return subprocess.check_output(["git", *args])


def scan(label, text):
    private_terms = os.environ.get("ATTEND_PRIVATE_TERMS", "").split("|")
    if any(term.casefold() in text.casefold() for term in private_terms if term):
        findings.append(("private-project-term", label))
    for rule, expression in RULES.items():
        if re.search(expression, text, re.IGNORECASE):
            findings.append((rule, label))
    domains = {m.group().rsplit("@", 1)[1].lower() for m in EMAIL.finditer(text)}
    if any(not d.endswith((".example", ".test", ".invalid", ".noreply.github.com"))
           and d not in {"example.com", "example.org", "example.net"} for d in domains):
        findings.append(("non-fixture-email", label))


def inspect_data(label, content):
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        if not shutil.which("tesseract"):
            raise SystemExit("tesseract is required to inspect tracked PNGs")
        with tempfile.NamedTemporaryFile(suffix=".png") as img:
            img.write(content)
            img.flush()
            info = subprocess.check_output(["tesseract", img.name, "stdout"], stderr=subprocess.DEVNULL)
            scan(label + " (OCR)", info.decode("utf-8", errors="replace"))
        offset = 8
        while offset + 12 <= len(content):
            size = int.from_bytes(content[offset:offset + 4], "big")
            if content[offset + 4:offset + 8] in (b"tEXt", b"zTXt", b"iTXt", b"eXIf"):
                findings.append(("image-metadata-review", label))
            offset += 12 + size
        counts["png"] += 1
        return
    if b"\0" in content:
        findings.append(("unreviewed-binary", label))
        return
    scan(label, content.decode("utf-8", errors="replace"))
    counts["text"] += 1


seen = set()
commits = git("rev-list", "--all").decode().splitlines()
for commit in commits:
    scan(commit[:12] + " commit message", git("show", "-s", "--format=%B", commit).decode())
    for entry in git("ls-tree", "-r", "-z", commit).split(b"\0"):
        if not entry:
            continue
        info, path = entry.split(b"\t", 1)
        _, kind, sha = info.decode().split()
        if kind != "blob":
            findings.append(("non-file-object", path.decode()))
            continue
        if sha in seen:
            continue
        seen.add(sha)
        inspect_data(path.decode() + " @" + commit[:12], git("cat-file", "blob", sha))

for filename in sys.argv[1:]:
    file = Path(filename)
    inspect_data(file.name, file.read_bytes())

print(f"Scanned {len(commits)} commit messages and {len(seen)} unique Git blobs; "
      f"{counts['text']} text inputs and {counts['png']} PNG images including extras.")
for rule, filename in findings:
    print(f"REVIEW {rule}: {filename}")
print(f"{len(findings)} findings need manual triage. Commit author headers require separate review.")
sys.exit(bool(findings))

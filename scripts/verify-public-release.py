"""Verify an immutable public itch build against a locally tested ZIP manifest.

Only the exact itch HTML loader and trailing HTML whitespace may differ.
No cookies, API keys, credentials or private machine paths are sent or recorded.
"""
import argparse
import concurrent.futures
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import threading
import time
from urllib.parse import quote, urlsplit
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument('--base', required=True)
parser.add_argument('--manifest', type=Path, required=True)
parser.add_argument('--package', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
base = args.base.rstrip('/') + '/'
url = urlsplit(base)
if url.scheme != 'https' or not url.hostname or not url.hostname.endswith('.itch.zone') or url.query or url.fragment:
    raise SystemExit('Expected a public HTTPS itch CDN build base without query/fragment')
manifest = json.loads(args.manifest.read_text())
if hashlib.sha256(args.package.read_bytes()).hexdigest() != manifest['sha256']:
    raise SystemExit('Local package no longer matches the manifest')
loader = b'<script defer src="https://static.itch.io/htmlgame.js" type="text/javascript"></script>'
with ZipFile(args.package) as archive:
    expected_html = {name: archive.read(name) for name in ['index.html', 'classic/index.html']}

deadline = time.monotonic() + 600
stop = threading.Event()
lock = threading.Lock()
attempts = 0
hard_failures = 0

def check(item):
    global attempts, hard_failures
    name, expected = item
    last = 'not attempted'
    for attempt in range(1, 4):
        remaining = deadline - time.monotonic()
        if stop.is_set() or remaining <= 0:
            return {'path': name, 'passed': False, 'skipped': True, 'error': 'bounded run stopped'}
        with lock:
            attempts += 1
        try:
            response = subprocess.run(['curl', '--http1.1', '--fail', '--location', '--silent', '--show-error',
                '--proto', '=https', '--connect-timeout', '20', '--max-time', str(min(120, int(remaining)+1)),
                '--header', 'Cache-Control: no-cache', '--user-agent', 'ReleaseVerifier/1.0',
                '--url', base + quote(name, safe='/')], capture_output=True, timeout=min(125, remaining+1))
            if response.returncode:
                last = response.stderr.decode('utf-8', 'replace')[-600:]
                if '401' in last or '403' in last:
                    break  # No credential or client workarounds for access failures.
            else:
                data = response.stdout
                actual_sha = hashlib.sha256(data).hexdigest()
                if len(data) == expected['bytes'] and actual_sha == expected['sha256']:
                    return {'path': name, 'passed': True, 'mode': 'exact', 'bytes': len(data), 'sha256': actual_sha, 'attempts': attempt}
                if name in expected_html and data.count(loader) == 1 and loader not in expected_html[name]:
                    normalized = data.replace(loader, b'', 1).rstrip()
                    canonical = expected_html[name].rstrip()
                    if normalized == canonical:
                        return {'path': name, 'passed': True, 'mode': 'exact-itch-loader-normalized',
                            'bytes': len(data), 'sha256': actual_sha, 'normalizedSha256': hashlib.sha256(normalized).hexdigest(),
                            'ignoredInjectedScripts': 1, 'attempts': attempt}
                last = 'byte length/SHA-256 mismatch'
        except (OSError, subprocess.SubprocessError) as error:
            last = type(error).__name__
        if attempt < 3:
            stop.wait(min(10*attempt, max(0, deadline-time.monotonic())))
    with lock:
        hard_failures += 1
        if hard_failures >= 3:
            stop.set()
    return {'path': name, 'passed': False, 'error': last, 'attempts': attempt}

results = []
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    futures = [pool.submit(check, item) for item in sorted(manifest['files'].items())]
    for future in concurrent.futures.as_completed(futures):
        result = future.result()
        results.append(result)
        if not result['passed']:
            print('CDN verification failed: ' + result['path'] + ' — ' + result['error'], flush=True)
        elif len(results) % 40 == 0:
            print(f"CDN verified {len(results)}/{manifest['fileCount']}", flush=True)
        if time.monotonic() >= deadline:
            stop.set()

passed = [r for r in results if r['passed']]
failed = [r for r in results if not r['passed']]
report = {
    'checkedAt': datetime.now(timezone.utc).isoformat(),
    'status': 'passed' if not failed and len(passed) == manifest['fileCount'] else 'failed',
    'version': manifest['version'], 'cdnBase': base, 'expectedFiles': manifest['fileCount'],
    'matchedFiles': len(passed), 'exactByteMatches': sum(r['mode']=='exact' for r in passed),
    'htmlMatchesAfterPermittedNormalization': [r for r in passed if r['mode']!='exact'],
    'failedFiles': failed, 'allFilesVerified': not failed and len(passed)==manifest['fileCount'],
    'packageBytes': manifest['bytes'], 'packageSha256': manifest['sha256'],
    'requestAttempts': attempts, 'retryLimit': 3, 'workers': 4, 'deadlineSeconds': 600,
    'normalization': 'Only index.html and classic/index.html may remove exactly one literal itch htmlgame.js loader and trailing whitespace. Other files require identical byte length and SHA-256.',
    'scope': 'HTTP byte-integrity verification of the public build; no new live-browser campaign or device acceptance.',
    'files': sorted(results, key=lambda r:r['path']),
}
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(report, indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k not in {'files','htmlMatchesAfterPermittedNormalization','normalization'}}, indent=2), flush=True)
raise SystemExit(0 if report['allFilesVerified'] else 1)

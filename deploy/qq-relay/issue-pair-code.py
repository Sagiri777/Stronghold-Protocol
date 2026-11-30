import argparse
import hashlib
import json
import os
import secrets
import tempfile
import time
from pathlib import Path

parser = argparse.ArgumentParser(description="Generate a Stronghold QQ group pairing command.")
parser.add_argument("state", type=Path, help="AstrBot plugin data directory")
state = parser.parse_args().state
if (state / "group_openid").exists():
    raise SystemExit("Group already bound; unbind it before issuing a new code.")

code = "SG-" + secrets.token_hex(8).upper()
pairing = {
    "digest": hashlib.sha256(code.encode()).hexdigest(),
    "expires": int(time.time()) + 86_400,
}
with tempfile.NamedTemporaryFile(mode="w", dir=state, delete=False) as handle:
    temporary = Path(handle.name)
    json.dump(pairing, handle)
try:
    os.replace(temporary, state / "pairing.json")
finally:
    temporary.unlink(missing_ok=True)

print(f"/卫戍绑定 {code}")

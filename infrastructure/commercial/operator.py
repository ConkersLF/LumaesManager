"""Run locally from repository root. No secret values in command arguments."""
import base64
import getpass
import json
import os
import secrets
import subprocess
import sys
import warnings
from pathlib import Path

warnings.simplefilter("error", getpass.GetPassWarning)
compose = ["docker", "compose", "-f", "infrastructure/docker/compose.commercial.yaml"]
trial = len(sys.argv) > 1 and sys.argv[1] == "trial"
if trial:
    compose += ["-p", "lumb2aprivate", "-f", "infrastructure/commercial/private.yaml"]


def private(command, data, reject=False):
    args = compose + ["run", "--no-deps", "--rm", "-T"] + command
    result = subprocess.run(args, input=json.dumps(data).encode(), capture_output=True)
    if (result.returncode != 0) != reject:
        raise SystemExit("Operation refused or unexpected result")
    return result.stdout.decode().strip()


def recover(key, box, reject=False):
    return private(["migrate", "verify"], {"key": key, "box": box}, reject)


def read_backup_key():
    key = getpass.getpass("Independent 32-byte base64url key without padding > ")
    if len(key) != 43 or len(base64.urlsafe_b64decode(key + "=")) != 32:
        raise SystemExit("Bad key")
    return key


if trial:
    key = secrets.token_urlsafe(32)
    box = private(["migrate", "backup"], {"key": key})
    if not box.startswith("v1."):
        raise SystemExit("No archive")
    recover(secrets.token_urlsafe(32), box, True)
    recover("", box, True)
    recover(key, box[:-8], True)
    print(recover(key, box))
    print("Negative checks passed")
elif len(sys.argv) > 1 and sys.argv[1] == "provision":
    seller = getpass.getpass("Expected seller ID > ")
    owner = getpass.getpass("New OWNER password (20+ characters) > ")
    if owner != getpass.getpass("Confirm OWNER password > "):
        raise SystemExit("Mismatch")
    if "--defer-client" in sys.argv[2:]:
        private(["provision"], {"seller": seller, "owner": owner, "deferClient": True})
    else:
        private(["provision"], {"seller": seller, "owner": owner,
                                "client": getpass.getpass("Private client value > ")})
elif len(sys.argv) > 1 and sys.argv[1] == "rehydrate" and len(sys.argv) > 2:
    path = Path(sys.argv[2]).resolve()
    if Path.cwd().resolve() in path.parents or not path.is_absolute():
        raise SystemExit("External backup path required")
    key = read_backup_key()
    box = path.read_text(encoding="ascii")
    owner = getpass.getpass("New OWNER password (20+ characters) > ")
    if owner != getpass.getpass("Confirm OWNER password > "):
        raise SystemExit("Mismatch")
    payload = {"key": key, "box": box, "owner": owner}
    if "--defer-client" in sys.argv[3:]:
        payload["deferClient"] = True
    else:
        payload["client"] = getpass.getpass("Private client value > ")
    private(["provision", "restore"], payload)
    subprocess.run(compose + ["--profile", "install", "up", "-d", "--wait", "postgres"], check=True)
    private(["migrate", "migrate"], {})
    private(["migrate", "guard"], {})
    print(private(["migrate", "rehydrate"], {"key": key, "box": box}))
elif len(sys.argv) > 2 and sys.argv[1] in ("backup", "verify"):
    path = Path(sys.argv[2]).resolve()
    if Path.cwd().resolve() in path.parents or not path.is_absolute():
        raise SystemExit("External destination required")
    key = read_backup_key()
    if sys.argv[1] == "backup":
        os.umask(0o077)
        box = private(["migrate", "backup"], {"key": key})
        if not box.startswith("v1."):
            raise SystemExit("No archive")
        with path.open("x", encoding="ascii") as f:
            f.write(box)
            f.flush()
            os.fsync(f.fileno())
    else:
        print(recover(key, path.read_text(encoding="ascii")))
elif len(sys.argv) > 1 and sys.argv[1] == "upgrade_v2":
    print(private(["migrate", "upgrade_v2"], {}))
elif len(sys.argv) > 1 and sys.argv[1] == "stop":
    print(private(["migrate", "stop"], {}))
else:
    raise SystemExit("Use provision, backup <abs_path>, verify <abs_path>, rehydrate <abs_path>, upgrade_v2, stop or trial")
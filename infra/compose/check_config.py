"""Comprueba configuración de la demo sin usar credenciales ni publicar servicios."""

import json
import os
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[2]
env = dict(os.environ)
env["ARCA_RUNTIME_ENV"] = "infra/compose/.env.runtime.example"
env["ARCA_DATABASE_ENV"] = "infra/compose/.env.database.example"
config = json.loads(subprocess.check_output(
    ["docker", "compose", "-f", "compose.yaml", "config", "--format", "json"],
    cwd=root, env=env, text=True,
))
services = config["services"]
nginx = (root / "infra/compose/nginx.conf").read_text()

assert set(services) == {"api", "mysql", "queue", "scheduler", "nginx", "cloudflared"}, "CA-01"
assert all(services[name].get("healthcheck") for name in ("api", "mysql", "nginx")), "CA-01"
assert all(f"{site}.zoo.rocks" in nginx for site in ("api", "dashboard", "pwa", "portal")), "CA-02"
assert services["api"]["environment"]["APP_URL"] == "https://api.zoo.rocks", "CA-02"
eas = json.loads((root / "apps/mobile/eas.json").read_text())["build"]["preview"]
assert eas["environment"] == "preview" and eas["android"]["buildType"] == "apk", "CA-03"
assert eas["env"]["EXPO_USE_CLEARTEXT"] == "false", "CA-03"
assert "api-storage" in config["volumes"] and "api-media" in config["volumes"], "CA-04"
assert services["mysql"]["volumes"][0]["source"] == "mysql-data", "CA-04"
assert config["networks"]["database"]["internal"] is True, "CA-05"
assert all(not svc.get("ports") for name, svc in services.items() if name != "nginx"), "CA-05"
assert services["nginx"]["ports"][0]["host_ip"] == "127.0.0.1", "CA-05"
assert services["queue"]["command"][2] == "queue:work", "CA-06"
assert services["scheduler"]["command"][2] == "schedule:work", "CA-06"
existing = json.loads(subprocess.check_output(
    ["docker", "compose", "-f", "compose.yaml", "-f", "infra/compose/compose.existing-db.yaml",
     "config", "--format", "json"], cwd=root, env=env, text=True,
))
assert existing["networks"]["database"]["external"] is True, "RN-05"
assert "mysql" not in existing["services"], "RN-05"
for name in ("api", "queue", "scheduler"):
    assert existing["services"][name]["environment"]["DB_HOST"] == "arca-mysql-local", "RN-05"
print("api-033 CA-01 a CA-06: comprobaciones de configuración correctas.")

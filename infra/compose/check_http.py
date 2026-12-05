"""Comprueba Nginx y la API local sin alterar los datos de la demo."""

import http.client
import os

port = int(os.environ.get("ARCA_HTTP_PORT", "8088"))
routes = (
    ("api.zoo.rocks", "/up", 200),
    ("dashboard.zoo.rocks", "/ventas", 200),
    ("pwa.zoo.rocks", "/animales", 200),
    ("portal.zoo.rocks", "/", 200),
    ("portal.zoo.rocks", "/no-existe", 404),
    ("portal.zoo.rocks", "/api/v1/no-existe", 404),
    ("api.zoo.rocks", "/media/species-requests/probe.jpg", 403),
)

for host, route, expected in routes:
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        connection.request("GET", route, headers={"Host": host, "Accept": "application/json"})
        response = connection.getresponse()
        if response.status != expected:
            raise SystemExit(f"{host}{route}: HTTP {response.status}, esperado {expected}")
        if host == "portal.zoo.rocks" and route == "/":
            body = response.read()
            if b'content="/api/v1"' not in body:
                raise SystemExit("CA-02: el portal no usa la API de su propio origen.")
        print(f"{host}{route}: HTTP {response.status}")
    finally:
        connection.close()

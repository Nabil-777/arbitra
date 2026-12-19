"""Write the demo realm for the public URL, with a client secret generated for this boot."""

import json
import sys

src, dst, public_url, secret = sys.argv[1:5]
realm = json.load(open(src))
for client in realm["clients"]:
    if client["clientId"] != "arbitra-portal":
        continue
    client["secret"] = secret
    client["redirectUris"] = [f"{public_url}/*"]
    client["webOrigins"] = [public_url]
    client["attributes"]["post.logout.redirect.uris"] = f"{public_url}/*"
json.dump(realm, open(dst, "w"), ensure_ascii=False)

# SAGA-SAGI Launcher Authorization

The launcher authorization API is intentionally separate from the existing `/api/verify` route.

## Endpoint

`POST /api/launcher-authorize`

JSON body:

```json
{
  "phone": "country-code-and-number",
  "serial": "license-serial",
  "deviceId": "stable-random-installation-id"
}
```

A successful response contains a short-lived Ed25519-signed JWT. The launcher must verify the JWT signature, issuer, audience, expiry, phone hash and device hash locally **before** loading the WhatsApp connection module. A failed request, invalid signature, expired token, or mismatched device must stop startup.

The token lifetime is five minutes. The launcher should request a fresh token when it expires. Do not save the phone, serial, private key, or returned token in source control or print them in logs.

## Configure the signing key

Generate one Ed25519 key pair on a trusted computer:

```bash
openssl genpkey -algorithm Ed25519 -out launcher-private.pem
openssl pkey -in launcher-private.pem -pubout -out launcher-public.pem
```

Add the complete contents of `launcher-private.pem` as the Vercel Production and Preview environment variable:

```text
LAUNCHER_ED25519_PRIVATE_KEY
```

Keep the private key only in Vercel's encrypted environment variables and a secure offline backup. Never commit it to GitHub or put it in the WhatsApp bot repository.

Copy only `launcher-public.pem` into the bot project as its public verification key. A public key is not a secret. The launcher must use Node.js `crypto.verify(null, signingInput, publicKey, signature)` for Ed25519 verification; it must not trust a token merely because the API returned HTTP 200.

## Important deployment boundary

This feature branch does not change the production deployment by itself. Review and test it in Preview first. The existing `/api/verify` endpoint and license-management routes are not modified by this change.

# A Big Stick

A coding blog at https://www.abigstick.com, built with [Astro](https://astro.build).

## Develop

```bash
npm install
npm run dev
```

## Publish

```bash
make publish
```

This builds `dist/` and deploys it to Firebase Hosting in the GCP project `enhanced-optics-219215` (named "bigstick"). Run `npx firebase login` once first, with the personal Google account.

## Hosting

- **Domain**: registered at Squarespace, which also serves DNS.
- **Hosting**: Firebase Hosting serves both `abigstick.com` and `www.abigstick.com` over HTTPS with managed certificates. The apex redirects to `www`; set in the Firebase console under Hosting → Custom domains.

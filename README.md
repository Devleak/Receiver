# Grapy Receiver

Static photo dashboard for the Grapy Android app.

## Deploy (GitHub Pages)

1. Put these 4 files in the root of your **Receiver** repo:
   - index.html
   - style.css
   - app.js
   - README.md

2. Repo → Settings → Pages
3. Source: Deploy from a branch → `main` / `(root)`
4. Save

Site will be live at: `https://Devleak.github.io/Receiver/`

## Config

In `app.js` top of file:

```js
const CONFIG = {
    OWNER: 'Devleak',
    REPO: 'Receiver',
    BRANCH: 'main',
    ROOT_PATH: 'stolen',
};
```

## Login

Email + any 6-digit code (fake OTP for now). Session stored in localStorage.

## Expected photo layout

```
stolen/
  img_....jpg          → shows under "All Photos"
```

or

```
stolen/
  device-1/
    img_....jpg
  device-2/
    img_....jpg
```

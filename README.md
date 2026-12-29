# Pfadi Unspunne Registration System Frontend

A registration system for the scout group Pfadi Unspunne. Leaders create
activities in the leader area and parents receive an email with a personal
registration link. Through this link they can register or unregister their
children for the activity and leave a remark, e.g. allergies or a late
arrival. Leaders always have an overview of who is registered and who has not
responded yet.

This repository contains the frontend, built with Vue 3 and Vite. The API is
in [registration-system-api](https://github.com/Pfadi-Unspunne/registration-system-api).

## Screenshots

### Activity overview

The leader area shows all active activities with the registered and not yet
registered participants.

![Activity overview](assets/activity-overview.png)

### Email notification

When a new activity is created, parents receive an email with the activity
details and a personal registration link.

![Email notification](assets/email.png)

### Registration

Parents register their children for an activity and can add a remark.

| Desktop | Mobile |
| --- | --- |
| ![Registration desktop](assets/registration-desktop.png) | ![Registration mobile](assets/registratin-mobile.png) |

## Pages

| Route | Description |
| --- | --- |
| `/` | Activity overview and creation of new activities |
| `/login` | Login for leaders |
| `/users` | Management of participants and parents |
| `/admin` | Management of leaders, levels and filters (admins only) |
| `/register/:registrationId` | Registration page for parents |
| `/signup/:token` | Sets the password of a newly invited leader |

## Backend

`VITE_BACKEND_URL` sets the URL of the API. If it is not set, the dev server
proxies all API requests to `http://localhost:3000`.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
  - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
  - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) to make the TypeScript language service aware of `.vue` types.

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

## License

This project is licensed under the [MIT License](LICENSE).

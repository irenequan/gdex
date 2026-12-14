# GDEx · Global Dermatology Exchange

The main GDEx website, served at https://gdex.netlify.app. The DermPath App lives in its own repository, [gdex-path](https://github.com/irenequan/gdex-path), at https://gdex-path.netlify.app.

Plain HTML and CSS, no build step. Edit the `.html` pages directly. Shared styles and logos are in `assets/`.

## Netlify

- Import this repository as a Netlify project named `gdex`. Leave the base directory, build command and publish directory empty: [netlify.toml](netlify.toml) covers it.
- Turn on **Forms → Enable form detection**, then redeploy. The Join form (`about.html`) and Contact form (`contact.html`) show up under Forms.
- Add an email under **Project configuration → Notifications → Form submission notifications** to receive each message.

## Preview locally

Any static file server works, for example `npx serve .` from this folder.

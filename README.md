# Arqrepo

A repository for architecture. Every building is a folder, every visit is a commit, and GitHub Pages rebuilds the site by itself.

## How it works

1. Open the site on your phone and choose **Add visit**. Photos fill in the pin and the date when they carry them.
2. **Publish** saves the visit to this repository as one commit.
3. The commit starts [the build](.github/workflows/site.yml), and the building has its own page a minute or two later.

There is no server and no database. Unfinished visits stay on the device you wrote them on.

```
content/places/barcelona-pavilion-barcelona/
  place.json                 name, architect, year, position
  2026-10-03-ha2sa/          one person's visit
    visit.json               author, date, photo captions
    notes.md
    r4xqcyqqit.jpg           2000 px
    r4xqcyqqit-thumb.jpg     720 px
```

These are plain files, so you can also edit them on GitHub or from a computer.

## Turn it on

1. The repository has to be public for GitHub Pages to work on a free account: **Settings > General > Change visibility**.
2. **Settings > Pages > Source: GitHub Actions**.
3. **Actions > Build the site > Run workflow**. After this, every publish does it for you.
4. Open the site and sign in. It walks you through creating a GitHub token that can only write to this repository.

For a domain of your own, set it under **Settings > Pages > Custom domain** and run the workflow again.

## Good to know

- Everything published is public, and removed photos stay in the repository's history.
- GitHub Pages allows a site of 1 GB, which is roughly 2,000 photos. After that the photos need another home.
- Hidden data in photos, GPS included, is removed before they leave the device.
- The token is kept in the browser. Sign out on a device you share.
- Only collaborators can publish for now. Anyone else can already propose a building with a pull request that adds a folder.
- Map: [OpenFreeMap](https://openfreemap.org), styled in `lib/map-style.ts`. Building search: OpenStreetMap's [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), which allows one search a second and no search-as-you-type.

## Work on it

Needs Node 20.9 or newer.

```
npm install
npm run dev
```

The name is in `lib/site.ts`, the look in `app/globals.css`.

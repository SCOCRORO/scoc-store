# Changelog

## Unreleased

- Installs on a car with mgu-store: it requires scoc-updater, SCOC's updater beside mgu-store's (met by SCOC's own
  updater where the car has it), and talks to scoc-updater while that one runs.

## 2.0.4

- iDrive 7: the buttons on the driver's side (left): an app's page has its actions down the left beside the
  description, Wi-Fi its panel left of the networks, Store and Installed Restart now then Update all, Settings Check
  now then Add source; Restart head unit stays at the far right.
- iDrive 7, for touch: the pages use the screen's whole width; Settings has Access down the left and the sources
  down the right, each to the bottom bar, the head unit beside the title and Add source with Check now; cards about
  half as tall again, with larger icons, titles and state labels; larger page buttons, Back and Access rows; lists show a scroll bar while they hold more than they show.
- Running now shows why the updater refused a Stop.

## 2.0.3

- Settings → Running now: the apps of ours that run, with the memory each holds and the memory free; Stop for one
  the car does not start again by itself. On iDrive 7 an app's page sets whether it starts with the car (from the next
  start of the head unit). Needs the updater's apps-running.
- SCOC DPF's look: obsidian cards with navy edges and the SCOC stripe; on iDrive 7 the Store shows two rows of
  larger cards (mark, name, publisher, facts and state), with larger state pills and buttons.
- Search also finds a package by its source's repo (owner/name); the Store tab shows the whole catalog again, and on
  iDrive 7 the speller opens empty.
- The car's only store: SCOC Store works with the car's updater (mgu-updater, which it requires), on mgu-store's Store
  engine 0.9.60, in its own look.
- Offers: apps a source sells show on Store as Not owned (or Pending); an offer's page has Scan to buy and Enter licence
  code. An https source's page lists its licence codes, each removable, and Add licence code.
- Cancel on a waiting update's page, and Cancel all on Installed while updates wait.
- Settings: DNS (the network's, Google, Cloudflare, Quad9 or your own, with Test connection) and Storage (space, file
  slots and app IDs); the Store's status line warns when the head unit runs low.
- Adding a GitHub source on a branch: Branch opens its branches, three at a time, with Find branch.
- A source whose catalog is refused says why: Not signed, Catalog expired, Old catalog or Not trusted.
- Starts faster: each screen's starting values as it first opens, pictures decoded by the renderer where it can.

## 1.4.0

- The Store in a Play Store-like look: category tabs (For you, New, Apps, Tools, Updates) beside the SCOC mark, product
  cards with the package's icon, publisher, facts and state, and a bottom bar with Store, Installed, Search, USB and
  Settings on every screen, an app's or source's page included (no bar over a dialog or the keyboard).
- Search from any screen shows its results on the Store tab.
- Update all looks and counts the same on Store and Installed: what it installs now, pressable while an install runs.
- iDrive 7: the screens reach from the top to the bottom bar; the Store shows three rows of cards, USB its stick
  right under the title.
- iDrive 8: two rows of the Store's cards; a page's content centred.
- An app's, a source's and the Settings page say each thing once; a card's secondary line keeps its size, on two lines
  where a narrow card needs it.
- While a drag scrolls the Store's cards, the scroll bar shows once.

## 1.3.0

- Settings in the SCOC Store glass look (iDrive 7 and iDrive 8): the SCOC wordmark beside Settings, frosted glass
  pills for Check now (refresh) and Restart head unit (power), inset-grouped glass cards with hairlines, machined
  dark-titanium squircle icon badges, status pills on Sources needing attention, right-aligned Access values with status
  dots, a tinted Add source pill, and a dedicated carbon BMW MGU card with leaning M stripes.
- Theme atmospheric glow in SCOC M blues (`#0066b1` and `#00a0e9`).

## 1.2.1

- The tile in the car's menu has an id of its own. Until now it had the one of mgu-store's Store, so the menu kept a
  single tile for both and SCOC Store never showed there, installed or not.

## 1.2.0

- The SCOC wordmark (as on scoc.ro, its O a gauge in the M colours) beside "Store" on the Store tab.
- iDrive 7: the menu is a floating tab bar at the bottom (Store, Installed, USB, Settings); the pages take the whole width.
  Settings' Check now and Restart head unit move to its header.
- The featured app's card in scoc.ro's look: near black, the M colours as three leaning stripes behind the icon.
- A darker page lit by two soft brand glows, glass panels, a white-pill filter, quiet outlines for installed apps.

## 1.1.0

- Store opens on the featured app: a wide card (SCOC's indigo into blue) with the app's name, author, a line about it,
  its state as a white pill and its icon large on a soft glow; the focus ring and a press open its page.
- The apps as a store chart: two columns of rows, each with its rank, icon, name, author and state pill, hairlines
  between them (iDrive 7 and iDrive 8).

## 1.0.0

- SCOC Store: the screen of scoc-updater (SCOC_STORE.md), from mgu-store's Store 0.9.48 (GPL-3.0).
- A dark store look: black, grouped cards, squircle app icons, the state of each app as a pill button
  (Install, Update, Installed, Downloading as it fills), a segmented filter, pill buttons, red count badges.
- Its own tile (a shield with a check) and HMI ids: it sits beside mgu-store's Store.

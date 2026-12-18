'use strict';
/**
 * SCOC Store's renderer screens, in iDrive 8 design pixels (2880 x 960; the
 * Store scales them into iDrive 8's box, src/store_compact.js lays the same
 * screens out for iDrive 7's). store,
 * app, confirm (the sheet), installed, usb and settings are IterioDev's App
 * Manager 2 screens (mgu-app-store apps/oap-appmanager/renderer/screens.json
 * @ 4d5f508, the HMI UI builder's export of projects/app-manager.json) with the Store's labels; source, pick, accounts, login, phone,
 * type (his Add repository page's text box and keyboard), wifi (his App Manager 2.0.6's Wi-Fi page), prefer, proxy and stats are the Store's
 * own in the same frame, and offer, branches, dns, storage and running in its layout. Each element is drawn by am_gpu.js; src/store_ui.js gives their values.
 */
module.exports = {
 "design": {
  "w": 2880,
  "h": 960
 },
 "screens": [
  {
   "name": "store",
   "kind": "gpu",
   "title": "SCOC Store",
   "theme": "scoc",
   "bg": "theme",
   "bgArea": "app",
   "components": [
     {
      "name": "spine",
      "rtype": "gpu",
      "gpu": "sideNav",
      "x": 0,
      "y": 100,
      "w": 380,
      "h": 748,
      "opts": {
       "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
       "sel": 0,
       "style": "stepped",
       "brand": "SCOC",
       "footer": "Online"
      }
     },
     {
      "name": "brandLogo",
      "rtype": "gpu",
      "gpu": "logo",
      "x": 132,
      "y": 112,
      "w": 270,
      "h": 76,
      "opts": { "color": "text" }
     },
     {
      "name": "brandLabel",
      "rtype": "gpu",
      "gpu": "text",
      "x": 134,
      "y": 190,
      "w": 270,
      "h": 24,
      "opts": { "text": "STORE", "size": 18, "font": "bold", "align": "left", "color": "dim" }
     },
     {
      "name": "shelfTitle",
      "rtype": "gpu",
      "gpu": "text",
      "x": 132,
      "y": 252,
      "w": 1500,
      "h": 64,
      "opts": { "text": "Discover apps for your BMW", "size": 48, "font": "bold", "align": "left", "color": "text" }
     },
     {
      "name": "shelfSubtitle",
      "rtype": "gpu",
      "gpu": "text",
      "x": 132,
      "y": 316,
      "w": 1600,
      "h": 42,
      "opts": { "text": "Explore apps, upgrades and tools for your iDrive", "size": 26, "font": "label", "align": "left", "color": "dim" }
     },
     {
      "name": "bindingRule",
      "rtype": "gpu",
      "gpu": "rect",
      "x": 380,
      "y": 100,
      "w": 8,
      "h": 748,
      "opts": {
       "color": "accent",
       "radius": 0
      }
     },
     {
      "name": "readinessBar",
      "rtype": "gpu",
      "gpu": "rect",
      "x": 408,
      "y": 114,
      "w": 2436,
      "h": 76,
      "opts": {
       "color": "panel",
       "radius": 10
      }
     },
     {
      "name": "readinessPunch",
      "rtype": "gpu",
      "gpu": "rect",
      "x": 430,
      "y": 136,
      "w": 24,
      "h": 24,
      "opts": {
       "color": "accent",
       "radius": 12
      }
     },
     {
      "name": "readinessTitle",
      "rtype": "gpu",
      "gpu": "text",
      "x": 470,
      "y": 130,
      "w": 620,
      "h": 56,
      "opts": {
       "text": "",
       "size": 40,
       "font": "bold",
       "align": "left",
       "color": "text"
      }
     },
     {
      "name": "updateAll",
      "rtype": "gpu",
      "gpu": "vbutton",
      "x": 1760,
      "y": 114,
      "w": 320,
      "h": 76,
      "opts": {
       "text": "Update all ({0})",
       "vicon": "arrowDown",
       "style": "primary",
       "size": 28,
       "color": "red"
      }
     },
     {
      "name": "searchBtn",
      "rtype": "gpu",
      "gpu": "vbutton",
      "x": 2100,
      "y": 114,
      "w": 220,
      "h": 76,
      "opts": {
       "text": "Search",
       "vicon": "",
       "style": "outline",
       "size": 28
      }
     },
     {
      "name": "restartBtn",
      "rtype": "gpu",
      "gpu": "vbutton",
      "x": 2340,
      "y": 114,
      "w": 440,
      "h": 76,
      "opts": {
       "text": "Restart now",
       "vicon": "refresh",
       "style": "primary",
       "size": 28,
       "color": "red"
      }
     },
     {
      "name": "safeModeOff",
      "rtype": "gpu",
      "gpu": "vbutton",
      "x": 2340,
      "y": 114,
      "w": 440,
      "h": 76,
      "opts": {
       "text": "Leave safe mode",
       "vicon": "unlock",
       "style": "primary",
       "size": 22,
       "color": "accent",
       "hidden": true
      },
      "onTap": "event:safeModeOff"
     },
     {
      "name": "filter",
      "rtype": "gpu",
      "gpu": "tabs",
      "x": 520,
      "y": 124,
      "w": 2180,
      "h": 70,
      "opts": {
       "items": "For you,New,Apps,Tools,Updates",
       "sel": 0,
       "style": "underline",
       "size": 28
      }
     },
     {
      "name": "searchStatus",
      "rtype": "gpu",
      "gpu": "text",
      "x": 960,
      "y": 210,
      "w": 1880,
      "h": 64,
      "opts": {
       "text": "",
       "size": 26,
       "font": "label",
       "align": "left",
       "color": "accent"
      }
     },
     {
      "name": "hero",
      "rtype": "gpu",
      "gpu": "hero",
      "x": 408,
      "y": 300,
      "w": 2436,
      "h": 180,
      "opts": {
       "hidden": true,
       "shift": {
        "grid": [0, 0, 300, -300],
        "chartPanel": [0, 0, 300, -300]
       }
      }
     },
     {
      "name": "chartPanel",
      "rtype": "gpu",
      "gpu": "rect",
      "x": 404,
      "y": 296,
      "w": 2444,
      "h": 712,
      "opts": {
       "color": "none",
       "radius": 24
      }
     },
     {
      "name": "grid",
      "rtype": "gpu",
      "gpu": "appGrid",
      "x": 408,
      "y": 400,
      "w": 2436,
      "h": 420,
      "opts": {
       "items": "",
       "cols": 2,
      "tileH": 210,
       "style": "play",
       "rank": true,
       "titleSize": 34,
       "subSize": 26,
       "empty": ""
      }
     },
     {
      "name": "bottomNav",
      "rtype": "gpu",
      "gpu": "sideNav",
      "x": 126,
      "y": 842,
      "w": 2714,
      "h": 100,
      "opts": { "items": "", "sel": 0, "style": "bottom" }
     }
   ],
   "entry": true
  },
  {
   "name": "app",
   "kind": "gpu",
   "title": "SCOC Store",
   "theme": "scoc",
   "bg": "theme",
   "bgArea": "app",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "accent"
     },
     "onTap": "event:back"
    },
    {
     "name": "icon",
     "rtype": "gpu",
     "gpu": "appIcon",
     "x": 630,
     "y": 150,
     "w": 300,
     "h": 300,
     "opts": {
      "vicon": "gauge",
      "colors": "#E4002B,#700016",
      "badge": "update"
     }
    },
    {
     "name": "name",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1000,
     "y": 166,
     "w": 1200,
     "h": 120,
     "opts": {
      "text": "",
      "size": 96,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "author",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1004,
     "y": 272,
     "w": 1100,
     "h": 50,
     "opts": {
      "text": "",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "facts",
     "rtype": "gpu",
     "gpu": "chips",
     "x": 1000,
     "y": 352,
     "w": 1080,
     "h": 68,
     "opts": {
      "items": ""
     }
    },
    {
     "name": "infoPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 500,
     "w": 1590,
     "h": 220,
     "opts": {
      "glass": true,
      "radius": 28
     }
    },
    {
     "name": "errorPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 500,
     "w": 1590,
     "h": 220,
     "opts": { "glass": true, "radius": 28, "hidden": true }
    },
    {
     "name": "errorAccent",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 504,
     "y": 500,
     "w": 1542,
     "h": 4,
     "opts": { "color": "#E4002B", "radius": 2, "hidden": true }
    },
    {
     "name": "desc",
     "rtype": "gpu",
     "gpu": "text",
     "x": 516,
     "y": 530,
     "w": 1518,
     "h": 160,
     "opts": {
      "text": "",
      "size": 38,
      "wrap": true,
      "color": "text"
     }
    },
    {
     "name": "panel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 2100,
     "y": 136,
     "w": 740,
     "h": 620,
     "opts": {
      "glass": true,
      "radius": 28
     }
    },
    {
     "name": "releaseDivider",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 2140,
     "y": 344,
     "w": 660,
     "h": 2,
     "opts": {
      "color": "#343943",
      "radius": 1
     }
    },
    {
     "name": "instLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
      "y": 207,
     "w": 340,
     "h": 43,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "instValue",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
      "y": 255,
     "w": 340,
     "h": 80,
     "opts": {
      "text": "",
      "size": 64,
      "font": "num",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "availLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2500,
      "y": 207,
     "w": 300,
     "h": 43,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "availValue",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2500,
      "y": 255,
     "w": 300,
     "h": 80,
     "opts": {
      "text": "",
      "size": 64,
      "font": "num",
      "align": "left",
      "color": "accent"
     }
    },
    {
     "name": "note1",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
      "y": 370,
     "w": 660,
     "h": 40,
     "opts": {
      "text": "",
      "size": 32,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "note2",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
      "y": 414,
     "w": 660,
     "h": 40,
     "opts": {
      "text": "",
      "size": 32,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "note3",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
      "y": 458,
     "w": 660,
     "h": 40,
     "opts": {
      "text": "",
      "size": 32,
      "font": "label",
      "align": "left",
      "color": "#E2A33A"
     }
    },
    {
     "name": "progress",
     "rtype": "gpu",
     "gpu": "progress",
     "x": 2140,
     "y": 470,
     "w": 660,
     "h": 124,
     "opts": {
      "label": "Downloading",
      "right": "42 %",
      "sub": "0.8 of 2.0 MB",
      "value": 42,
      "percent": false,
      "size": 34,
      "hidden": true
     }
    },
    {
     "name": "primary",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2140,
     "y": 496,
     "w": 660,
     "h": 110,
     "opts": {
      "text": "",
      "vicon": "arrowDown",
      "style": "primary",
      "color": "accent"
     },
     "onTap": "event:primary"
    },
    {
     "name": "secondary",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2140,
     "y": 622,
     "w": 660,
     "h": 100,
     "opts": {
      "text": "",
      "vicon": "trash",
      "style": "outline"
     },
     "onTap": "event:secondary"
    },
    {
     "name": "problem",
     "rtype": "gpu",
     "gpu": "text",
     "x": 516,
     "y": 730,
     "w": 1538,
     "h": 90,
     "opts": {
      "text": "",
      "size": 36,
      "font": "label",
      "align": "left",
      "color": "#E2A33A",
      "wrap": true
     }
    },
    {
     "name": "startPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 740,
     "w": 1590,
     "h": 124,
     "opts": {
      "glass": true,
      "radius": 28,
      "hidden": true
     }
    },
    {
     "name": "startRow",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 496,
     "y": 748,
     "w": 1558,
     "h": 108,
     "opts": {
      "items": [],
      "rowH": 108,
      "style": "grouped",
      "hidden": true,
      "shift": {
       "problem": [
        0,
        0,
        136,
        0
       ]
      }
     }
    },
   ]
  },
  {
   "name": "confirm",
   "kind": "gpu",
   "title": "SCOC Store",
   "theme": "scoc",
   "bg": "theme",
   "bgArea": "app",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "",
      "sel": 0
     }
    },
    {
     "name": "sheet",
     "rtype": "gpu",
     "gpu": "sheet",
     "x": 900,
     "y": 250,
     "w": 1500,
     "h": 520,
     "opts": {
      "radius": 34
     }
    },
    {
     "name": "icon",
     "rtype": "gpu",
     "gpu": "appIcon",
     "x": 960,
     "y": 310,
     "w": 150,
     "h": 150,
     "opts": {
      "vicon": "gauge",
      "colors": "#E4002B,#700016"
     }
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1150,
     "y": 290,
     "w": 1200,
     "h": 70,
     "opts": {
      "text": "",
      "size": 56,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "text",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1150,
     "y": 362,
     "w": 1200,
     "h": 90,
     "opts": {
      "text": "",
      "size": 36,
      "font": "label",
      "align": "left",
      "color": "dim",
      "wrap": true
     }
    },
    {
     "name": "also",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 1150,
     "y": 466,
     "w": 1190,
     "h": 80,
     "opts": {
      "text": "Remove all",
      "vicon": "trash",
      "style": "outline",
      "size": 32,
      "hidden": true
     },
     "onTap": "event:also"
    },
    {
     "name": "now",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 960,
     "y": 560,
     "w": 680,
     "h": 130,
     "opts": {
      "text": "Restart now",
      "vicon": "refresh",
      "style": "primary",
      "color": "red"
     },
     "onTap": "event:restartNow"
    },
    {
     "name": "later",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 1660,
     "y": 560,
     "w": 680,
     "h": 130,
     "opts": {
      "text": "At the next start",
      "vicon": "clock",
      "style": "outline"
     },
     "onTap": "event:later"
    },
    {
     "name": "note",
     "rtype": "gpu",
     "gpu": "text",
     "x": 960,
     "y": 716,
     "w": 1380,
     "h": 38,
     "opts": {
      "text": "",
      "size": 30,
      "font": "label",
      "align": "center",
      "color": "dim"
     }
    }
   ]
  },
  {
   "name": "installed",
   "kind": "gpu",
   "title": "SCOC Store",
   "theme": "scoc",
   "bg": "theme",
   "bgArea": "app",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "",
      "sel": 1
     }
    },
    { "name": "brandLogo", "rtype": "gpu", "gpu": "logo", "x": 132, "y": 112, "w": 270, "h": 76, "opts": { "color": "text" } },
    { "name": "brandLabel", "rtype": "gpu", "gpu": "text", "x": 134, "y": 190, "w": 270, "h": 24,
      "opts": { "text": "STORE", "size": 18, "font": "bold", "align": "left", "color": "dim" } },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 480,
     "y": 138,
     "w": 1200,
     "h": 90,
     "opts": {
      "text": "Installed",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "subtitle",
     "rtype": "gpu",
     "gpu": "text",
     "x": 480,
     "y": 227,
     "w": 1300,
     "h": 43,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "updateAll",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2300,
     "y": 140,
     "w": 540,
     "h": 100,
     "opts": {
      "text": "",
      "vicon": "arrowDown",
      "style": "primary",
      "color": "red"
     },
     "onTap": "event:updateAll"
    },
    {
     "name": "restartNow",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2300,
     "y": 140,
     "w": 540,
     "h": 100,
     "opts": {
      "text": "Restart now",
      "vicon": "refresh",
      "style": "primary",
      "size": 34,
      "color": "red",
      "hidden": true,
      "shift": {
       "updateAll": [
        -564,
        0
       ],
       "subtitle": [
        0,
        -70
       ]
      }
     },
     "onTap": "event:restartNow"
    },
    {
     "name": "instTabs",
     "rtype": "gpu",
     "gpu": "tabs",
     "x": 490,
     "y": 230,
     "w": 600,
     "h": 60,
     "opts": {
      "items": "Apps,Tools",
      "sel": 0,
      "style": "underline",
      "hidden": true
     }
    },
    {
     "name": "appsLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 490,
     "y": 278,
     "w": 400,
     "h": 32,
     "opts": {
      "text": "APPS",
      "size": 28,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "appsPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 316,
      "w": 2360,
      "h": 240,
     "opts": {
      "color": "none",
      "radius": 16
     }
    },
    {
     "name": "apps",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 480,
     "y": 316,
      "w": 2360,
      "h": 240,
     "opts": {
      "items": "",
      "rowH": 116,
      "style": "cards",
      "titleSize": 30,
      "subSize": 20,
      "empty": "No apps installed"
     }
    },
    {
     "name": "svcLabel",
     "rtype": "gpu",
     "gpu": "text",
      "x": 490,
      "y": 572,
     "w": 600,
     "h": 32,
     "opts": {
      "text": "HEAD-UNIT TOOLS",
      "size": 28,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "svcPanel",
     "rtype": "gpu",
     "gpu": "rect",
      "x": 480,
      "y": 604,
      "w": 2360,
      "h": 236,
     "opts": {
      "glass": true,
      "radius": 16
     }
    },
    {
     "name": "services",
     "rtype": "gpu",
     "gpu": "appList",
      "x": 492,
      "y": 612,
      "w": 2336,
      "h": 220,
     "opts": {
      "items": "",
      "rowH": 108,
      "style": "cards",
      "titleSize": 28,
      "subSize": 18
     }
    },
    { "name": "bottomNav", "rtype": "gpu", "gpu": "sideNav", "x": 126, "y": 842, "w": 2714, "h": 100,
      "opts": { "items": "", "sel": 1, "style": "bottom" } }
   ]
  },
  {
   "name": "usb",
   "kind": "gpu",
   "title": "SCOC Store",
   "theme": "scoc",
   "bg": "theme",
   "bgArea": "app",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "",
      "sel": 2
     }
    },
    { "name": "brandLogo", "rtype": "gpu", "gpu": "logo", "x": 132, "y": 112, "w": 270, "h": 76, "opts": { "color": "text" } },
    { "name": "brandLabel", "rtype": "gpu", "gpu": "text", "x": 134, "y": 190, "w": 270, "h": 24,
      "opts": { "text": "STORE", "size": 18, "font": "bold", "align": "left", "color": "dim" } },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 480,
     "y": 138,
     "w": 1200,
     "h": 90,
     "opts": {
      "text": "USB",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "subtitle",
     "rtype": "gpu",
     "gpu": "text",
     "x": 480,
     "y": 227,
     "w": 1300,
     "h": 43,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "usbDevicePanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 460,
     "y": 292,
     "w": 2380,
     "h": 124,
     "opts": { "glass": true, "radius": 24 }
    },
    {
     "name": "usbDeviceIcon",
     "rtype": "gpu",
     "gpu": "appIcon",
     "x": 492,
     "y": 316,
     "w": 76,
     "h": 76,
     "opts": { "vicon": "usb", "kind": "service", "colors": "#171A21,#111317", "glyphColor": "#00A0E9" }
    },
    {
     "name": "usbDeviceLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 590,
     "y": 306,
     "w": 700,
     "h": 28,
     "opts": { "text": "USB", "size": 22, "font": "bold", "align": "left", "color": "#92969E" }
    },
    {
     "name": "usbDeviceName",
     "rtype": "gpu",
     "gpu": "text",
     "x": 590,
     "y": 340,
     "w": 1200,
     "h": 48,
     "opts": { "text": "", "size": 40, "font": "bold", "align": "left", "color": "#F4F4F2" }
    },
    {
     "name": "usbDeviceMeta",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1880,
     "y": 344,
     "w": 900,
     "h": 40,
     "opts": { "text": "", "size": 28, "font": "label", "align": "right", "color": "#92969E" }
    },
    {
     "name": "usbPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 460,
     "y": 434,
     "w": 2380,
     "h": 406,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "grid",
     "rtype": "gpu",
     "gpu": "appGrid",
     "x": 460,
     "y": 434,
     "w": 2380,
     "h": 406,
     "opts": {
      "items": "",
      "cols": 3,
      "tileH": 210,
      "style": "play",
      "rank": true,
      "titleSize": 34,
      "subSize": 26,
      "empty": ""
     }
    },
    { "name": "bottomNav", "rtype": "gpu", "gpu": "sideNav", "x": 126, "y": 842, "w": 2714, "h": 100,
      "opts": { "items": "", "sel": 3, "style": "bottom" } }
   ]
  },
  {
   "name": "settings",
   "kind": "gpu",
   "title": "SCOC Store",
   "theme": "scoc",
   "bg": "theme",
   "bgArea": "app",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "",
      "sel": 3
     }
    },
    { "name": "brandLogo", "rtype": "gpu", "gpu": "logo", "x": 132, "y": 112, "w": 270, "h": 76, "opts": { "color": "text" } },
    { "name": "brandLabel", "rtype": "gpu", "gpu": "text", "x": 134, "y": 190, "w": 270, "h": 24,
      "opts": { "text": "STORE", "size": 18, "font": "bold", "align": "left", "color": "dim" } },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 516,
     "y": 138,
     "w": 900,
     "h": 90,
     "opts": {
      "text": "Settings",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "note",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1020,
     "y": 162,
     "w": 900,
     "h": 43,
     "opts": {
      "text": "",
      "size": 32,
      "font": "label",
      "align": "left",
      "color": "#E2A33A",
      "after": "title"
     }
    },
    {
     "name": "reposLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1598,
     "y": 274,
     "w": 600,
     "h": 34,
     "opts": {
      "text": "SOURCES",
      "size": 28,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "reposPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 1590,
     "y": 322,
     "w": 1250,
     "h": 518,
     "opts": {
      "color": "none",
      "radius": 16
     }
    },
    {
     "name": "repos",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 1590,
     "y": 322,
     "w": 1250,
     "h": 518,
     "opts": {
      "items": "",
      "rowH": 164,
      "style": "cards",
      "titleSize": 38,
      "subSize": 28,
      "ctlK": 0.95
     }
    },
    {
     "name": "addRepo",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2510,
     "y": 250,
     "w": 330,
     "h": 62,
     "opts": {
      "text": "Add source",
      "vicon": "plus",
      "style": "tinted",
      "size": 28,
      "color": "accent"
     },
     "onTap": "event:addRepo"
    },
    {
     "name": "connLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 490,
     "y": 444,
     "w": 600,
     "h": 34,
     "opts": {
      "text": "ACCESS",
      "size": 28,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "connPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 484,
     "w": 1060,
     "h": 356,
     "opts": {
      "glass": true,
      "radius": 16
     }
    },
    {
     "name": "access",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 496,
     "y": 492,
     "w": 1028,
     "h": 340,
     "opts": {
      "items": [],
      "rowH": 69,
      "fit": true,
      "style": "grouped",
      "valueRight": true,
      "titleSize": 31,
      "subSize": 25,
      "ctlK": 0.85
     }
    },
    {
     "name": "unitPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 282,
     "w": 1060,
     "h": 132,
     "opts": {
      "glass": true,
      "radius": 16,
      "accent": "scoc"
     }
    },
    {
     "name": "unitLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 480,
     "y": 250,
     "w": 600,
     "h": 30,
     "opts": {
      "text": "HEAD UNIT",
      "size": 28,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "unit",
     "rtype": "gpu",
     "gpu": "text",
     "x": 514,
     "y": 306,
     "w": 840,
     "h": 42,
     "opts": {
      "text": "",
      "size": 32,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "versions",
     "rtype": "gpu",
     "gpu": "text",
     "x": 514,
     "y": 354,
     "w": 840,
     "h": 48,
     "opts": {
      "text": "",
      "size": 24,
      "font": "label",
      "align": "left",
      "color": "dim",
      "wrap": true
     }
    },
    {
     "name": "checkNow",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 1940,
     "y": 138,
     "w": 410,
     "h": 78,
     "opts": {
      "text": "Check now",
      "vicon": "refresh",
      "style": "outline",
      "size": 29
     },
     "onTap": "event:checkNow"
    },
    {
     "name": "restart",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2370,
     "y": 138,
     "w": 470,
     "h": 78,
     "opts": {
      "text": "Restart head unit",
      "vicon": "power",
      "style": "tinted",
      "size": 29,
      "color": "red"
     },
     "onTap": "event:restart"
    },
    { "name": "bottomNav", "rtype": "gpu", "gpu": "sideNav", "x": 126, "y": 842, "w": 2714, "h": 100,
      "opts": { "items": "", "sel": 4, "style": "bottom" } }
   ]
  },
  {
   "kind": "gpu",
   "name": "source",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "icon",
     "rtype": "gpu",
     "gpu": "appIcon",
     "x": 630,
     "y": 150,
     "w": 220,
     "h": 220,
     "opts": {
      "vicon": "lock",
      "kind": "service",
      "colors": "#171A21,#111317"
     }
    },
    {
     "name": "name",
     "rtype": "gpu",
     "gpu": "text",
     "x": 900,
     "y": 166,
     "w": 1200,
     "h": 110,
     "opts": {
      "text": "",
      "size": 80,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "state",
     "rtype": "gpu",
     "gpu": "text",
     "x": 904,
     "y": 262,
     "w": 1100,
     "h": 50,
     "opts": {
      "text": "",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "facts",
     "rtype": "gpu",
     "gpu": "chips",
     "x": 900,
     "y": 340,
     "w": 1180,
     "h": 68,
     "opts": {
      "items": []
     }
    },
    {
     "name": "sourceDiagLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 490,
     "y": 430,
     "w": 900,
     "h": 30,
     "opts": {
      "text": "Error",
      "size": 24,
      "font": "bold",
      "align": "left",
      "color": "#E2A33A",
      "hidden": true
     }
    },
    {
     "name": "sourceDetailsPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 466,
     "w": 1560,
     "h": 236,
     "opts": {
      "glass": true,
      "radius": 24
     }
    },
    {
     "name": "sourceDetailsMeta",
     "rtype": "gpu",
     "gpu": "text",
     "x": 516,
     "y": 504,
     "w": 1480,
     "h": 210,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "#F4F4F2",
      "wrap": true
     }
    },
    {
     "name": "sourceDiagPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 466,
     "w": 1560,
     "h": 236,
     "opts": {
      "glass": true,
      "radius": 24,
      "hidden": true
     }
    },
    {
     "name": "desc",
     "rtype": "gpu",
     "gpu": "text",
     "x": 516,
     "y": 504,
     "w": 1488,
     "h": 210,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
     "color": "#F4F4F2",
      "wrap": true
     }
    },
    {
     "name": "sourceStatusPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 2100,
     "y": 136,
     "w": 740,
     "h": 700,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "sourceStatus",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
     "y": 250,
     "w": 660,
     "h": 88,
     "opts": {
      "text": "",
      "size": 54,
      "font": "bold",
      "align": "left",
      "color": "#3BE37A"
     }
    },
    {
     "name": "sourceStatusMeta",
     "rtype": "gpu",
     "x": 2140,
     "y": 360,
     "w": 660,
     "h": 220,
     "gpu": "text",
     "opts": {
      "text": "",
      "size": 31,
      "font": "label",
      "align": "left",
      "color": "#92969E",
      "wrap": true
     }
    },
    {
     "name": "panel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 2100,
     "y": 136,
     "w": 740,
     "h": 700,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "appLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
     "y": 180,
     "w": 660,
     "h": 48,
     "opts": {
      "text": "Install on GitHub",
      "size": 38,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "appQr",
     "rtype": "gpu",
     "gpu": "qr",
     "x": 2240,
     "y": 250,
     "w": 460,
     "h": 460,
     "opts": {
      "text": ""
     }
    },
    {
     "name": "appUrl",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
     "y": 730,
     "w": 660,
     "h": 36,
     "opts": {
      "text": "",
      "size": 26,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "codes",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 2120,
     "y": 160,
     "w": 700,
     "h": 480,
     "opts": {
      "items": [],
      "rowH": 120,
      "empty": "",
      "style": "grouped"
     }
    },
    {
     "name": "codeNote",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
     "y": 652,
     "w": 660,
     "h": 60,
     "opts": {
      "text": "",
      "size": 30,
      "font": "label",
      "align": "left",
      "color": "#E2A33A",
      "wrap": true
     }
    },
    {
     "name": "addCode",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2140,
     "y": 724,
     "w": 660,
     "h": 96,
     "opts": {
      "text": "Add licence code",
      "vicon": "plus",
      "style": "outline",
      "hidden": true
     },
     "onTap": "event:addCode"
    },
    {
     "name": "remove",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 720,
     "w": 520,
     "h": 106,
     "opts": {
      "text": "Remove",
      "vicon": "trash",
      "style": "outline"
     },
     "onTap": "event:remove"
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "accounts",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1200,
     "h": 90,
     "opts": {
      "text": "Accounts",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "status",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 227,
     "w": 1600,
     "h": 43,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "listPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 292,
     "w": 1800,
     "h": 320,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "list",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 304,
     "w": 1768,
     "h": 296,
     "opts": {
      "items": [],
      "rowH": 120,
      "style": "grouped",
      "empty": "None"
     }
    },
    {
     "name": "signIn",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 610,
     "y": 648,
     "w": 800,
     "h": 106,
     "opts": {
      "text": "Sign in with GitHub",
      "vicon": "plus",
      "style": "primary",
      "color": "accent"
     },
     "onTap": "event:signIn"
    },
    {
     "name": "addToken",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 1440,
     "y": 648,
     "w": 720,
     "h": 106,
     "opts": {
      "text": "Add token",
      "vicon": "plus",
      "style": "outline"
     },
     "onTap": "event:addToken"
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "offer",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "icon",
     "rtype": "gpu",
     "gpu": "appIcon",
     "x": 630,
     "y": 150,
     "w": 300,
     "h": 300,
     "opts": {
      "vicon": "",
      "colors": "#171A21,#111317"
     }
    },
    {
     "name": "name",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1000,
     "y": 161,
     "w": 1060,
     "h": 120,
     "opts": {
      "text": "",
      "size": 96,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "author",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1004,
     "y": 272,
     "w": 1060,
     "h": 50,
     "opts": {
      "text": "",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "facts",
     "rtype": "gpu",
     "gpu": "chips",
     "x": 1000,
     "y": 352,
     "w": 1060,
     "h": 68,
     "opts": {
      "items": []
     }
    },
    {
     "name": "infoPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 466,
     "w": 1560,
     "h": 360,
     "opts": {
      "glass": true,
      "radius": 24
     }
    },
    {
     "name": "desc",
     "rtype": "gpu",
     "gpu": "text",
     "x": 516,
     "y": 504,
     "w": 1488,
     "h": 300,
     "opts": {
      "text": "",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "text",
      "wrap": true
     }
    },
    {
     "name": "panel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 2100,
     "y": 136,
     "w": 740,
     "h": 700,
     "opts": {
      "color": "none",
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "qrLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
     "y": 152,
     "w": 660,
     "h": 48,
     "opts": {
      "text": "",
      "size": 36,
      "font": "bold",
      "align": "center",
      "color": "text"
     }
    },
    {
     "name": "qr",
     "rtype": "gpu",
     "gpu": "qr",
     "x": 2260,
     "y": 210,
     "w": 420,
     "h": 420,
     "opts": {
      "text": ""
     }
    },
    {
     "name": "note",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
     "y": 646,
     "w": 660,
     "h": 60,
     "opts": {
      "text": "",
      "size": 30,
      "font": "label",
      "align": "left",
      "color": "#E2A33A",
      "wrap": true
     }
    },
    {
     "name": "code",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2140,
     "y": 714,
     "w": 660,
     "h": 106,
     "opts": {
      "text": "Enter licence code",
      "vicon": "plus",
      "style": "primary",
      "color": "accent"
     },
     "onTap": "event:code"
    },
    {
     "name": "status",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
     "y": 560,
     "w": 660,
     "h": 128,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "text",
      "wrap": true
     }
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "pick",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1600,
     "h": 90,
     "opts": {
      "text": "",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "statusPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 292,
     "w": 1500,
     "h": 210,
     "opts": { "glass": true, "radius": 30, "hidden": true }
    },
    {
     "name": "statusIcon",
     "rtype": "gpu",
     "gpu": "appIcon",
     "x": 646,
     "y": 344,
     "w": 96,
     "h": 96,
     "opts": { "vicon": "warning", "kind": "service", "colors": "#171A21,#111317", "glyphColor": "#E2A33A", "hidden": true }
    },
    {
     "name": "status",
     "rtype": "gpu",
     "gpu": "text",
     "x": 770,
     "y": 354,
     "w": 1200,
     "h": 70,
     "opts": {
      "text": "",
      "size": 44,
      "font": "bold",
      "align": "left",
      "color": "#E2A33A"
     }
    },
    {
     "name": "listPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 292,
     "w": 1500,
     "h": 400,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "list",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 304,
     "w": 1468,
     "h": 376,
     "opts": {
      "items": [],
      "rowH": 120,
      "style": "grouped",
      "empty": ""
     }
    },
    {
     "name": "signIn",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 610,
     "y": 650,
     "w": 760,
     "h": 106,
     "opts": {
      "text": "Sign in with GitHub",
      "vicon": "plus",
      "style": "primary",
      "color": "accent"
     },
     "onTap": "event:signIn"
    },
    {
     "name": "addToken",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 1400,
     "y": 650,
     "w": 560,
     "h": 106,
     "opts": {
      "text": "Add token",
      "vicon": "plus",
      "style": "outline"
     },
     "onTap": "event:addToken"
    },
    {
     "name": "retry",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 610,
     "y": 650,
     "w": 560,
     "h": 106,
     "opts": {
      "text": "Try again",
      "vicon": "refresh",
      "style": "outline"
     },
     "onTap": "event:retry"
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "branches",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1600,
     "h": 90,
     "opts": {
      "text": "",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "search",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2210,
     "y": 138,
     "w": 600,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "search",
      "style": "tinted",
      "size": 36
     },
     "onTap": "event:search"
    },
    {
     "name": "listPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 262,
     "w": 2200,
     "h": 456,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "list",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 274,
     "w": 2168,
     "h": 432,
     "opts": {
      "items": "",
      "rowH": 144,
      "style": "grouped",
      "empty": ""
     }
    },
    {
     "name": "prev",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 610,
     "y": 738,
     "w": 560,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "outline",
      "size": 36
     },
     "onTap": "event:prev"
    },
    {
     "name": "next",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 1190,
     "y": 738,
     "w": 560,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "forward",
      "style": "outline",
      "size": 36
     },
     "onTap": "event:next"
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "login",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1600,
     "h": 90,
     "opts": {
      "text": "Sign in with GitHub",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "qr",
     "rtype": "gpu",
     "gpu": "qr",
     "x": 610,
     "y": 290,
     "w": 520,
     "h": 520,
     "opts": {
      "text": ""
     }
    },
    {
     "name": "code",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1220,
     "y": 330,
     "w": 1400,
     "h": 140,
     "opts": {
      "text": "",
      "size": 120,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "url",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1224,
     "y": 500,
     "w": 1400,
     "h": 50,
     "opts": {
      "text": "",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "status",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1224,
     "y": 580,
     "w": 1400,
     "h": 50,
     "opts": {
      "text": "",
      "size": 38,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "cancel",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 1220,
     "y": 700,
     "w": 520,
     "h": 106,
     "opts": {
      "text": "Cancel",
      "style": "outline"
     },
     "onTap": "event:cancel"
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "phone",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1200,
     "h": 90,
     "opts": {
      "text": "Phone access",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "togglePanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 292,
     "w": 1100,
     "h": 144,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "toggleRow",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 304,
     "w": 1068,
     "h": 120,
     "opts": {
      "items": [],
      "rowH": 120,
      "style": "grouped"
     }
    },
    {
     "name": "url",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 466,
     "w": 1100,
     "h": 200,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim",
      "wrap": true
     }
    },
    {
     "name": "error",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 680,
     "w": 1100,
     "h": 120,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "#E2A33A",
      "wrap": true
     }
    },
    {
     "name": "qr",
     "rtype": "gpu",
     "gpu": "qr",
     "x": 1900,
     "y": 220,
     "w": 600,
     "h": 600,
     "opts": {
      "text": ""
     }
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "type",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 2200,
     "h": 90,
     "opts": {
      "text": "",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "field",
     "rtype": "gpu",
     "gpu": "field",
     "x": 480,
     "y": 258,
     "w": 2360,
     "h": 96,
     "opts": {
      "text": "",
      "caret": true,
      "focus": true,
      "size": 40
     }
    },
    {
     "name": "keyboard",
     "rtype": "gpu",
     "gpu": "keyboard",
     "x": 480,
     "y": 372,
     "w": 2360,
     "h": 462,
     "opts": {
      "shift": false
     }
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "wifi",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 800,
     "h": 90,
     "opts": {
      "text": "Wi-Fi",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "subtitle",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 227,
     "w": 1400,
     "h": 43,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "allowPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 292,
     "w": 1560,
     "h": 124,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "allow5",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 496,
     "y": 300,
     "w": 1528,
     "h": 108,
     "opts": {
      "items": [],
      "rowH": 108,
      "style": "grouped"
     }
    },
    {
     "name": "netPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 480,
     "y": 428,
     "w": 1560,
     "h": 408,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "networks",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 496,
     "y": 438,
     "w": 1528,
     "h": 388,
     "opts": {
      "items": [],
      "rowH": 96,
      "style": "grouped",
      "empty": ""
     }
    },
    {
     "name": "panel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 2100,
     "y": 136,
     "w": 740,
     "h": 700,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "icon",
     "rtype": "gpu",
     "gpu": "appIcon",
     "x": 2140,
     "y": 176,
     "w": 120,
     "h": 120,
     "opts": {
      "vicon": "wifi",
      "kind": "app",
      "colors": "#171A21,#111317"
     }
    },
    {
     "name": "state",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2290,
     "y": 192,
     "w": 510,
     "h": 48,
     "opts": {
      "text": "",
      "size": 38,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "info",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2290,
     "y": 248,
     "w": 510,
     "h": 40,
     "opts": {
      "text": "",
      "size": 30,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "note",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2140,
     "y": 336,
     "w": 660,
     "h": 130,
     "opts": {
      "text": "",
      "size": 32,
      "font": "label",
      "align": "left",
      "color": "#E2A33A",
      "wrap": true
     }
    },
    {
     "name": "power",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2140,
     "y": 496,
     "w": 660,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "wifi",
      "style": "outline"
     },
     "onTap": "event:power"
    },
    {
     "name": "scan",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 2140,
     "y": 608,
     "w": 660,
     "h": 96,
     "opts": {
      "text": "Scan",
      "vicon": "refresh",
      "style": "outline"
     },
     "onTap": "event:scan"
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "prefer",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1600,
     "h": 90,
     "opts": {
      "text": "Preferred connection",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "status",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 227,
     "w": 1600,
     "h": 43,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "listPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 292,
     "w": 1500,
     "h": 420,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "list",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 304,
     "w": 1468,
     "h": 396,
     "opts": {
      "items": [],
      "rowH": 99,
      "style": "grouped",
      "empty": ""
     }
    },
    {
     "name": "usbPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 724,
     "w": 1500,
     "h": 116,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "usbPhone",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 734,
     "w": 1468,
     "h": 96,
     "opts": {
      "items": [],
      "rowH": 96,
      "style": "grouped",
      "empty": ""
     }
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "dns",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1600,
     "h": 90,
     "opts": {
      "text": "DNS",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "status",
     "rtype": "gpu",
     "gpu": "text",
     "x": 940,
     "y": 170,
     "w": 1170,
     "h": 48,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "rowsPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 252,
     "w": 1500,
     "h": 600,
     "opts": {
      "glass": true,
      "radius": 30,
      "hidden": true
     }
    },
    {
     "name": "rows",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 264,
     "w": 1468,
     "h": 576,
     "opts": {
      "items": "",
      "rowH": 96,
      "style": "grouped",
      "empty": ""
     }
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "proxy",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1600,
     "h": 90,
     "opts": {
      "text": "Proxy",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "rowsPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 292,
     "w": 1500,
     "h": 264,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "rows",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 304,
     "w": 1468,
     "h": 240,
     "opts": {
      "items": [],
      "rowH": 120,
      "style": "grouped",
      "empty": ""
     }
    },
    {
     "name": "errorPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 584,
     "w": 1500,
     "h": 160,
     "opts": { "glass": true, "radius": 24, "hidden": true }
    },
    {
     "name": "errorIcon",
     "rtype": "gpu",
     "gpu": "appIcon",
     "x": 646,
     "y": 628,
     "w": 72,
     "h": 72,
     "opts": { "vicon": "warning", "kind": "service", "colors": "#171A21,#111317", "glyphColor": "#E2A33A", "hidden": true }
    },
    {
     "name": "error",
     "rtype": "gpu",
     "gpu": "text",
     "x": 740,
     "y": 612,
     "w": 1320,
     "h": 100,
     "opts": {
      "text": "",
      "size": 32,
      "font": "label",
      "align": "left",
      "color": "#E2A33A",
      "wrap": true
     }
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "stats",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1600,
     "h": 90,
     "opts": {
      "text": "Usage statistics",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "rowsPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 292,
     "w": 1500,
     "h": 144,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "rows",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 304,
     "w": 1468,
     "h": 120,
     "opts": {
      "items": [],
      "rowH": 120,
      "style": "grouped",
      "empty": ""
     }
    },
    {
     "name": "aboutPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 466,
     "w": 2100,
     "h": 220,
     "opts": { "glass": true, "radius": 24 }
    },
    {
     "name": "about",
     "rtype": "gpu",
     "gpu": "text",
     "x": 646,
     "y": 494,
     "w": 2028,
     "h": 164,
     "opts": {
      "text": "",
      "size": 26,
      "font": "label",
      "align": "left",
      "color": "text",
      "wrap": true
     }
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "storage",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "metricsPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 262,
     "w": 2200,
     "h": 520,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1600,
     "h": 90,
     "opts": {
      "text": "Storage",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "availableLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 302,
     "w": 700,
     "h": 60,
     "opts": {
      "text": "Available",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "available",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 370,
     "w": 700,
     "h": 102,
     "opts": {
      "text": "",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "usedLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1330,
     "y": 302,
     "w": 700,
     "h": 60,
     "opts": {
      "text": "Used",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "used",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1330,
     "y": 370,
     "w": 700,
     "h": 102,
     "opts": {
      "text": "",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "reservedLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2050,
     "y": 302,
     "w": 700,
     "h": 60,
     "opts": {
      "text": "Reserved",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "reserved",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2050,
     "y": 370,
     "w": 700,
     "h": 102,
     "opts": {
      "text": "",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "filesLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 570,
     "w": 700,
     "h": 60,
     "opts": {
      "text": "Free file slots",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "files",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 638,
     "w": 700,
     "h": 102,
     "opts": {
      "text": "",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "idsLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1330,
     "y": 570,
     "w": 700,
     "h": 60,
     "opts": {
      "text": "Free app IDs",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "ids",
     "rtype": "gpu",
     "gpu": "text",
     "x": 1330,
     "y": 638,
     "w": 700,
     "h": 102,
     "opts": {
      "text": "",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "heldLabel",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2050,
     "y": 570,
     "w": 700,
     "h": 60,
     "opts": {
      "text": "Unregistered IDs",
      "size": 40,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "held",
     "rtype": "gpu",
     "gpu": "text",
     "x": 2050,
     "y": 638,
     "w": 700,
     "h": 102,
     "opts": {
      "text": "",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    }
   ]
  },
  {
   "kind": "gpu",
   "name": "running",
   "theme": "scoc",
   "bg": "theme",
   "components": [
    {
     "name": "nav",
     "rtype": "gpu",
     "gpu": "sideNav",
     "x": 126,
     "y": 114,
     "w": 300,
     "h": 726,
     "opts": {
      "items": "Store, grid\nInstalled, check\nUSB, usb\nSettings, gear",
      "sel": 0
     }
    },
    {
     "name": "back",
     "rtype": "gpu",
     "gpu": "vbutton",
     "x": 480,
     "y": 138,
     "w": 96,
     "h": 96,
     "opts": {
      "text": "",
      "vicon": "back",
      "style": "round",
      "color": "#F4F4F2"
     },
     "onTap": "event:back"
    },
    {
     "name": "title",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 138,
     "w": 1200,
     "h": 90,
     "opts": {
      "text": "Running now",
      "size": 72,
      "font": "bold",
      "align": "left",
      "color": "text"
     }
    },
    {
     "name": "status",
     "rtype": "gpu",
     "gpu": "text",
     "x": 610,
     "y": 227,
     "w": 1600,
     "h": 43,
     "opts": {
      "text": "",
      "size": 34,
      "font": "label",
      "align": "left",
      "color": "dim"
     }
    },
    {
     "name": "listPanel",
     "rtype": "gpu",
     "gpu": "rect",
     "x": 610,
     "y": 292,
     "w": 2200,
     "h": 520,
     "opts": {
      "glass": true,
      "radius": 30
     }
    },
    {
     "name": "list",
     "rtype": "gpu",
     "gpu": "appList",
     "x": 626,
     "y": 304,
     "w": 2168,
     "h": 496,
     "opts": {
      "items": [],
      "rowH": 120,
      "style": "grouped",
      "empty": ""
     }
    }
   ]
  }
 ]
};

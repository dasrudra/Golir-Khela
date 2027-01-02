# Khele Dekho: Golir World Cup (খেলে দেখো: গলির বিশ্বকাপ)

**[Play it in your browser](https://dasrudra.github.io/Khele-Dekho/)**

A 3D browser game about the street sports of Bangladesh, set in a neighbourhood lane on a foggy winter night. Playable on a computer or a phone, in Bangla and English.

> **Status:** all three sports are playable against the computer. Accounts, a leaderboard and online play are planned.

## The three sports

| Sport | What makes it different |
|---|---|
| Badminton | One-on-one night matches under bamboo-pole lights |
| Short pitch cricket | 2 to 10 overs on a round ground. Runs are really run, byes count, and hitting a six gets you out |
| Short bar football | 5 or 6 players a side, small goals, and a goalkeeper who cannot use their hands |

Each sport has its own rivals to unlock, from first-timers to the para champions.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
cd web
npm install
npm run dev
```

Then open the address shown in the terminal, usually http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the game and updates it as you edit |
| `npm run build` | Checks all types and makes the final files in `web/dist` |
| `npm run lint` | Looks for common mistakes |

## Controls

| | Computer | Phone |
|---|---|---|
| Run, and aim while you hit | WASD or arrow keys | Left thumb |
| Actions | J, K, L and Space | Coloured buttons |
| Pause | Esc | Pause button |

In badminton, run to the blue ring and hit when it turns green. The closer you are and the better your balance, the cleaner the shot. In cricket, move in line with the ball before you hit. When you field, you run the player with the gold ring.

## How the code is organised

```
web/src/
  main.tsx, App.tsx   starts React and shows the loading screen
  ui/                 menus, scoreboard and touch controls (React, Tailwind CSS)
  game/               loop, input, sound, saved progress, players and text
  sports/             rules, physics and computer players for each sport
  engine/             the 3D street, crowd, players and lighting (Three.js)
```

A few decisions behind it:

- **Fixed time step.** The rules always run 60 times a second, so a match plays the same on fast and slow screens.
- **React stays out of the game loop.** The sports write to a small store, and only the part of the scoreboard that changed is drawn again.
- **No image, model or sound files.** The street, players, signs and sounds are all made in code, which keeps the download small.
- **Few draw calls.** A street is merged into a few meshes, and the crowd uses instancing, so phones can cope.

## Built with

TypeScript, React, Three.js, Tailwind CSS and Vite.

## Roadmap

- [x] Project setup
- [x] Menus and player selection
- [x] Badminton
- [x] Short pitch cricket
- [x] Short bar football
- [ ] Automatic tests (Vitest) and GitHub Actions
- [x] Live link
- [ ] Accounts and leaderboard (Python, FastAPI, PostgreSQL)
- [ ] Online play

## Why I am building this

I want to bring the games played in Bangladeshi lanes to the browser, and to learn full-stack and 3D web development by building something real.

## Author

Rudra ([@dasrudra](https://github.com/dasrudra))

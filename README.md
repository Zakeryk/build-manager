# Build Manager

Fabrication builds in one place: photo, client, person, status, cost, files, Claude 3D link.

**[Open the builds](https://zakeryk.github.io/build-manager/)**

## Builds
### Snowie Cart
[![Snowie Cart, customer side](builds/snowie-cart-58754d/thumb.jpg)](builds/snowie-cart-58754d/files/artifact/project)

[Design files](builds/snowie-cart-58754d/files/artifact/project) · [Cut list, buying list and build steps](builds/snowie-cart-58754d/files/artifact/project/build_it.tab.txt)

## Run it
Needs [Node](https://nodejs.org) 22 or newer.

- Mac: double-click `start.command`
- Anything else: `node server.mjs`, then open http://127.0.0.1:8790

`share.command` gives a look-only link to people on the same wifi. Opening Claude from a build works on Mac only.

## Get and send changes
Each build is a folder in `builds/`. `git pull` before you start. When done: `git add builds`, `git commit`, `git push`.

`publish.command` updates the website with whatever is committed.

Claude sessions stay on your own computer and are never uploaded.

Sizes marked `rough` in a design are guesses from photos. Measure before cutting.

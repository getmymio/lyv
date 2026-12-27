# The Empty Saddle

[Play in the browser](https://getmymio.github.io/lyv/games/empty-saddle/) · [Landscape guide](../../../public/games/borrowed-walls.mp4) · [Portrait guide](../../../public/games/borrowed-walls-vertical.mp4) · [Captions](../../../public/games/borrowed-walls.vtt)

The lord has vanished. The three houses have five days to settle the succession. A council day lasts 42 seconds. The first rider starts the clock. The council challenges small groups with rival bids. A seeded calendar of edicts changes the political value of each estate.

## Play

- Type `!join` to take one of 99 numbered horses. Use `!me` to find your envoy. Leaving parks the seat. Returning reclaims it and its history.
- Ride between Keep, Abbey and Ford with `!ride abbey`. A journey takes four seconds. Allow another five for delayed chat. Watch the estate totals and the dusk timer.
- Use `!back fox` to switch allegiance to Fox, Hart or Boar once a day before committing intrigue. Changing sides after your first day costs one renown if available and breaks your pact.
- Ask a housemate for `!pact 17`. They reply with your number. Separate across two estates to increase both votes. Take both estates to earn extra renown. Withdraw with `!pact off`.
- Choose one intrigue each day. Spend one of two coins for the whole match with `!bribe`, or sacrifice your vote with `!expose` to void paid votes at the estate for the day. Edicts can change the terms. Intrigue stays where you placed it.

## Verdict

At dusk, tied estates stay neutral. The house with the most estates takes a crown. A tie awards none. After five dusks, crowns decide the succession, then total estates, then deadlock. Individual honours depend on renown for holding estates, winning crowns, catching bribes and splitting a winning pact.

The old `borrowed-walls` identifier keeps existing OBS links and profiles working. The earlier siege studies in this directory are historical. Run `node design/gdd/borrowed-walls/balance-check.mjs` and `node design/gdd/borrowed-walls/board-check.mjs` for the current simulation and layout checks.

# Merritt Home

Merritt Home is a collection of custom dashboard cards for Home Assistant. Its first card, [Media Player](#media-player), follows the active speaker or stays on a player you choose.

![Merritt Home · Media Player in Lock screen, Poster, Bar and StandBy layouts](https://raw.githubusercontent.com/benwmerritt/merritt-home/main/preview.png)

## Install

[Open Merritt Home in Home Assistant Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=benwmerritt&repository=merritt-home&category=plugin)

1. In Home Assistant, open **Settings → Marketplace → Add from link**. Connect GitHub if prompted.
2. Paste `https://github.com/benwmerritt/merritt-home` and choose **Dashboard** if asked for a type.
3. Select **Add**, open **Merritt Home**, then **Install**. Reload your browser.

If you manage dashboard resources in YAML, add the JavaScript module shown in the install dialog before reloading.

**Upgrading from Merritt Media Player?** Keep your existing cards and YAML. The card type is still `custom:merritt-media-player-card`. If you manage the resource URL manually, check that it matches the path shown in Marketplace after updating.

## Media Player

Edit a dashboard and select **Add card → Merritt Home · Media Player**. Choose a layout and player in the visual editor, then save. Music Assistant is optional.

### Choose a layout

| Layout | What you see |
| --- | --- |
| Bar | A compact row with artwork, track, speaker and play/pause |
| Poster | Full-bleed cover art with the speaker above and track details below |
| Lock screen | Large centered artwork with track details and play/pause below |
| StandBy | Artwork and track details side by side |

Tap the card to open the selected player's controls. Bar and Lock screen show Play or Pause only when the player supports that action. A progress bar appears when the player reports both duration and position.

### Fit the cards to a dashboard

For two columns that finish level at widths of 336 px or more per card, stack Lock screen above Bar in one column and Poster above StandBy in the other. Use equal column widths and row gaps. At 360 px wide each stack is 540 px tall plus the gap. In a Grid card, turn off **Render cards as squares** so shorter layouts can use their own height.

The cards adapt to the width of their column. At 230 px or less, Bar and StandBy move the title below the artwork. At 122 px or less, Bar gives the playback button priority over artwork. Poster centers the artwork and crops it to fill the frame.

### Choose a player

Leave **Media player** blank to follow a playing or paused speaker with a track title. The card considers Music Assistant players and entities with the speaker device class. It skips TVs and TV inputs. Playing takes priority over paused, followed by Music Assistant, then group leaders, then the most recently changed player. When nothing qualifies, the card shows “Nothing playing”.

Select a specific media player to follow only that entity, even if another speaker starts playing. Clear the field to return to automatic selection.

### YAML examples

The default card follows the active speaker.

```yaml
type: custom:merritt-media-player-card
layout: bar
```

To pin a player, replace the example entity with your own.

```yaml
type: custom:merritt-media-player-card
layout: standby
entity: media_player.living_room
```

The four layout values are `bar`, `poster`, `lock-screen` and `standby`.

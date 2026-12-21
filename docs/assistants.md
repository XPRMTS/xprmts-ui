# Use XPRMTS UI with a coding assistant

Try asking for something you can check in a browser.

> Use XPRMTS UI to compare ticket sales over four nights. We sold 13, 7, 12 and 4 online, plus 2, 4, 8 and 5 at the door. Give me an HTML page that works offline. Check each total.

The [stream chart](https://ui.xprmts.com/components/stream-chart.md) shows the total when you select a day. You should see 15, 11, 20 and 9. The chart displays its own initial total. An external readout needs a starting value before the first `periodchange`.

## Give your assistant the skill

Review the [skill and lookup script](../skills/xprmts-ui/). In your project, run the following command and choose your assistant.

```sh
npx skills add XPRMTS/xprmts-ui --skill xprmts-ui
```

You can also copy `skills/xprmts-ui` into the skills directory your assistant uses. To try the lookup without installing anything, run these commands from this repository with Node.js 24 or later.

```sh
node skills/xprmts-ui/scripts/find.mjs "I need a keyboard command palette"
node skills/xprmts-ui/scripts/find.mjs --details stream-chart
```

The lookup runs offline. It returns guide links and tells you which files to use. The second command also prints the sample data. To fetch the files, you need a connection or a local copy.

## Use a guide directly

Paste [the guide index](https://ui.xprmts.com/llms.txt) into your chat. For a specific component, send its Markdown guide. For a connected page, try [Product feedback](../gallery/README.md#connect-a-feedback-board).

> Build a board where people can suggest ideas and pick two for a five-day release. Test that withdrawing a vote gives the team its days back.

That example stores votes in memory. Connect your own service before you invite a team.

# Choosing a gallery example

For components with a ready-made data loader, see [Use your data](data.md).
This guide covers the examples without a JSON starter that the catalogue lists under `sample-setting`.
Each link opens the source. The middle column names the event to listen for.
The last column describes the work involved in using the example in an app.

## Use your own input

Try a file, field, gesture or supplied element. Handle the event in your app.

| Example | Event | What to do |
| --- | --- | --- |
| [Agent builder](../gallery/js/tools/agent-builder.js) | `agentbuilderchange` | Read the selected tools and instructions. Enforce permissions separately. |
| [AI setup steps](../gallery/js/tools/ai-setup-steps.js) | `aisetupstepschange` | Collect configuration choices before enabling any access. |
| [Audio trim](../gallery/js/tools/audio-trim.js) | `trimchange` | Open a recording, trim a section and save the WAV. |
| [Blueprint view](../gallery/js/tools/blueprint-view.js) | `blueprintviewchange` | Pass a mounted element as target to the source module to inspect its styles. |
| [Color wash editor](../gallery/js/tools/color-wash-editor.js) | `washchange` | Move the color stops and copy the resulting CSS background. |
| [Data import](../gallery/js/tools/data-import.js) | `dataimportchange` | Choose a two-column file with a header and no quoted fields. |
| [Dictation button](../gallery/js/tools/dictation-button.js) | `dictationbuttonchange` | Review browser speech service permissions before transcribing a note. |
| [Feedback tab](../gallery/js/tools/feedback-tab.js) | `feedbacktabchange` | Capture the note and its location before deciding where to send it. |
| [Film strip with color barcode](../gallery/js/tools/film-strip-with-color-barcode.js) | `scrub` | Open a local video and scrub the frame colors. |
| [Full-width words](../gallery/js/tools/full-width-words.js) | `fullwidthwordschange` | Type a short headline to fit the available width. |
| [Helpful or not](../gallery/js/tools/helpful-or-not.js) | `helpfulornotchange` | Capture a vote and decide where to store it. |
| [Logo picker](../gallery/js/tools/logo-picker.js) | `logopickerchange` | Open a transparent PNG, reverse the ink and save the sleeve. |
| [Message box](../gallery/js/tools/message-box.js) | `messageboxchange` | Read the draft, attachments and selected model on submission. |
| [Onboarding questions](../gallery/js/tools/onboarding-questions.js) | `onboardingquestionschange` | Read the selected medium and experience level. |
| [Paste to fill](../gallery/js/tools/paste-to-fill.js) | `orderfill` | Paste a matching print order and edit the extracted fields. |
| [Print dots](../gallery/js/tools/print-dots.js) | `printchange` | Adjust the dot density and save the resulting SVG. |
| [Pull to refresh](../gallery/js/tools/pull-to-refresh.js) | `pulltorefreshchange` | Listen for a refresh request and reload your view. |
| [Stirred type](../gallery/js/tools/stirred-type.js) | `stirredtypechange` | Type your own letters and disturb the field. |
| [Video player](../gallery/js/tools/video-player.js) | `videoplayerchange` | Open a local video for playback. |
| [Voice note](../gallery/js/tools/voice-note.js) | `voicenotechange` | Record a clip and handle the resulting audio blob. |
| [Word of ash](../gallery/js/tools/word-of-ash.js) | `wordofashchange` | Type a word and break it into particles. |

## Use the interaction as it is

The interaction works with local state. An application can listen for the result.

| Example | Event | What to do |
| --- | --- | --- |
| [Bending cloth](../gallery/js/tools/bending-cloth.js) | `bendingclothchange` | Drag the mesh and adjust tension. |
| [Burn away](../gallery/js/tools/burn-away.js) | `burnawaychange` | Reveal and restore the surface. |
| [Cast metal](../gallery/js/tools/cast-metal.js) | `castmetalchange` | Move the light across the metal. |
| [Celebration button](../gallery/js/tools/celebration-button.js) | `proofcomplete` | Use the completion state to trigger a celebration. |
| [Changing icon](../gallery/js/tools/changing-icon.js) | `changingiconchange` | Drive the icon with the control state. |
| [Coin](../gallery/js/tools/coin.js) | `coinflip` | Flip the coin and read its side. |
| [Confetti](../gallery/js/tools/confetti.js) | `editionfinish` | Launch a burst when an action finishes. |
| [Countdown](../gallery/js/tools/countdown.js) | `countdownchange` | Start, pause or reset the sample duration. |
| [Crumpled paper](../gallery/js/tools/crumpled-paper.js) | `crumpledpaperchange` | Fold and release the paper. |
| [Dice](../gallery/js/tools/dice.js) | `dicechange` | Roll the chosen number of dice and read the total. |
| [Dot grid](../gallery/js/tools/dot-grid.js) | `gridmove` | Adjust pitch and move across the grid. |
| [Drag with weight](../gallery/js/tools/drag-with-weight.js) | `dragwithweightchange` | Try different resistance while dragging. |
| [Dust in a beam](../gallery/js/tools/dust-in-a-beam.js) | `dustinabeamchange` | Move the beam through the particles. |
| [Edge light](../gallery/js/tools/edge-light.js) | `edgelightchange` | Move the light and lock its position. |
| [Embers](../gallery/js/tools/embers.js) | `windchange` | Change wind direction and trigger a burst. |
| [Folding paper](../gallery/js/tools/folding-paper.js) | `foldingpaperchange` | Set the fold position. |
| [Gesture lesson](../gallery/js/tools/gesture-lesson.js) | `gesturelessonchange` | Practice the gestures and observe the detected action. |
| [Glass keys](../gallery/js/tools/glass-keys.js) | `glasskeyschange` | Play notes and read the frequency. |
| [Ink in water](../gallery/js/tools/ink-in-water.js) | `inkinwaterchange` | Stir the ink and change the bloom. |
| [Iron filings](../gallery/js/tools/iron-filings.js) | `magnetmove` | Move the magnet and inspect its effect on the field. |
| [Joining drops](../gallery/js/tools/joining-drops.js) | `joiningdropschange` | Move the liquid and observe the drop count. |
| [Light beams](../gallery/js/tools/light-beams.js) | `lightbeamschange` | Aim the light and trigger the cue. |
| [Mercury](../gallery/js/tools/mercury.js) | `mercurychange` | Collect satellite beads and release them. |
| [Mines game](../gallery/js/tools/mines-game.js) | `minesgamechange` | Play a round and read the revealed count. |
| [Moving background](../gallery/js/tools/moving-background.js) | `horizonchange` | Choose the sky and move the horizon. |
| [Radio tuner](../gallery/js/tools/radio-tuner.js) | `radiotunerchange` | Tune between the synthesized loops. |
| [Runaway button](../gallery/js/tools/runaway-button.js) | `runawaybuttonchange` | Use the chase as a game with an accessible way to finish. |
| [3D showpiece](../gallery/js/tools/showpiece-3d.js) | `showpiecechange` | Aim the light and compare metal finishes. |
| [Slide game](../gallery/js/tools/slide-game.js) | `slidegamechange` | Read the result of a round. |
| [Slingshot](../gallery/js/tools/slingshot.js) | `slingshotchange` | Set launch power with a drag. |
| [Soft edge](../gallery/js/tools/soft-edge.js) | `softedgechange` | Apply the fade in the active scroll direction. |
| [Springs and finger tracking](../gallery/js/tools/springs-and-finger-tracking.js) | `springsandfingertrackingchange` | Track a gesture and observe the spring response. |
| [Squeeze ball](../gallery/js/tools/squeeze-ball.js) | `squeezeballchange` | Read the squeeze amount. |
| [Success tick](../gallery/js/tools/success-tick.js) | `approvalchange` | Play the confirmation after a successful action. |
| [Thinking indicator](../gallery/js/tools/thinking-indicator.js) | `thinkingindicatorchange` | Match the visible phase to the current operation. |
| [Watching lenses](../gallery/js/tools/watching-lenses.js) | `gazechange` | Track a pointer with the lenses. |
| [Wet ink](../gallery/js/tools/wet-ink.js) | `wetinkchange` | Disturb the ink with a pointer. |
| [Wire shape](../gallery/js/tools/wire-shape.js) | `wirechange` | Rotate the wire model and adjust its density. |

## Bring records

These examples use sample records. Adapt the linked source to use your own dataset.

| Example | Event | What to do |
| --- | --- | --- |
| [Account health](../gallery/js/tools/account-health.js) | `accounthealthchange` | Supply account metrics and explain the score calculation. |
| [Activity landscape](../gallery/js/tools/activity-landscape.js) | `activitylandscapechange` | Supply hourly counts for each day of the week. |
| [Availability picker](../gallery/js/tools/availability-picker.js) | `availabilitychange` | Load the actual schedule and blocked hours before collecting changes. |
| [Billing overview](../gallery/js/tools/billing-overview.js) | `billingoverviewchange` | Supply invoice history, plan and amounts due. |
| [Branch history](../gallery/js/tools/branch-history.js) | `branchhistorychange` | Supply revisions, parents and branch names. |
| [Build your own plan](../gallery/js/tools/build-your-own-plan.js) | `buildyourownplanchange` | Replace options and recurring prices before calculating totals. |
| [Calendar](../gallery/js/tools/calendar.js) | `calendarchange` | Bind available dates and the current reservation. |
| [Call insights](../gallery/js/tools/call-insights.js) | `callinsightschange` | Supply speaker segments and transcript excerpts. |
| [Charging status](../gallery/js/tools/charging-status.js) | `chargechange` | Bind the indicator to measured battery and charging states. |
| [Conversation thread](../gallery/js/tools/conversation-thread.js) | `conversationthreadchange` | Load messages, authors and unread state. |
| [Currency swap](../gallery/js/tools/currency-swap.js) | `currencyswapchange` | Load rates and timestamps for the selected currencies. |
| [Customer map](../gallery/js/tools/customer-map.js) | `customermapchange` | Supply collectors and their print counts. |
| [Dashboard](../gallery/js/tools/dashboard.js) | `dashboardchange` | Supply dated series and totals for the selected metric. |
| [Data flow drawing](../gallery/js/tools/data-flow-drawing.js) | `dataflowdrawingchange` | Supply import stages and the counts retained at each step. |
| [Departures board](../gallery/js/tools/departures-board.js) | `departurechange` | Supply train IDs, departure times, platforms and delays. |
| [Expanding status window](../gallery/js/tools/expanding-status-window.js) | `expandingstatuswindowchange` | Feed job stages and their completion states. |
| [Explained number](../gallery/js/tools/explained-number.js) | `explainednumberchange` | Provide inputs and a breakdown for the displayed value. |
| [Feedback board](../gallery/js/tools/feedback-board.js) | `feedbackboardchange` | Load existing requests before collecting suggestions. |
| [Flow chart](../gallery/js/tools/flow-chart.js) | `flowchartchange` | Supply order sources, destinations and counts. |
| [Flows between groups](../gallery/js/tools/flows-between-groups.js) | `flowsbetweengroupschange` | Supply the group transfer counts for each direction. |
| [Forecast card](../gallery/js/tools/forecast-card.js) | `forecastcardchange` | Provide the event, probability and quoted prices. |
| [Heart rate](../gallery/js/tools/heart-rate.js) | `heartratechange` | Replace the simulated pulse with recorded samples and timestamps. |
| [Invoice page](../gallery/js/tools/invoice-page.js) | `invoicepagechange` | Supply line items, unit prices and quantities. |
| [Live visitors](../gallery/js/tools/live-visitors.js) | `livevisitorschange` | Feed timestamped visitor counts from your analytics source. |
| [Map](../gallery/js/tools/map.js) | `mapchange` | Supply place names and coordinates. |
| [Model details](../gallery/js/tools/model-details.js) | `modeldetailschange` | Load your model catalogue and limits. |
| [Network graph](../gallery/js/tools/network-graph.js) | `networkgraphchange` | Supply people and the connections between them. |
| [Paper order](../gallery/js/tools/paper-order.js) | `paperorderchange` | Supply quotes and account balances for a paper trading simulation. |
| [Patient details](../gallery/js/tools/patient-details.js) | `patientdetailschange` | Use authorized patient records and handle missing values. |
| [People overview page](../gallery/js/tools/people-overview-page.js) | `peopleoverviewpagechange` | Supply attendance counts by hour. |
| [Price forecast](../gallery/js/tools/price-forecast.js) | `priceforecastchange` | Supply dated estimates and bounds for each forecast window. |
| [Project timeline](../gallery/js/tools/project-timeline.js) | `projecttimelinechange` | Supply tasks, milestones and dates. |
| [Result cards](../gallery/js/tools/result-cards.js) | `resultcardschange` | Supply result IDs, titles and descriptions. |
| [Row of numbers](../gallery/js/tools/row-of-numbers.js) | `rowofnumberschange` | Load the current and previous values for each metric. |
| [Search results page](../gallery/js/tools/search-results-page.js) | `searchresultspagechange` | Supply matching records for the search query. |
| [Sourced draft](../gallery/js/tools/sourced-draft.js) | `sourceddraftchange` | Supply the draft, supporting passages and verification state. |
| [Table with inner rows](../gallery/js/tools/table-with-inner-rows.js) | `tablewithinnerrowschange` | Supply order rows and their line items. |
| [Team directory page](../gallery/js/tools/team-directory-page.js) | `teamdirectorypagechange` | Supply searchable directory records. |
| [Tournament bracket](../gallery/js/tools/tournament-bracket.js) | `tournamentbracketchange` | Supply participants and completed match results. |
| [Trading calendar](../gallery/js/tools/trading-calendar.js) | `tradingcalendarchange` | Supply closed trades and daily realized results in cents. |

## Adapt the content

Check the available settings first. Change the linked source when the text, assets or steps are fixed.

| Example | Event | What to do |
| --- | --- | --- |
| [Autocomplete](../gallery/js/tools/autocomplete.js) | `autocompletechange` | Supply suggestions from your own vocabulary. |
| [Automation step](../gallery/js/tools/automation-step.js) | `automationstepchange` | Provide the available workflow actions and their parameters. |
| [Code beneath the page](../gallery/js/tools/code-beneath-the-page.js) | `codebeneaththepagechange` | Supply the source excerpt beneath the page. |
| [Code diff](../gallery/js/tools/code-diff.js) | `codediffchange` | Supply both versions of the code under review. |
| [Credits roll](../gallery/js/tools/credits-roll.js) | `creditsrollchange` | Replace the credits with your collaborators. |
| [Decoding text](../gallery/js/tools/decoding-text.js) | `decoded` | Set the word to decode for your headline. |
| [Falling words](../gallery/js/tools/falling-words.js) | `fallingwordschange` | Choose the words for the motion study. |
| [Help center](../gallery/js/tools/help-center.js) | `helpcenterchange` | Supply questions, answers and support links. |
| [Hidden text](../gallery/js/tools/hidden-text.js) | `spoilerchange` | Replace the clue and answer. Visual hiding offers no privacy. |
| [How a backup region takes over](../gallery/js/tools/how-a-backup-region-takes-over.js) | `howabackupregiontakesoverchange` | Adapt the walkthrough to your failover sequence. |
| [How a card payment travels](../gallery/js/tools/how-a-card-payment-travels.js) | `howacardpaymenttravelschange` | Set the stages of your payment walkthrough. |
| [How a model picks experts](../gallery/js/tools/how-a-model-picks-experts.js) | `howamodelpicksexpertschange` | Replace the illustrative token weights with your example. |
| [How a web address is found](../gallery/js/tools/how-a-web-address-is-found.js) | `howawebaddressisfoundchange` | Use the walkthrough to explain a specific domain lookup. |
| [How an agent loops](../gallery/js/tools/how-an-agent-loops.js) | `howanagentloopschange` | Replace the walkthrough with your agent’s steps. |
| [How drafting ahead works](../gallery/js/tools/how-drafting-ahead-works.js) | `howdraftingaheadworkschange` | Supply example tokens and the accepted sequence. |
| [Mentions and commands](../gallery/js/tools/mentions-and-commands.js) | `mentionsandcommandschange` | Provide searchable names and supported commands. |
| [Menu bar](../gallery/js/tools/menu-bar.js) | `menubarchange` | Replace the command list and handle each selection. |
| [Onboarding drawing](../gallery/js/tools/onboarding-drawing.js) | `onboardingdrawingchange` | Supply an illustration for the onboarding step. |
| [Personal note](../gallery/js/tools/personal-note.js) | `personalnotechange` | Replace the message inside the note. |
| [Private data mask](../gallery/js/tools/private-data-mask.js) | `privatedatamaskchange` | Map the fields to redact before sharing a message. |
| [Red-pen notes](../gallery/js/tools/red-pen-notes.js) | `proofchange` | Replace the proof and suggested edits together. |
| [Round menu](../gallery/js/tools/round-menu.js) | `roundmenuchange` | Bind the menu choices to your available finishes. |
| [Scroll manifesto](../gallery/js/tools/scroll-manifesto.js) | `scrollmanifestochange` | Supply the ordered passages. |
| [Share button](../gallery/js/tools/share-button.js) | `sharebuttonchange` | Replace the gallery URL and share text. |
| [Smooth scroll](../gallery/js/tools/smooth-scroll.js) | `smoothscrollchange` | Connect the links to your sections. |
| [Struck headline](../gallery/js/tools/struck-headline.js) | `headlinechange` | Supply the headline and its alternate endings. |
| [Team introduction](../gallery/js/tools/team-introduction.js) | `teamintroductionchange` | Replace the sample biographies and portraits. |
| [Terminal replay](../gallery/js/tools/terminal-replay.js) | `terminalreplaychange` | Provide recorded output and timing with sensitive values removed. |
| [Text shimmer](../gallery/js/tools/text-shimmer.js) | `renderstep` | Match the status words to your loading stages. |
| [Video chapters](../gallery/js/tools/video-chapters.js) | `videochapterschange` | Supply a video and matching chapter times. |
| [Word behind mist](../gallery/js/tools/word-behind-mist.js) | `mistchange` | Replace the word beneath the mist. |
| [Word that keeps heat](../gallery/js/tools/word-that-keeps-heat.js) | `wordthatkeepsheatchange` | Replace the word before tracking touched letters. |

## Connect an application service

The previews illustrate a flow. Your application owns permissions, external actions and storage.

| Example | Event | What to do |
| --- | --- | --- |
| [API keys](../gallery/js/tools/api-keys.js) | `apikeyschange` | Issue, scope and revoke keys on your server. |
| [Calendar page](../gallery/js/tools/calendar-page.js) | `calendarpagechange` | Check availability and persist the reservation. |
| [Cancel a plan](../gallery/js/tools/cancel-a-plan.js) | `cancelaplanchange` | Confirm cancellation and retrieve the updated renewal state. |
| [Confirm a payment](../gallery/js/tools/confirm-a-payment.js) | `confirmapaymentchange` | Verify the transaction and submit it through a payment provider. |
| [Connect a domain](../gallery/js/tools/connect-a-domain.js) | `connectadomainchange` | Verify the current DNS records before marking a domain connected. |
| [Connected tools](../gallery/js/tools/connected-tools.js) | `connectedtoolschange` | Connect actual accounts and handle revoked access. |
| [Cookie notice](../gallery/js/tools/cookie-notice.js) | `cookienoticechange` | Store the choice and apply it to the actual scripts. |
| [Dangerous settings](../gallery/js/tools/dangerous-settings.js) | `dangeroussettingschange` | Authorize the destructive action and show its result. |
| [Edit with AI](../gallery/js/tools/edit-with-ai.js) | `editwithaichange` | Connect a text editor to your generation service and handle failure. |
| [Email sign-in link](../gallery/js/tools/email-sign-in-link.js) | `emailsigninlinkchange` | Request a short-lived link from your authentication service. |
| [Forecast order ticket](../gallery/js/tools/forecast-order-ticket.js) | `forecastorderticketchange` | Validate the current quote and handle order confirmation separately. |
| [Inbox page](../gallery/js/tools/inbox-page.js) | `inboxpagechange` | Load threads and persist archive changes. |
| [Link preview](../gallery/js/tools/link-preview.js) | `linkpreviewchange` | Resolve link metadata through a controlled preview service. |
| [Notification settings](../gallery/js/tools/notification-settings.js) | `notificationsettingschange` | Load saved preferences and persist the updated matrix. |
| [Payment card](../gallery/js/tools/payment-card.js) | `paymentcardchange` | Authorize detail access and request masked payment data from your provider. |
| [Permission notice](../gallery/js/tools/permission-notice.js) | `permissionnoticechange` | Enforce and revoke access through your application. |
| [Referral card](../gallery/js/tools/referral-card.js) | `referralcardchange` | Generate a personal referral link and track credited referrals. |
| [Scheduled agents](../gallery/js/tools/scheduled-agents.js) | `scheduledagentschange` | Persist schedules and run jobs in the selected time zone. |
| [Secret values](../gallery/js/tools/secret-values.js) | `secretvalueschange` | Authorize access before fetching a secret for display. |
| [Send and resend button](../gallery/js/tools/send-and-resend-button.js) | `sendandresendbuttonchange` | Send through your delivery service and enforce retry limits. |
| [Settings page](../gallery/js/tools/settings-page.js) | `settingspagechange` | Load and save the signed-in user’s preferences. |
| [Share with people](../gallery/js/tools/share-with-people.js) | `sharewithpeoplechange` | Load recipients and enforce access changes on your server. |
| [Support page](../gallery/js/tools/support-page.js) | `supportpagechange` | Load tickets and persist replies or status changes. |
| [Team members](../gallery/js/tools/team-members.js) | `teammemberschange` | Load members and authorize role changes. |
| [Ticket sorter](../gallery/js/tools/ticket-sorter.js) | `ticketsorterchange` | Connect classification to the actual routing queue. |
| [Two-step sign-in setup](../gallery/js/tools/two-step-sign-in-setup.js) | `twostepsigninsetupchange` | Enroll a factor and verify a code with your identity provider. |
| [Upgrade screen](../gallery/js/tools/upgrade-screen.js) | `upgradescreenchange` | Confirm plan prices and apply the upgrade through billing. |
| [Voice presence](../gallery/js/tools/voice-presence.js) | `voicepresencechange` | Connect turn changes and interruptions to a voice session. |
| [Voice room](../gallery/js/tools/voice-room.js) | `voiceroomchange` | Connect participants and microphone controls to an audio session. |
| [VPN switch](../gallery/js/tools/vpn-switch.js) | `vpnswitchchange` | Connect to an authorized network client and display its reported state. |
| [Webhook tester](../gallery/js/tools/webhook-tester.js) | `webhooktesterchange` | Validate delivery targets and report actual delivery results. |
| [Workflow card](../gallery/js/tools/workflow-card.js) | `workflowcardchange` | Connect the action to a job and report its actual outcome. |

# Staynote

Ellie wants Room Seven again. Should Jo offer a discount or simply offer to check the room?

Staynote is a hackathon prototype for independent motel owners. A guest can leave a checkout note and choose whether to hear back. Jo can then deal with a problem, respect a request for no email, or write a personal invitation. The desk shows what each offer would cost.

![Jo compares the $170 booking-site payout with a $150 discounted direct stay.](screenshots/16-projector-loss.png)

## Start locally

Use Node.js 22 and a modern browser. The app runs without a package install or build step.

```sh
git clone https://github.com/BungKarami/Staynote.git
cd Staynote
node server.mjs
```

Open [Jo’s desk](http://127.0.0.1:4177/). Keep the terminal open. Press `Ctrl+C` to stop. If you downloaded a ZIP, extract it, open the folder containing `server.mjs` and run `node server.mjs` there.

## Try the whole journey

1. Open **Guest view**, select **Try an example**, opt in to email and choose **Leave my note**. Select **View at Jo’s desk** to see Alex’s request.
2. Open **Ellie Hart**. Compare **25% off** with **No perk**. A $50 discount exceeds the $30 site fee by $20. The full $30 is only saved if Ellie actually switches to direct at full price, before other costs.
3. Choose **Review reply**, edit the wording, select **Preview as guest**, then return to the reply and save it. Look under **Reviewed**.
4. To clear local changes, open **Demo → Reset sample data** and confirm. The original four guest notes return.

Use fictional details only. Both views share one browser’s local storage. Suggestions use rules. Email, date enquiries and bookings are simulated. No information is sent to the motel.

## Try Room Seven’s direct stays

1. From Jo’s desk, choose **Direct stays → Offers**. Approve the café voucher. The default A$200 campaign cost needs four two-night direct switches at the example A$30 nightly commission to break even before other costs.
2. Under **First visit**, book the Garden Queen with the café voucher. Use the simulated AI search to try the family flow. The nights of 16 and 17 July 2027 are sold out and return alternative dates.
3. Under **Returning guest**, use **Ask for Room Seven again** to prefill the previous room, party and preferences. Choose new dates and select an eligible perk or standard rate from **Offers for your return**. In **Bookings**, confirm the room, record any fulfilled perk and complete the stay. From the receipt, choose **Leave Jo a checkout note** to use the original consent form.
4. In Ellie’s note, save an eligible invitation with a perk. Open **Preview as guest → Check dates with Jo → Try a mock return booking**. A saved invitation perk applies once and replaces any campaign benefit. An unsaved reply is available as an invitation preview at the standard rate.

The 16 rooms, offers, bookings and search example are fictional. Reservations and approved campaigns live in this browser. Guest search drafts and receipts stay in the current tab across reload. **Demo → Reset sample data** starts a fresh session for both notes and stays. The owner view shows simulated booking totals after recorded perks. Those totals exclude other costs and do not measure incremental revenue.

## Make a change

With write access, create a branch from `main`. Otherwise fork the repository and clone your fork. Keep each change focused, run the checks below and open a pull request against `BungKarami/Staynote` on `main`. Include the steps you tried and a screenshot for visual changes.

```sh
node --test "tests/*.test.mjs"
```

| Where to start | What to find |
| --- | --- |
| [Product brief](PRD-Staynote.md) · [Behaviour](behaviour.md) | The guest scenarios, consent decisions and offer calculations |
| [Application guide](app/README.md) · [Rules](app/rules.mjs) · [Sample guests](demo/guests.json) | The code, decision logic and editable examples |
| [Checks](tests.md) · [Verification](VERIFICATION.md) | Browser walkthroughs, optional browser tests and the original test results |
| [Demo guide](DEMO.md) · [Screenshots](screenshots/README.md) · [Design notes](design/README.md) | The 83-second demo and the visual references |

After cloning, open `screenshots/index.html` directly in a browser to browse all 16 screenshots offline.

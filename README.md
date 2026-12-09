# Beyond the Sticker Price

A design thinking prototype for car buyers, built with plain HTML, CSS, and JavaScript. It shows what a car will really cost over the years you own it, next to the reputation of the dealer selling it. All amounts use Canadian dollars (CAD).

## The problem it answers

> Car buyers who already do their homework need a single, trusted view of a car's total cost of ownership and the dealer's reputation, because the real costs show up after the sale, and without trusted information, any offer could be a lemon.

## Features and why they exist

| Feature | Research theme it answers |
|---|---|
| **The receipt**: value lost, dealer add-ons, GST, interest and running costs over the ownership period, in one total | Hidden costs: the real costs show up after the sale |
| **Vehicle search and lookup**: type a year, make or model to pick a vehicle in one step, or use the four lists; Natural Resources Canada fuel ratings and model specifications (power, weight, engine) | Information overload, and a public source buyers can trust |
| **Quote check**: flags a dealer quote above the advertised price and states Alberta's all-in pricing rule | Dealer add-ons |
| **Trade-in estimator**: a dealer-offer range and a private-sale range | Trade-ins are hard to value |
| **Dealer reputation**: reviews from several sites in one place, price-match rate, what to watch for | Trust: reputation is the signal buyers value most |
| **Running costs with source labels**: every figure says whether it is a government rating, an estimate from the model's specifications, a broader estimate, an example, or the buyer's own number | Confidence in the numbers |
| **Fuel tank**: what a full tank costs, how far it goes and how many fill-ups a month, from the fuel rating and an editable tank size | Hidden costs |
| **Winter tire set**: a tick box that adds a winter set and seasonal swaps to the running costs | Hidden costs: an easy cost to forget in Alberta |
| **Side-by-side comparison** of up to three vehicles, cost next to what you get for it, with a plain-language verdict | Buyers research hard and still walk in unsure |
| **Finance or pay cash**: a tick box per vehicle; unticked, there is no loan and the full amount is paid up front | High stakes |
| **Shop for financing**: compares the deal's loan with up to three other offers by monthly payment and total interest, applies one with "Use", and links to rate comparison pages and nearby credit unions | High stakes: some buyers finance a car they can't afford |
| **Budget check** and **still owed** on long loans | High stakes: some buyers finance a car they can't afford |
| **Deal lookup**: a search box that opens Kijiji, Facebook Marketplace and web searches for any text, plus AutoTrader.ca and Carpages.ca for the chosen vehicle, in Calgary or Edmonton | Information overload |
| **Dealership lookup**: type a real dealership's name to open its Google reviews, Facebook page, DealerRater results, BBB profile and AMVIC, then enter the rating you found so it appears on the receipt and in the comparison | Trust |
| **Cost view**: costs per year by default, or totals over the loan term or a chosen number of years | Hidden costs |
| **Share links**: "Copy share link" puts the current comparison in a link | A second opinion before signing |

## Sample data

This is a prototype, so it does not use live data. The following are illustrative and labelled as such on the page:

- **Dealers** are fictional ("Sample Dealer A", "B", "C") with made-up review figures.
- **Resale and trade-in values** come from a simple curve: about 20% of value lost in the first year, then about 13% a year.
- **Insurance, maintenance, tires and repairs** are budgeting formulas. Where the specifications dataset covers the vehicle they use its power, weight and cylinder count; otherwise they use its vehicle class.
- **Tank size** starts at a typical figure for the vehicle's class (for example 55 L for a small SUV) until the buyer enters the real one.
- **Winter tires**, when ticked, assume a set bought for about $1,000 ($1,300 for SUVs, pickups and vans) and used for five winters, plus two $90 swaps a year. The regular tire reserve then covers about seven months of the year.
- **Example vehicles** use round, plausible numbers, not quotes.
- **Financing offers** start with two sample offers (a bank at 7.49% over 72 months and a credit union at 6.2% over 60 months). They are not real quotes.

Fuel and electricity use is real: it comes from the bundled [vehicle ratings catalog](VEHICLE-DATA.md). Power, weight, cylinders, seats and acceleration are real too, from a [specifications dataset](VEHICLE-DATA.md#vehicle-specifications-dataset) that covers about 62% of the catalog up to model year 2020. That dataset has no prices.

## Files

- `index.html`: page layout
- `styles.css`: responsive styling
- `script.js`: inputs, loan and ownership calculations, sample data, charts and share links
- `vehicle-data.js`: bundled vehicle ratings catalog
- `vehicle-specs.js`: specifications matched to the catalog, generated by `tools/build-vehicle-specs.py`
- `.nojekyll`: serves the project as a plain static GitHub Pages site

## Run locally

Download the repository and open `index.html` in a modern browser. No installation, build step, API keys, or backend is required. Keep the HTML, CSS, and JavaScript files together.

## Publish

Configure GitHub Pages to deploy from your main branch and the root folder.

## How it works

- **Amount financed** = max(0, price + sales tax − down payment − trade-in). The price is the dealer's quote when one is entered, otherwise the advertised price. Sales tax applies to the price after the trade-in is subtracted.
- **Loan payment** uses standard fixed-rate monthly amortization. At zero interest it is the amount financed divided by the term.
- **Out of pocket each month** = loan payment + monthly running costs.
- **Cost view**: "Per year" divides the real cost over the years you keep the vehicle by that number of years. "Over the loan term" totals each vehicle over its own loan term, so vehicles with different terms are totalled over different periods. "Over a set period" totals every vehicle over the same number of years.
- **Real cost over the period** = value the vehicle loses + dealer add-ons (quote − advertised price) + sales tax + interest paid within the period + running costs for the period. Unlike cash paid out, it counts the value you no longer have and ignores loan principal you would get back by selling.
- **Cash paid out** = down payment + loan payments made within the period + running costs.
- **Still owed** is the loan balance left at the end of the period, which matters when the loan runs longer than you keep the vehicle.
- **Forecast**: once a vehicle is chosen, fuel or charging is calculated from its rating and your annual distance at the displayed energy prices. Plug-in hybrids assume half the distance on battery. Any running cost can be overridden with your own number, and "Use estimate" restores the forecast.

## Assumptions

- Parking, fines and other costs start at $0 until you add them.
- Registration and licensing fees are not modelled.
- Repair and tire reserves are budgeting amounts; actual spending varies.
- The budget check uses a common rule of thumb: all car costs under about 20% of take-home pay.
- Deal and dealership links open the other sites' own search pages in a new tab. The site does not load or store listings or reviews; a looked-up dealership's rating is typed in by the buyer. Catalog model names are simplified for the search ("Civic Sedan" becomes "Civic"), so some models may need the search adjusted on the listing site.
- The page loads its fonts (Archivo and Open Sans) from Google Fonts and falls back to Arial without them.
- Calculations run in the browser and nothing is stored: there is no database, no cookies and no saved state, so every visit starts from the examples. A comparison leaves the page only when the buyer clicks "Copy share link"; opening that link loads it once and then clears it from the address bar.

## Quick check

On first load, "New car example" has a $30,000 advertised price, a $32,400 dealer quote, $5,000 down, 5% tax and a 7% loan over 60 months. It should show a $574.63 monthly loan payment, $1,159.63 out of pocket each month, a quote check warning of $2,400, and a real cost of $12,166 per year ($60,828 with "Show costs" set to "Over the loan term"). The second vehicle, a 2019 Honda Civic Sedan, should show fuel at $142 a month labelled "NRCan rating" and insurance, maintenance and tires labelled "Spec-based estimate" (174 hp, 1,321 kg, 4 cylinders). Choose a 2024 Toyota Corolla (1-mode) to see fuel at $134 a month and, because the specifications end at 2020, the other lines labelled "Our estimate".

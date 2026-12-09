# Vehicle ratings dataset

The bundled catalog contains 29,379 distinct configurations from Natural Resources Canada's [Fuel Consumption Ratings](https://open.canada.ca/data/en/dataset/98f1a129-f628-4ce4-b24d-6f16bf24dd64), published under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). This catalog is a transformed snapshot and does not imply government endorsement.

- Conventional vehicles for model years 1995–2024 and battery electric and plug-in hybrid vehicles for 2012–2024 came from [these mirrored source CSV files](https://github.com/olagunjuahmed/fuel_consumption_ratings/tree/main/dataset).
- Available conventional 2025 configurations came from [this mirrored CSV](https://github.com/Vicmandip1/Fuel-Ratings/blob/main/data/fuel_consumption_master.csv).

The catalog is grouped by model year. Each row contains make, model, vehicle class, engine/motor description, transmission code, fuel code, combined fuel use (L/100 km, or m³/100 km for natural gas), combined electricity use (kWh/100 km), and blended fuel use (L/100 km while operating in the plug-in test cycle). Zeroes in non-applicable consumption fields are placeholders. Identical rows are deduplicated. Coverage varies by model year and powertrain.

Store raw downloads and intermediate datasets in the ignored `datasets/` or `data/` directories. The browser catalog `vehicle-data.js` is listed in `.gitignore` for local copies and is intentionally tracked as a published site asset.

# Vehicle specifications dataset

`vehicle-specs.js` adds specifications to the catalog: horsepower, curb weight, cylinders, seats and 0 to 100 km/h time. It is generated from the "Car Dataset 1945-2020" CSV (70,823 trims, 78 specification columns) supplied by the project team. Confirm the dataset's source and licence before publishing the site, and add them here.

What it is used for:

- **Cost estimates.** When a chosen vehicle has specifications, the insurance, maintenance and tire estimates use its power-to-weight ratio, cylinder count and curb weight instead of a broad vehicle class. These lines are labelled "Spec-based estimate" on the page.
- **What you get.** The comparison table lists power, acceleration, seats and weight beside the costs.

What it cannot do:

- It has **no prices or cost figures**. Purchase price, insurance and repair costs still come from the buyer or from the site's budgeting formulas.
- It ends at **2020**, so 2021 and newer vehicles have no specifications.
- It is a **worldwide** catalog, so trims do not line up one-to-one with Canadian configurations.

How the match works (`tools/build-vehicle-specs.py`): for each catalog row, find the dataset model whose name starts the catalog model name ("Civic Sedan" matches "Civic"), keep trims sold in that model year whose engine size is within 0.11 L, prefer the same fuel type, and take the trim in the middle by power. About 62% of catalog rows match (71 to 83% for model years 2000 to 2019, none after 2020). Figures are typical for the model and engine size, not exact for a trim; a performance variant that shares an engine size with a regular trim gets the regular trim's figures.

To rebuild, place the CSV at `datasets/Car_Dataset_1945-2020.csv` (ignored by git) and run `python3 tools/build-vehicle-specs.py`. Rebuild whenever `vehicle-data.js` changes, because records are matched to catalog rows by position.

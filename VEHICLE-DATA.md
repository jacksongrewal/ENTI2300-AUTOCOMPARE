# Vehicle ratings dataset

The bundled catalog contains 29,379 distinct configurations from Natural Resources Canada's [Fuel Consumption Ratings](https://open.canada.ca/data/en/dataset/98f1a129-f628-4ce4-b24d-6f16bf24dd64), published under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). This catalog is a transformed snapshot and does not imply government endorsement.

- Conventional vehicles for model years 1995–2024 and battery electric and plug-in hybrid vehicles for 2012–2024 came from [these mirrored source CSV files](https://github.com/olagunjuahmed/fuel_consumption_ratings/tree/main/dataset).
- Available conventional 2025 configurations came from [this mirrored CSV](https://github.com/Vicmandip1/Fuel-Ratings/blob/main/data/fuel_consumption_master.csv).

The catalog is grouped by model year. Each row contains make, model, vehicle class, engine/motor description, transmission code, fuel code, combined fuel use (L/100 km, or m³/100 km for natural gas), combined electricity use (kWh/100 km), and blended fuel use (L/100 km while operating in the plug-in test cycle). Zeroes in non-applicable consumption fields are placeholders. Identical rows are deduplicated. Coverage varies by model year and powertrain.

Store raw downloads and intermediate datasets in the ignored `datasets/` or `data/` directories. The browser catalog `vehicle-data.js` is listed in `.gitignore` for local copies and is intentionally tracked as a published site asset.

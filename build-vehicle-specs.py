#!/usr/bin/env python3
"""Build vehicle-specs.js from the Car Dataset 1945-2020 CSV.

The browser catalog (vehicle-data.js) lists Canadian fuel-rating configurations. This script
finds the matching model in the specifications dataset and writes one compact spec record per
catalog row, so the site can base its cost estimates on real power, weight and engine figures.

Usage:  python3 tools/build-vehicle-specs.py [path/to/Car_Dataset_1945-2020.csv]
The raw CSV is not committed; keep it in the ignored datasets/ folder.
Re-run this script whenever vehicle-data.js changes, because records are matched by row position.
"""
import csv, json, re, statistics, subprocess, sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'datasets' / 'Car_Dataset_1945-2020.csv'
ENGINE_TOLERANCE_L = 0.11   # catalog engines are rounded to 0.1 L

def norm(text):
    return re.sub(r'[^a-z0-9]', '', text.lower())

def number(text):
    try:
        return float(text.replace(',', '.'))
    except ValueError:
        return None

def plausible(value, low, high):
    return value if value and low <= value <= high else None

def load_catalog():
    script = "const fs=require('fs');const c=new Function(fs.readFileSync(process.argv[1],'utf8')+';return vehicleCatalog')();process.stdout.write(JSON.stringify(c))"
    out = subprocess.run(['node', '-e', script, str(ROOT / 'vehicle-data.js')], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)

def load_trims():
    """make -> model -> list of trims with the fields the site uses."""
    index = defaultdict(lambda: defaultdict(list))
    with open(CSV_PATH, newline='', encoding='utf-8', errors='replace') as f:
        for r in csv.DictReader(f):
            if not r['Year_from'].isdigit():
                continue
            litres = number(r['capacity_cm3'])
            index[norm(r['Make'])][norm(r['Modle'])].append({
                'from': int(r['Year_from']),
                'to': int(r['Year_to']) if r['Year_to'].isdigit() else 2020,
                'litres': litres / 1000 if litres else None,
                'diesel': 'diesel' in r['engine_type'].lower(),
                'hp': plausible(number(r['engine_hp']), 40, 1200),
                'kg': plausible(number(r['curb_weight_kg']), 600, 4000),
                'cyl': number(r['number_of_cylinders']),
                'seats': number(r['number_of_seats'].split(',')[0].split('-')[0].strip() or 'x'),
                'accel': number(r['acceleration_0_100_km/h_s']),
            })
    return index

def median(values, digits=0):
    values = [v for v in values if v]
    if not values:
        return 0
    m = statistics.median(values)
    return round(m, digits) if digits else int(round(m))

def most_common(values):
    values = [int(v) for v in values if v]
    return Counter(values).most_common(1)[0][0] if values else 0

def aliases(make, model):
    """Model names the two sources spell differently: BMW 328i is a 3 Series, Mercedes C 300 a C-Class."""
    if make == 'BMW' and re.match(r'\d\d\d', model):
        return [model[0] + 'series']
    if make == 'Mercedes-Benz' and re.match(r'[A-Z]{1,3} \d', model):
        letters = model.split(' ')[0].lower()
        return [letters + 'class', letters]
    if make == 'Mazda' and re.match(r'Mazda\d', model):
        return [model[5]]
    return []

def match(row, year, trims):
    make, model, _cls, engine, _trans, fuel = row[:6]
    models = trims.get(norm(make))
    litres = re.match(r'([\d.]+) L', engine)
    if not models or not litres:
        return None
    name = norm(model)
    # The longest dataset model name that starts the catalog model name: "Civic Sedan" -> "Civic".
    best = max((m for m in models if name.startswith(m)), key=len, default=None)
    if not best:
        best = next((a for a in aliases(make, model) if a in models), None)
    if not best:
        return None
    litres = float(litres.group(1))
    found = [t for t in models[best]
             if t['from'] <= year <= t['to'] and t['litres'] and abs(t['litres'] - litres) <= ENGINE_TOLERANCE_L]
    same_fuel = [t for t in found if t['diesel'] == (fuel == 'D')]
    found = same_fuel or found
    powered = sorted((t for t in found if t['hp']), key=lambda t: t['hp'])
    if not powered:
        return None
    # Several trims can share an engine size (a base and a turbo engine, say). Take the middle one by power
    # and describe it with the trims of similar power, so the figures in a record belong together.
    typical = powered[len(powered) // 2]['hp']
    near = [t for t in powered if abs(t['hp'] - typical) <= 0.08 * typical]
    # [horsepower, curb weight kg, cylinders, seats, 0-100 km/h seconds]
    return (int(round(typical)), median(t['kg'] for t in near), most_common(t['cyl'] for t in near),
            most_common(t['seats'] for t in near), median((t['accel'] for t in near), 1))

def main():
    catalog, trims = load_catalog(), load_trims()
    records, record_ids, by_year = [], {}, {}
    total = matched = 0
    for year, rows in catalog.items():
        ids = []
        for row in rows:
            total += 1
            spec = match(row, int(year), trims)
            if spec is None:
                ids.append(-1)
                continue
            matched += 1
            if spec not in record_ids:
                record_ids[spec] = len(records)
                records.append(spec)
            ids.append(record_ids[spec])
        by_year[year] = ids
    out = ROOT / 'vehicle-specs.js'
    with open(out, 'w', encoding='utf-8') as f:
        f.write('// Vehicle specifications matched to vehicle-data.js rows. Generated by tools/build-vehicle-specs.py; see VEHICLE-DATA.md.\n')
        f.write('// records: [horsepower, curb weight kg, cylinders, seats, 0-100 km/h seconds]; 0 means unknown.\n')
        f.write('// rows: for each model year, the record number for each catalog row, or -1 when there is no match.\n')
        f.write('const vehicleSpecs = {\n  records: ' + json.dumps(records, separators=(',', ':')) + ',\n  rows: {\n')
        for year, ids in by_year.items():
            f.write(f'    {year}: ' + json.dumps(ids, separators=(',', ':')) + ',\n')
        f.write('  },\n};\n')
    print(f'{matched} of {total} catalog rows matched ({100 * matched / total:.0f}%), {len(records)} distinct records, {out.stat().st_size / 1024:.0f} KB')

if __name__ == '__main__':
    main()

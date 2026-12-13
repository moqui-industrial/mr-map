"""Compile the central Florence starter map from the local Overture extracts."""
import glob
import json
import sys
from collections import Counter
from pathlib import Path

import pyarrow.parquet as pq
from shapely import box, from_wkb
from shapely.ops import substring

region = box(11.245, 43.765, 11.265, 43.78)
def points(line):
    return [[round((x-11.245)*80480, 1), round((43.78-y)*111110, 1)] for x,y,*_ in line.coords]

def records(name):
    files = sorted(glob.glob(name+'*.parquet'))
    if not files:
        raise ValueError('Missing extract for '+name)
    for path in files:
        for row in pq.read_table(path).to_pylist():
            geom = from_wkb(row['geometry'])
            if region.intersects(geom):
                yield row, geom

result = {'release':'2026-11-18.0', 'land':[], 'roads':[], 'edges':[], 'places':[]}
for theme in ['land_use','water','building']:
    for r,g in records(theme):
        typ = r.get('class')
        if theme == 'land_use' and typ not in ['park','garden','grass','flowerbed','plaza','pedestrian']: continue
        key = 'square' if typ in ['plaza','pedestrian'] else theme
        area = g.intersection(region).simplify(.000008)
        for part in getattr(area,'geoms',[area]):
            if part.geom_type == 'Polygon':
                result['land'].append([key,points(part.exterior),*[points(h) for h in part.interiors]])

nodes={}
def node(item):
    return nodes.setdefault(item['connector_id'],len(nodes))
for r,line in records('segment'):
    if r['subtype'] != 'road' or line.geom_type!='LineString': continue
    name=(r['names'] or {}).get('primary') or ''
    result['roads'].append([r['class'],name,points(line)])
    if r['class'] not in ['residential','footway','steps','pedestrian','path','unclassified','tertiary']:continue
    if r['prohibited_transitions'] or any('is_indoor' in f['values'] for f in r['road_flags'] or []):continue
    directions={'forward','backward'}
    for rule in r['access_restrictions'] or []:
        when=rule['when'] or {}
        if rule['access_type']=='denied' and (not when.get('mode') or 'foot' in when.get('mode')):
            if when.get('heading'): directions.discard(when.get('heading'))
            else: directions.clear()
    if not directions: continue
    links=sorted(r['connectors'] or [],key=lambda c:c['at'])
    for a,b in zip(links,links[1:]):
        if a['at']>=b['at']:continue
        part=substring(line,a['at'],b['at'],normalized=True)
        if not region.covers(part):continue
        result['edges'].append([node(a),node(b),int('forward' in directions)+2*int('backward' in directions),name or r['class'],points(part)])

seen=set()
for theme in ['address','place']:
    for r,g in records(theme):
        x,y=points(g)[0]
        if theme=='address':
            title=' '.join(filter(None,[(r['street'] or '').title(),r['number'],r['unit']]))
            category='Address'
        else:
            title=(r['names'] or {}).get('primary')
            category=(r['basic_category'] or 'Place').replace('_',' ').capitalize()
        if not title or (title.casefold(),x,y) in seen:continue
        seen.add((title.casefold(),x,y))
        result['places'].append([title,category,x,y])
print({k:len(v) for k,v in result.items()},Counter(p[1] for p in result['places']).most_common(4))
Path(sys.argv[1]).write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))

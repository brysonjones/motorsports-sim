"""Build static race references. Cache source files outside the published tree."""
import base64, csv, json, statistics, subprocess, sys, time, zlib
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from flying_laps import flying_laps

cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
public = Path(__file__).resolve().parents[1] / 'public'
sessions = dict(sakhir=10014,jeddah=10022,melbourne=11234,shanghai=11245,suzuka=11253,
    hungary25=9928,
    miami=11280,montreal=11291,monaco=11299,spielberg=11315,silverstone=11326,spa=11334,
    budapest=11342,monza=11361,madrid=11369,baku=11377,singapore=11388,austin=11396,
    mexicocity=11404,saopaulo=11412,lasvegas=11420,lusail=11428,yasmarina=11436)
archives = {'portimao':(3,'2021-05-02_Portuguese_Grand_Prix'),
            'istanbul':(16,'2021-10-10_Turkish_Grand_Prix')}
median = statistics.median
def stamp(date):
    return datetime.fromisoformat(date.replace('Z','+00:00')).timestamp()
def date(t):
    return datetime.fromtimestamp(t, timezone.utc).strftime('%Y-%m-%dT%H:%M:%S')
def get(name,url):
    path=cache/name
    if not path.exists():
        tmp=path.with_suffix('.tmp')
        subprocess.run(['curl','--compressed','-fsSL','--max-time','180','--retry','2','--retry-delay','6',url,'-o',str(tmp)],check=True)
        tmp.replace(path)
        time.sleep(1)
    return path
def open_session(slug):
    k=sessions[slug]
    source='https://api.openf1.org/v1/laps?session_key='+str(k)
    records=json.loads(get(f'{k}.json',source).read_text())
    laps=[]
    for r in records:
        assert r['session_key']==k
        if (r['lap_duration'] or 0)>0:
            laps.append((r['lap_number'],str(r['driver_number']),round(1000*r['lap_duration']),stamp(r['date_start']) if r['date_start'] else None))
    control=json.loads(get(f'{k}.control',f'https://api.openf1.org/v1/race_control?session_key={k}').read_text())
    assert control and all(r['session_key']==k for r in control)
    messages=[(stamp(r['date']),r['message']) for r in control]
    entries={(r['lap_number']-1,str(r['driver_number'])) for r in records if r['is_pit_out_lap']}
    clean=flying_laps(laps,entries,messages)
    # Keep the original telemetry download window reproducible. Filter individual
    # laps before integrating speed, exactly as for the headline reference.
    mid=median(x[2] for x in laps)
    def window(n):
        group=[x for x in laps if n<=x[0]<n+4 and x[3]]
        return abs(median(x[2] for x in group)-mid),min(x[3] for x in group)-2
    _,start=min(window(n) for n in range(3,max(x[0] for x in laps)-4))
    end=start+5*mid/1000+4
    url=f'https://api.openf1.org/v1/car_data?session_key={k}&date%3E={date(start)}&date%3C={date(end)}&csv=true'
    path=get(f'{k}-{int(start)}.csv',url)
    print(slug,path.stat().st_size,flush=True)
    return clean,len(laps),source,url,path

if '--fetch' in sys.argv:
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(open_session,sessions))
    sys.exit(0)

def seconds(s):
    out=0.
    for part in s.split(':'):
        out=out*60+float(part)
    return out

def archive(slug):
    rnd,name=archives[slug]
    source=f'https://api.jolpi.ca/ergast/f1/2021/{rnd}/laps.json'
    laps=[]
    while True:
        offset=len(laps)
        data=json.loads(get(f'2021-{rnd}-{offset}.json',source+f'?limit=100&offset={offset}').read_text())['MRData']
        assert int(data['offset'])==offset
        race=data['RaceTable']['Races'][0]
        assert race['Circuit']['circuitId']==slug
        for a in race['Laps']:
            for t in a['Timings']:
                laps.append((int(a['number']),t['driverId'],round(1000*seconds(t['time'])),None))
        if len(laps)==int(data['total']):break
        assert offset<len(laps)<int(data['total'])
        if not (cache/f'2021-{rnd}-{len(laps)}.json').exists():time.sleep(5)
    url=f'https://livetiming-mirror.fastf1.dev/static/2021/{name}/{name[:10]}_Race/'
    def stream(key):
        with get(name+'.'+key,url+key+'.jsonStream').open(encoding='utf-8-sig') as file:
            for line in file:
                if len(line)>12:yield seconds(line[:12]),line[12:]
    records=defaultdict(list)
    offsets=[]
    for at,line in stream('CarData.z'):
        entries=json.loads(zlib.decompress(base64.b64decode(line.strip()[1:-1]),-15))['Entries']
        offsets.append(at-stamp(entries[-1]['Utc']))
        for point in entries:
            t=stamp(point['Utc'])
            for driver,car in point['Cars'].items():
                if '2' in car['Channels']:records[driver].append((t,car['Channels']['2']))
    offset=median(offsets)
    crossings={}
    for at,line in stream('TimingData'):
        for driver,info in json.loads(line).get('Lines',{}).items():
            n=info.get('NumberOfLaps')
            if n:crossings.setdefault((driver,n),at-offset)
    # Match 2021 timing feed car numbers to Jolpica driver IDs.
    numbers=dict(alonso=14,bottas=77,gasly=10,giovinazzi=99,hamilton=44,latifi=6,
        leclerc=16,max_verstappen=33,mazepin=9,mick_schumacher=47,norris=4,ocon=31,
        perez=11,raikkonen=7,ricciardo=3,russell=63,sainz=55,stroll=18,tsunoda=22,vettel=5)
    status={'1':'TRACK CLEAR','4':'SAFETY CAR DEPLOYED','5':'RED FLAG - RACE SUSPENDED','6':'VSC DEPLOYED'}
    messages=[]
    for at,line in stream('TrackStatus'):
        code=json.loads(line)['Status']
        if code in status:messages.append((at-offset,status[code]))
    data=json.loads(get(f'2021-{rnd}.pits',f'https://api.jolpi.ca/ergast/f1/2021/{rnd}/pitstops.json?limit=100').read_text())['MRData']
    stops=data['RaceTable']['Races'][0]['PitStops']
    assert len(stops)==int(data['total'])
    entries={(int(r['lap']),str(numbers[r['driverId']])) for r in stops}
    timed=[]
    paired=[]
    for n,code,ms,_ in laps:
        driver=str(numbers[code])
        start=crossings.get((driver,n-1))
        finish=crossings.get((driver,n))
        timed.append((n,driver,ms,start))
        if n>1 and start and finish and abs((finish-start)*1000-ms)<350:
            paired.append((n,driver,ms,start))
    clean=flying_laps(timed,entries,messages)
    accepted=set(clean)
    return clean,len(laps),source,url+'CarData.z.jsonStream',records,[x for x in paired if x in accepted]

def distance_trace(records,observations,length):
    telemetry={}
    for driver,items in records.items():
        ordered=sorted(dict(items).items())
        if ordered:telemetry[driver]=np.array(ordered).T
    curves=[]
    drivers=set()
    for n,driver,ms,start in observations:
        if not start or driver not in telemetry: continue
        ts,vs=telemetry[driver]
        end=start+ms/1000
        if ts[0]>start or ts[-1]<end:continue
        i,j=ts.searchsorted([start,end])
        t=np.r_[start,ts[i:j],end]
        dt=np.diff(t)
        if max(dt)>1.5:continue
        v=np.interp(t,ts,vs)/3.6
        dist=np.r_[0,np.cumsum((v[1:]+v[:-1])*.5*dt)]
        if not (.96*length<dist[-1]<1.04*length):continue
        # Station zero now follows the same control line as the timing feed.
        curves.append(np.interp(np.linspace(0,dist[-1],201),dist,(t-start)*1000))
        drivers.add(driver)
    if len(curves)<12 or len(drivers)<5:raise ValueError((len(curves),len(drivers)))
    return dict(trace=np.rint(np.median(curves,axis=0)).astype(int).tolist(),
                samples=len(curves),drivers=len(drivers))

def summary(e):
    slug=e['slug']
    if slug in archives:
        laps,total,source,url,records,paired=archive(slug)
        year=2021
    else:
        laps,total,source,url,path=open_session(slug)
        year=2025 if sessions[slug]<11000 else 2026
        # Budapest's 2026 position and speed streams disagree with the circuit.
        # Preserve all 2026 timings but use the previous race for distance.
        paired=laps
        if slug=='budapest':paired,_,_,url,path=open_session('hungary25')
        records=defaultdict(list)
        with path.open() as file:
            for r in csv.DictReader(file):
                assert int(r['session_key'])==sessions['hungary25' if slug=='budapest' else slug]
                if r['speed']: records[r['driver_number']].append((stamp(r['date']),float(r['speed'])))
    assert len({(n,d) for n,d,ms,t in laps})==len(laps)
    assert len(laps)>=100 and len({x[1] for x in laps})>=5
    item=dict(year=year,source=source,telemetry=url,median=median(x[2] for x in laps),
              accepted=len(laps),total=total)
    item.update(traceYear=2025 if slug=='budapest' else year,origin=0)
    item.update(distance_trace(records,paired,e['length']))
    print(slug,year,len(laps),item['median'],item['samples'],item['drivers'],item['trace'][-1],flush=True)
    return item

calendar=json.loads((public/'data/calendar.json').read_text())
snapshot={e['slug']:summary(e) for e in calendar if len(sys.argv)==2 or e['slug'] in sys.argv[2:]}
if len(sys.argv)==2:
    assert len(snapshot)==24
    out=public/'race-data.mjs'
else:out=cache/'partial.mjs'
out.write_text('// Generated by tools/race-data.py. All durations in milliseconds.\nexport const races='+json.dumps(snapshot,separators=(',',':'))+';\n')

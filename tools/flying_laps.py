"""Filter individual driver laps before aggregating race timing or speed samples."""
import re
from statistics import median


def intervals(messages):
    """Follow the race clock. A track can be cleared while the race is suspended."""
    start = None
    suspended = False
    for at, message in sorted(messages, key=lambda pair: pair[0]):
        if message in ('SESSION ABORTED', 'RED FLAG - RACE SUSPENDED'):
            suspended = True
        elif message == 'SESSION STARTED':
            suspended = False
        if suspended or message in ('VSC DEPLOYED', 'SAFETY CAR DEPLOYED'):
            if start is None:
                start = at
        elif start is not None and message in ('TRACK CLEAR', 'SESSION STARTED'):
            yield start, at
            start = None
    if start is not None:
        yield start, float('inf')


def deleted_laps(messages, laps):
    deleted = set()
    for at, message in sorted(messages, key=lambda pair: pair[0]):
        if 'DELETED' not in message and 'REINSTATED' not in message:
            continue
        car = re.search(r'CAR (\d+)', message)
        if not car:
            continue
        driver = car[1]
        number = re.search(r'\bLAP (\d+)', message)
        duration = re.search(r'TIME (\d+):(\d+\.\d+)', message)
        if number:
            key = (int(number[1]), driver)
        elif duration:
            ms = int(duration[1])*60000 + round(float(duration[2])*1000)
            # Reinstatement messages may identify only the driver and lap time.
            matches = [(n, d) for n, d, t, start in laps
                       if d == driver and t == ms and start and start <= at]
            if not matches:
                continue
            key = max(matches)
        else:
            continue
        if 'REINSTATED' in message:
            deleted.discard(key)
        else:
            deleted.add(key)
    return deleted


def flying_laps(laps, pit_entries, messages):
    # A pit visit spoils both the entry lap and the following out-lap.
    pits = {(n+i, d) for n, d in pit_entries for i in (0, 1)}
    blocked = list(intervals(messages))
    deleted = deleted_laps(messages, laps)
    candidates = []
    for lap in laps:
        n, driver, ms, start = lap
        if n <= 1 or ms <= 0 or start is None or (n, driver) in pits or (n, driver) in deleted:
            continue
        if any(start < end and start+ms/1000 > begin for begin, end in blocked):
            continue
        candidates.append(lap)
    if not candidates:
        raise ValueError('No uninterrupted timed laps')
    center = median(x[2] for x in candidates)
    mad = median(abs(x[2]-center) for x in candidates)
    # Three robust standard deviations on either side, with 1 ms resolution.
    limit = max(1, 3 * 1.4826 * mad)
    return [x for x in candidates if abs(x[2]-center) <= limit]

import unittest
from flying_laps import flying_laps, intervals


class FlyingLaps(unittest.TestCase):
    def test_pit_visit_and_opening_lap(self):
        laps = [(n, d, 90000, 90*n) for n in range(1, 6) for d in ('1','2')]
        result = flying_laps(laps, [(3, '1')], [])
        self.assertEqual([(n, d) for n, d, *_ in result],
                         [(2,'1'),(2,'2'),(3,'2'),(4,'2'),(5,'1'),(5,'2')])

    def test_safety_car_uses_driver_times_including_partial_overlaps(self):
        messages = [(100,'SAFETY CAR DEPLOYED'),(150,'SAFETY CAR IN THIS LAP'),
                    (200,'TRACK CLEAR'),(290,'VSC DEPLOYED'),(310,'VSC ENDING'),(320,'TRACK CLEAR')]
        laps = [(2, str(t), 90000, t) for t in [10,11,110,180,200,201,319,320]]
        self.assertEqual([x[3] for x in flying_laps(laps, [], messages)], [10,200,320])

    def test_suspension_lasts_until_restart(self):
        messages = [(10,'SAFETY CAR DEPLOYED'),(20,'SESSION ABORTED'),(30,'TRACK CLEAR'),
                    (40,'SESSION STARTED'),(50,'VSC DEPLOYED')]
        self.assertEqual(list(intervals(messages)), [(10,40),(50,float('inf'))])

    def test_deletions_and_reinstatements(self):
        laps = [(2,'4',90000,10),(2,'3',90000,20),(2,'7',90000,30)]
        messages = [(150,'CAR 4 (NOR) TIME 1:30.000 DELETED - TRACK LIMITS LAP 2'),
                    (160,'CAR 3 (VER) TIME 1:30.000 DELETED - TRACK LIMITS LAP 2'),
                    (175,'CAR 4 (NOR) TIME 1:30.000 WILL BE REINSTATED')]
        self.assertEqual(flying_laps(laps, [], messages), [laps[0],laps[2]])

    def test_outliers_and_missing_timing(self):
        laps = [(n, '1', t, 100*n) for n,t in enumerate([90100,89900,90000,90050,89950,50000,120000],2)]
        self.assertEqual(flying_laps(laps+[(9,'1',90000,None)], [], []), laps[:5])
        with self.assertRaises(ValueError):
            flying_laps([(1,'1',90000,0)], [], [])

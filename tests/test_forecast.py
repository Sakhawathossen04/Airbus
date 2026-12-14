import unittest
from api.forecast import predict


class Score(unittest.TestCase):
    def test_match(self):
        self.assertEqual(
            predict(dict(margin=["-7"], revisions=["1"], blockers=["0"]))["percent"],
            99.7,
        )

    def test_limits(self):
        for m in [["-15"], ["21"], [], ["1", "2"]]:
            with self.assertRaises(ValueError):
                predict(dict(margin=m, revisions=["0"], blockers=["0"]))

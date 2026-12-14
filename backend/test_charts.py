import copy
import unittest
from chart_schema import validated_charts


def fixture():
    return {"version": 1, "type": "line", "title": "Население", "unit": "тыс. человек",
            "labels": ["2023", "2024", "2025"], "series": [{"name": "Кыргызстан", "values": [7000, None, 7281.8]}],
            "sources": ["https://stat.gov.kg/ru/opendata/category/316/"], "derived": False}


class ChartValidationTests(unittest.TestCase):
    def test_values_and_missing_observations_are_preserved(self):
        self.assertEqual(validated_charts([fixture()])[0]["series"][0]["values"], [7000, None, 7281.8])

    def test_malformed_or_executable_payloads_are_rejected(self):
        for change in [{"type": "script"}, {"sources": ["javascript:alert(1)"]},
                       {"sources": ["https://evil.example/ru/opendata/category/316/"]},
                       {"labels": ["2024", "2024", "2025"]}, {"javascript": "alert(1)"}]:
            with self.subTest(change=change):
                value = fixture() | change
                self.assertEqual(validated_charts([value]), [])

    def test_bad_dimensions_and_nonfinite_values_are_rejected(self):
        for values in [[1], [1, float("nan"), 3], [1, float("inf"), 3], [1, True, 3], ["1", 2, 3], [None, None, None]]:
            value = fixture()
            value["series"][0]["values"] = values
            self.assertEqual(validated_charts([value]), [])

    def test_oversized_payload_and_invalid_chart_do_not_break_valid_siblings(self):
        value = fixture()
        self.assertEqual(validated_charts([value] * 4), [])
        invalid = copy.deepcopy(value)
        invalid["labels"] = [str(i) for i in range(41)]
        self.assertEqual(len(validated_charts([invalid, value])), 1)


if __name__ == "__main__":
    unittest.main()

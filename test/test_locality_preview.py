import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('preview', Path(__file__).resolve().parents[1] / 'scripts' / 'preview_pcbs_localities.py')
preview = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preview)


class PreviewTests(unittest.TestCase):
    def test_source_codes_keep_leading_zero_without_guessing_names(self):
        self.assertEqual(preview.locality_code('10005'), '010005')
        self.assertEqual(preview.locality_code('150950'), '150950')
        for value in ['1234', 'xx0950', '990001']:
            with self.assertRaises(ValueError):
                preview.locality_code(value)

    def test_unknown_type_cannot_be_treated_as_rural(self):
        with self.assertRaises(ValueError):
            preview.summarize([{'sourceCode': '010005', 'governorateCode': '01', 'sourceType': 'UNKNOWN'}])

    def test_duplicate_codes_fail_instead_of_silent_deduplication(self):
        row = {'sourceCode': '010005', 'governorateCode': '01', 'sourceType': 'RURAL'}
        with self.assertRaises(ValueError):
            preview.summarize([row, row])

    def test_rural_candidates_are_not_approved_imports(self):
        rows = [{'sourceCode': code, 'governorateCode': '01', 'sourceType': kind} for code,kind in [('010005','RURAL'),('010010','URBAN'),('010015','CAMP')]]
        result = preview.summarize(rows)
        self.assertEqual(result['ruralCandidates'], 1)
        self.assertEqual(result['excludedUrbanOrCamp'], 2)
        self.assertEqual(result['approvedForImport'], 0)
        self.assertEqual(result['databaseWrites'], 0)


if __name__ == '__main__':
    unittest.main()
